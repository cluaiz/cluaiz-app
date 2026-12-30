/**
 * Cluaiz App Client-Side Router & URL Synchronization
 * 
 * Synchronizes app views and settings tabs with browser URL, providing:
 * 1. Deep linking to specific settings tabs (e.g. /settings?tab=notifications)
 * 2. State restoration on browser refresh (F5)
 * 3. History navigation (browser back & forward buttons)
 */
import { useLayoutStore } from '../store/ui/useLayoutStore';
import { extensionPath, parseExtensionPath, type ExtensionRoute } from '../extensions/routes';

export type SettingsTabId =
    | 'general'
    | 'chats'
    | 'storage'
    | 'engine'
    | 'inference'
    | 'vector'
    | 'prompts'
    | 'project'
    | 'security'
    | 'theme'
    | 'notifications'
    | 'tasks'
    | 'shortcuts'
    | 'help';

export const VALID_SETTINGS_TABS: SettingsTabId[] = [
    'general',
    'chats',
    'storage',
    'engine',
    'inference',
    'vector',
    'prompts',
    'project',
    'security',
    'theme',
    'notifications',
    'tasks',
    'shortcuts',
    'help'
];

import { releaseFeatures } from './releaseFeatures';
import { keepDeveloperPlace, SDK_PARAMS } from '../features/developer/developerPlace';
import { isOldStorePath, STORE_PARAMS, STORE_URL_EVENT, storeUrl, storeUrlFromOld } from '../features/store/storePlace';

export type MainViewId = 'chat' | 'code' | 'notebook' | 'settings' | 'automation' | 'apis' | 'library' | 'extensions' | 'app-store' | 'app-studio';

export const WORK_PATH = '/work';

