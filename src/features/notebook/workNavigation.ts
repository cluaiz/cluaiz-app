import { useSyncExternalStore } from 'react';
import { WORK_PATH, WORK_QUERY_PARAMS, WORK_URL_EVENT } from '../../core/router';

const [VIEW, PROJECT, AREA, FOLDER, FILE] = WORK_QUERY_PARAMS;
/** The fixed Personal view: Personal's agent files, with folders and files inside it like a project */
export const PERSONAL_VIEW = 'personal';

/** The Artifacts page, and `artifact:<id>` for one item that is open on it */
export const ARTIFACTS_VIEW = 'artifacts';
const ARTIFACT = 'artifact:';
export const artifactView = (id: string | null) => id ? ARTIFACT + id : ARTIFACTS_VIEW;
/** The open item, null for the list, undefined for any other view */
export const artifactOfView = (viewId: string): string | null | undefined =>
    viewId === ARTIFACTS_VIEW ? null : viewId.startsWith(ARTIFACT) ? viewId.slice(ARTIFACT.length) || null : undefined;

/** A list of the projects with one mode, which the sidebar had before: a saved address of one shows all projects */
const OLD_MODE = 'mode:';

/** The Tasks page; `tasks:list` and `tasks:calendar` are its other views. Without one: the view used last. */
export const TASKS_VIEW = 'tasks';
const TASKS = 'tasks:';
export const tasksView = (view?: string) => view ? TASKS + view : TASKS_VIEW;
/** The view that the address names, null when it names none, undefined for any other page */
export const viewOfTasks = (viewId: string): string | null | undefined =>
    viewId === TASKS_VIEW ? null : viewId.startsWith(TASKS) ? viewId.slice(TASKS.length) || null : undefined;

export interface WorkRoute {
    viewId: string;
    projectId?: string;
    area?: 'agent' | 'chats' | 'study' | 'sources' | 'artifacts' | 'tasks';
    /** The folders that are open; in `artifacts` the one item that is open, in `tasks` its view */
    trail: string[];
    file?: string;
    chatId?: string | null;
    invalidPath?: boolean;
}

function validSegment(segment: string): boolean {
    return Boolean(segment && segment !== '.' && segment !== '..' && !/[\\/\u0000]/.test(segment) &&
        !/^[a-z]:/i.test(segment));
}

export function readWorkRoute(search: string): WorkRoute {
    const params = new URLSearchParams(search);
    const asked = params.get(VIEW) || 'all', viewId = asked.startsWith(OLD_MODE) ? 'all' : asked;
    const projectId = params.get(PROJECT) || undefined;
    if (!projectId && viewId !== PERSONAL_VIEW) return { viewId, trail: [] };
    const area = params.get(AREA);
    const trail = params.getAll(FOLDER);
    const file = params.get(FILE) ?? undefined;
    return {
        viewId, projectId, trail, file,
        ...(area === 'chats' && params.has('c') ? { chatId: params.get('c') || null } : {}),
        area: area === 'agent' || area === 'chats' || area === 'study' || area === 'sources' || area === 'artifacts' || area === 'tasks' ? area : undefined,
        invalidPath: trail.some((segment) => !validSegment(segment)) || (file !== undefined && !validSegment(file)),
    };
}

export function openWorkRoute(route: Partial<WorkRoute> & Pick<WorkRoute, 'viewId'>): void {
    const params = new URLSearchParams();
    if (route.viewId !== 'all') params.set(VIEW, route.viewId);
    if (route.projectId || route.viewId === PERSONAL_VIEW) {
        if (route.projectId) params.set(PROJECT, route.projectId);
        if (route.area) params.set(AREA, route.area);
        if (route.area === 'chats' && route.chatId !== undefined) params.set('c', route.chatId ?? '');
        for (const folder of route.trail ?? []) params.append(FOLDER, folder);
        if (route.file) params.set(FILE, route.file);
    }
    const url = params.size ? `${WORK_PATH}?${params}` : WORK_PATH;
    if (url === window.location.pathname + window.location.search + window.location.hash) return;
    window.history.pushState({ view: 'notebook' }, '', url);
    window.dispatchEvent(new Event(WORK_URL_EVENT));
}

function subscribe(sync: () => void): () => void {
    window.addEventListener('popstate', sync);
    window.addEventListener(WORK_URL_EVENT, sync);
    return () => {
        window.removeEventListener('popstate', sync);
        window.removeEventListener(WORK_URL_EVENT, sync);
    };
}

const currentSearch = () => window.location.search;

export function useWorkRoute(): WorkRoute {
    return readWorkRoute(useSyncExternalStore(subscribe, currentSearch, () => ''));
}
