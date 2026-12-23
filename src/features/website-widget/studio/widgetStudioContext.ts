import type { MentionItem } from '@cluaiz/ui/chat';
import {
    WIDGET_CRM_TABS,
    WIDGET_PAGES,
    WIDGET_STUDIO_TABS,
    type StudioTabId,
    type WidgetPageId,
} from '../widgetNavStore';
import type { WidgetStudioConfig } from './types';

const SENSITIVE_KEY_RE = /token|secret|password|apikey|api_key|auth|cookie|credential|private_key|bearer|access_key/i;

/** Recursively strips any credential-like field before context is sent to the AI assistant. */
export function sanitizeForAi(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(sanitizeForAi);
    if (!value || typeof value !== 'object') return value;
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        if (SENSITIVE_KEY_RE.test(key)) continue;
        out[key] = sanitizeForAi(val);
    }
    return out;
}

export interface WidgetStudioSnapshot {
    widgetId: string;
    activePage: WidgetPageId;
    activePageLabel: string;
    activeStudioTab: StudioTabId | null;
    activeStudioTabLabel: string | null;
    linkedProject: string | null;
    availablePages: ReadonlyArray<{ id: WidgetPageId; label: string; summary: string }>;
    availableStudioTabs: ReadonlyArray<{ id: StudioTabId; label: string; summary: string }>;
    availableCrmTabs: ReadonlyArray<{ id: string; label: string }>;
    configJson: unknown;
}

export function buildWidgetStudioSnapshot(params: {
    widgetId: string;
    page: WidgetPageId;
    studioTab: StudioTabId;
    linkedProjectName: string | null;
    config: WidgetStudioConfig | null;
}): WidgetStudioSnapshot {
    const pageMeta = WIDGET_PAGES.find(p => p.id === params.page);
    const tabMeta = params.page === 'studio'
        ? WIDGET_STUDIO_TABS.find(t => t.id === params.studioTab) ?? null
        : null;
    return {
        widgetId: params.widgetId,
        activePage: params.page,
        activePageLabel: pageMeta?.label ?? params.page,
        activeStudioTab: tabMeta?.id ?? null,
        activeStudioTabLabel: tabMeta?.label ?? null,
        linkedProject: params.linkedProjectName,
        availablePages: WIDGET_PAGES,
        availableStudioTabs: WIDGET_STUDIO_TABS,
        availableCrmTabs: WIDGET_CRM_TABS,
        configJson: params.config ? sanitizeForAi(params.config) : null,
    };
}

/**
 * Dedicated built-in skill for the Website Widget Studio assistant.
 * Dynamically generated from live nav constants and sanitized config JSON so UI changes stay in sync.
 */
export function buildWidgetStudioSkillPrompt(snapshot: WidgetStudioSnapshot): string {
    const location = snapshot.activeStudioTabLabel
        ? `${snapshot.activePageLabel} > ${snapshot.activeStudioTabLabel}`
        : snapshot.activePageLabel;

    return [
        '# Built-in Skill: Cluaiz Website Widget Studio Assistant',
        '',
        'You are the dedicated assistant embedded inside the Website Widget sidebar.',
        'Stay focused strictly on helping the user configure, review, and troubleshoot this website widget.',
        'Never ask for, invent, or reveal API keys, auth tokens, passwords, or private credentials.',
        '',
        `Current screen: ${location}`,
        `Widget ID: ${snapshot.widgetId}`,
        `Linked project: ${snapshot.linkedProject ?? 'none'}`,
        '',
        'All settings live in one JSON config object (configJson below).',
        'When the user asks to change settings, return the exact minimal JSON patch matching configJson keys,',
        'especially launcher.triggerBehaviors, launcher.triggerMessages (1-3 SMS options per behavior),',
        'launcher.triggerMessagePick ("top" | "rotate"), launcher.notificationSound, and identity fields.',
        'If the user asks about another screen or tab, explain where it lives using availablePages / availableStudioTabs.',
        '',
        'Live sanitized snapshot (JSON):',
        '```json',
        JSON.stringify(snapshot, null, 2),
        '```',
    ].join('\n');
}

/** Dynamic "/" quick items so the user or assistant can jump to or reference any page/tab/config. */
export function buildWidgetSlashItems(): MentionItem[] {
    const items: MentionItem[] = [
        {
            id: 'widget:config-json',
            name: 'widget-config.json',
            kind: 'Config',
        },
    ];
    for (const tab of WIDGET_STUDIO_TABS) {
        items.push({
            id: `widget:studio:${tab.id}`,
            name: `Studio: ${tab.label}`,
            kind: 'Tab',
        });
    }
    for (const page of WIDGET_PAGES) {
        if (page.id === 'studio') continue;
        items.push({
            id: `widget:page:${page.id}`,
            name: page.label,
            kind: 'Page',
        });
    }
    return items;
}
