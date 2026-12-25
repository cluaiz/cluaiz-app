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
 * Compact Tier-1 built-in skill for the Website Widget Studio assistant.
 * Keeps always-on prompt small (~150-220 tokens): live location + compact summary + active section only,
 * rather than dumping full configs or lead histories on every turn.
 */
export function buildWidgetStudioSkillPrompt(snapshot: WidgetStudioSnapshot): string {
    const location = snapshot.activeStudioTabLabel
        ? `${snapshot.activePageLabel} > ${snapshot.activeStudioTabLabel}`
        : snapshot.activePageLabel;

    const cfg = snapshot.configJson as Record<string, unknown> | null;
    const sectionKey = snapshot.activeStudioTab === 'install'
        ? 'status'
        : snapshot.activeStudioTab === 'knowledge'
            ? 'identity'
            : snapshot.activeStudioTab === 'launcher'
                ? 'launcher'
                : snapshot.activeStudioTab === 'window'
                    ? 'window'
                    : snapshot.activeStudioTab === 'behavior'
                        ? 'behavior'
                        : null;
    const activeSection = cfg && sectionKey ? { [sectionKey]: cfg[sectionKey] } : null;

    return [
        '# Built-in Skill: Cluaiz Website Widget Assistant',
        'Focus strictly on this website widget (config, pages, leads, inbox). Never request or expose tokens, keys, passwords, or secrets.',
        `Screen: ${location} | Widget: ${snapshot.widgetId} | Project: ${snapshot.linkedProject ?? 'none'}`,
        `Pages: ${snapshot.availablePages.map(p => p.id).join(', ')} | Studio tabs: ${snapshot.availableStudioTabs.map(t => t.id).join(', ')}`,
        'Return minimal JSON patches matching the active section keys (e.g. launcher.triggerBehaviors, launcher.triggerMessages, launcher.notificationSound).',
        'Only reference leads/inbox counts and ask for the specific record or section needed to keep token use low.',
        activeSection ? `Active section JSON:\n\`\`\`json\n${JSON.stringify(activeSection)}\n\`\`\`` : '',
    ].filter(Boolean).join('\n');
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