function isLegacySdkPath(path: string, hash: string): boolean {
    return path === '/components' || hash.replace(/^#/, '').split('?')[0] === '/components';
}

export function isWorkPath(path: string): boolean {
    return path === WORK_PATH || path === '/notebook' || path === '/work/' || path === '/notebook/';
}

export interface RouteState {
    view: MainViewId;
    isSettingsOpen: boolean;
    settingsTab: SettingsTabId;
    activeChatId?: string | null;
    extension?: ExtensionRoute;
}

const isOldToolsTab = (path: string, tab: string | null) => tab === 'tools' || path === '/settings/tools';

function extractTabFromPath(pathname: string): string | null {
    const parts = pathname.split('/').filter(Boolean);
    if ((parts[0] === 'settings' || parts[0] === 'setting') && parts[1]) {
        return parts[1];
    }
    return null;
}

function extractTabFromHash(hash: string): string | null {
    if (!hash.startsWith('#')) return null;
    const cleanHash = hash.replace(/^#\/?/, '');
    const [pathPart, queryPart] = cleanHash.split('?');
    if (queryPart) {
        const params = new URLSearchParams(queryPart);
        if (params.has('tab')) return params.get('tab');
    }
    const parts = pathPart.split('/').filter(Boolean);
    if ((parts[0] === 'settings' || parts[0] === 'setting') && parts[1]) {
        return parts[1];
    }
    return null;
}

/**
 * Parses the current browser URL (path, query, and hash) into RouteState.
 */
export function parseCurrentRoute(): RouteState {
    const pathname = window.location.pathname.toLowerCase();
    const searchParams = new URLSearchParams(window.location.search);
    const hash = window.location.hash.toLowerCase();

    // Check if URL represents Settings
    const isSettingsPath =
        pathname === '/settings' ||
        pathname === '/setting' ||
        pathname.startsWith('/settings/') ||
        pathname.startsWith('/setting/') ||
        hash.startsWith('#/settings') ||
        hash.startsWith('#/setting');

    const rawTab = searchParams.get('tab') || extractTabFromPath(pathname) || extractTabFromHash(hash);

    // Tools once were a settings tab; they are in the Store
    if (isOldToolsTab(pathname, rawTab)) {
        return {
            view: 'app-store',
            isSettingsOpen: false,
            settingsTab: 'general',
        };
    }

    // Redirect legacy settings/voice tab to engine models tab
    if (rawTab === 'voice' || pathname === '/settings/voice') {
        return {
            view: 'chat',
            isSettingsOpen: true,
            settingsTab: 'engine',
            activeChatId: searchParams.get('c') || null,
        };
    }

    let settingsTab: SettingsTabId = 'general';
    if (rawTab && VALID_SETTINGS_TABS.includes(rawTab as SettingsTabId)) {
        settingsTab = rawTab as SettingsTabId;
    }

    // Determine base active view
    let view: MainViewId = 'chat';
    if (pathname === '/extensions' || pathname.startsWith('/extensions/')) {
        view = 'extensions';
    } else if (isWorkPath(pathname) || isWorkPath(hash.replace(/^#/, '').split('?')[0])) {
        view = 'notebook';
    } else if (pathname === '/automation' || pathname.startsWith('/automation/')) {
        view = releaseFeatures.automation ? 'automation' : 'chat';
    } else if (pathname.includes('/apis')) {
        view = 'apis';
    } else if (pathname === '/app-store' || pathname === '/app-store/') {
        view = 'app-store';
    } else if (pathname === '/app-studio' || pathname === '/app-studio/' || isLegacySdkPath(pathname, hash)) {
        view = 'app-studio';
    } else if (isOldStorePath(pathname)) {
        view = searchParams.get('section') === 'components' ? 'app-studio' : 'app-store';
    } else if (pathname === '/code') {
        view = 'code';
    } else if (pathname.includes('/library') || hash.includes('/library')) {
        view = 'library';
    }

    const activeChatId = view === 'code' || view === 'notebook' ? null : searchParams.get('c') || null;

    return {
        view,
        isSettingsOpen: isSettingsPath,
        settingsTab,
        activeChatId,
        extension: view === 'extensions' ? parseExtensionPath(pathname) || undefined : undefined,
    };
}

/** The Store's own parameters and the ones only old Models & Tools addresses have */
const STORE_QUERY_PARAMS = [...STORE_PARAMS, 'section', 'place', 'list'];
/** What the lists of Automation are narrowed to (`features/automation/automationRoute.ts`) */
export const AUTOMATION_FILTER_PARAMS = ['tab', 'q', 'status', 'trigger', 'auto', 'time', 'sort', 'what', 'folder', 'run'] as const;
/** Automation's place: `s` the section, `home` Personal, a project or all, `flow` the open automation (its name, or `new`), `from` the list it was opened in */
export const AUTOMATION_QUERY_PARAMS = ['s', 'flow', 'home', 'from', ...AUTOMATION_FILTER_PARAMS];
export const WORK_QUERY_PARAMS = ['workView', 'workProject', 'workArea', 'workFolder', 'workFile'] as const;
export const WORK_URL_EVENT = 'cluaiz:work-url';

/**
 * Updates the URL with the selected Engine session ID without reloading.
 */
export function pushChatRoute(chatId: string | null, replace: boolean = false): void {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const workChat = useLayoutStore.getState().activeView === 'notebook' && isWorkPath(url.pathname) &&
        url.searchParams.get('workArea') === 'chats' && url.searchParams.has('workProject');
    if (!workChat && useLayoutStore.getState().activeView !== 'chat' && url.pathname !== '/') return;
    try {
        if (workChat) {
            url.searchParams.set('c', chatId ?? '');
            if (url.href === window.location.href) return;
            const target = url.pathname + url.search + url.hash;
            if (replace) window.history.replaceState({ view: 'notebook' }, '', target);
            else window.history.pushState({ view: 'notebook' }, '', target);
            window.dispatchEvent(new Event(WORK_URL_EVENT));
            return;
        }
        keepDeveloperPlace(window.location);
        // Explicitly set pathname to root for chat and clear any settings, API Explorer, or Store query params
        url.pathname = '/';
        url.searchParams.delete('tab');
        url.searchParams.delete('endpoint');
        url.searchParams.delete('method');
        for (const p of SDK_PARAMS) url.searchParams.delete(p);
        for (const p of STORE_QUERY_PARAMS) url.searchParams.delete(p);
        for (const p of AUTOMATION_QUERY_PARAMS) url.searchParams.delete(p);
        for (const p of WORK_QUERY_PARAMS) url.searchParams.delete(p);
        if (chatId) {
            url.searchParams.set('c', chatId);
        } else {
            url.searchParams.delete('c');
        }
        const targetUrl = url.pathname + (url.search ? url.search : '') + url.hash;
        const currentUrl = window.location.pathname + window.location.search + window.location.hash;
        if (targetUrl === currentUrl) return;

        if (replace) {
            window.history.replaceState({ activeChatId: chatId, view: 'chat' }, '', targetUrl);
        } else {
            window.history.pushState({ activeChatId: chatId, view: 'chat' }, '', targetUrl);
        }
    } catch {}
}

/**
 * Updates URL to reflect active settings tab without reloading.
 */
export function pushSettingsRoute(tab: SettingsTabId, replace: boolean = false): void {
    keepDeveloperPlace(window.location);
    const targetUrl = `/settings?tab=${tab}`;
    const currentTab = new URLSearchParams(window.location.search).get('tab');
    const isCurrentSettings = window.location.pathname === '/settings' || window.location.pathname === '/setting';

    if (isCurrentSettings && currentTab === tab) {
        return;
    }

    if (replace) {
        window.history.replaceState({ isSettings: true, tab }, '', targetUrl);
    } else {
        window.history.pushState({ isSettings: true, tab }, '', targetUrl);
    }
}

/**
 * Reverts URL to the underlying active view when Settings is closed or view changes.
 * Preserves view-specific query params (e.g. ?c= on chat, ?endpoint/&method/&tab on apis, ?store/... on the Store).
 */
export function pushViewRoute(view: MainViewId, replace: boolean = false): void {
    if (view === 'automation' && !releaseFeatures.automation) return;
    if (typeof window === 'undefined') return;
    try {
        keepDeveloperPlace(window.location);
        const url = new URL(window.location.href);
        const selectedExtension = useLayoutStore.getState().activeExtension;
        const targetPath = view === 'chat' ? '/' : view === 'notebook' ? WORK_PATH : view === 'extensions' && selectedExtension
            ? extensionPath(selectedExtension) : `/${view}`;
        // `q`, `status` and `tab` are used by more than one view: the address that shows this view already keeps its own
        const own: readonly string[] = view === 'automation' && url.pathname.startsWith('/automation') ? AUTOMATION_QUERY_PARAMS
            : view === 'app-store' && url.pathname.startsWith(`/${view}`) ? STORE_QUERY_PARAMS : view === 'apis' ? ['tab'] : [];
        const wasSdkPath = isLegacySdkPath(url.pathname, url.hash);
        if (view === 'app-studio' && (wasSdkPath || url.searchParams.get('section') === 'components')) {
            url.searchParams.set('panel', 'sdk');
            if (wasSdkPath) url.hash = '';
        }
        // `app` names an App API on the SDK side and an app in the Store
        for (const p of SDK_PARAMS) if (view !== 'app-studio' && !(p === 'app' && view === 'app-store')) url.searchParams.delete(p);
        const wasSettings = url.pathname === '/settings' || url.pathname === '/setting' || url.pathname.startsWith('/settings/') || url.pathname.startsWith('/setting/');
        if (view === 'app-store') {
            const old = isOldStorePath(url.pathname) ? storeUrlFromOld(url.search)
                : isOldToolsTab(url.pathname.toLowerCase(), url.searchParams.get('tab')) ? storeUrl({ store: 'Plugins' }) : '';
            if (old) { url.search = new URL(old, url).search; url.hash = ''; }
        }
        // Agents and an app name the chat that is open in their sidebar
        const sideChat = (view === 'automation' || view === 'extensions') && url.pathname === targetPath;
        if (view !== 'code') {
            url.searchParams.delete('codeProject');
            url.searchParams.delete('codeChat');
        }
        url.pathname = targetPath;
        const [hashPath, hashQuery] = url.hash.slice(1).split('?');
        if (isWorkPath(hashPath)) {
            if (view === 'notebook') {
                for (const key of WORK_QUERY_PARAMS) {
                    if (!url.searchParams.has(key)) {
                        for (const value of new URLSearchParams(hashQuery).getAll(key)) url.searchParams.append(key, value);
                    }
                }
            }
            url.hash = '';
        }
        if (!own.includes('tab') || wasSettings) {
            url.searchParams.delete('tab');
        }
        if (view !== 'apis') {
            url.searchParams.delete('endpoint');
            url.searchParams.delete('method');
        }
        if (view !== 'chat' && !sideChat && !(view === 'notebook' && url.searchParams.get('workArea') === 'chats')) {
            url.searchParams.delete('c');
        }
        if (view !== 'app-store') {
            for (const p of STORE_QUERY_PARAMS) if ((view !== 'app-studio' || p !== 'app') && !own.includes(p)) url.searchParams.delete(p);
        }
        if (view !== 'automation') {
            for (const p of AUTOMATION_QUERY_PARAMS) if (!own.includes(p)) url.searchParams.delete(p);
        }
        if (view !== 'notebook') {
            for (const p of WORK_QUERY_PARAMS) url.searchParams.delete(p);
        }
        const targetUrl = url.pathname + (url.search ? url.search : '') + url.hash;
        const currentUrl = window.location.pathname + window.location.search + window.location.hash;

        if (targetUrl === currentUrl) {
            return;
        }

        if (replace) {
            window.history.replaceState({ isSettings: false, view }, '', targetUrl);
        } else {
            window.history.pushState({ isSettings: false, view }, '', targetUrl);
        }
        // The Store reads its place from the address: without this it would keep the place it showed before.
        if (view === 'app-store') window.dispatchEvent(new Event(STORE_URL_EVENT));
    } catch {}
}

/**
 * Programmatically triggers navigation to settings tab or app view.
 */
export function navigateTo(target: { view?: MainViewId; isSettingsOpen?: boolean; settingsTab?: SettingsTabId }): void {
    if (target.view) {
        useLayoutStore.getState().setActiveView(target.view);
        pushViewRoute(target.view);
    }
    if (target.isSettingsOpen) {
        document.dispatchEvent(new CustomEvent('open-settings', { detail: { tab: target.settingsTab || 'general' } }));
    }
}

/**
 * Updates URL for /apis with active endpoint, method, and tab.
 */
export function pushApiRoute(
    endpointPath: string,
    method?: string,
    tab?: string,
    replace: boolean = false
): void {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams();
    if (endpointPath) {
        params.set('endpoint', endpointPath);
    }
    if (method) {
        params.set('method', method.toUpperCase());
    }
    if (tab && tab !== 'params') {
        params.set('tab', tab);
    }

    const currentPath = window.location.pathname;
    const onAppStudio = currentPath.toLowerCase() === '/app-studio' || currentPath.toLowerCase() === '/app-studio/';
    if (onAppStudio) {
        const panel = new URLSearchParams(window.location.search).get('panel');
        params.set('panel', panel || 'cep');
    }

    const queryString = params.toString();
    const basePath = onAppStudio ? currentPath : '/apis';
    const targetUrl = queryString ? `${basePath}?${queryString}` : basePath;
    const currentUrl = `${currentPath}${window.location.search}`;

    if (currentUrl === targetUrl) {
        return;
    }

    if (replace) {
        window.history.replaceState({ isApi: true, endpoint: endpointPath, method, tab }, '', targetUrl);
    } else {
        window.history.pushState({ isApi: true, endpoint: endpointPath, method, tab }, '', targetUrl);
    }
}

