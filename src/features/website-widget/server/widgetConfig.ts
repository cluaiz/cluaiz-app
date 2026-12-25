import type { FaqItem, WidgetStudioConfig } from '../studio/types';
import type { BuilderPage, PageBlock } from '@cluaiz/page-builder';

/** The settings of a widget in the App and as `widgets.upsert` takes them (cluaiz-widget/docs/server-methods.md) */
export type Fields = Record<string, unknown>;
export interface ServerWidget {
    id: string;
    project_id: string;
    /** Missing on a server that cannot tell an old edit from a new one */
    version?: number;
    config: Fields;
    /** Names of the pictures the server has; missing on a server that takes none */
    pictures?: string[];
    updated_at: number;
}
export interface WidgetDraft { projectId: string; serverAddress: string; studioConfig: WidgetStudioConfig }

export const DESIGN_SCHEMA = 1;
export const isFields = (value: unknown): value is Fields => value !== null && typeof value === 'object' && !Array.isArray(value);
const fields = (value: unknown): Fields => isFields(value) ? value : {};
const texts = (value: unknown): string[] => Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : [];

/** The widget of an answer; null when it cannot be one, so that a broken answer never replaces a draft */
export function readWidget(value: unknown): ServerWidget | null {
    if (!isFields(value) || typeof value.id !== 'string' || !isFields(value.config)) return null;
    return {
        id: value.id, project_id: typeof value.project_id === 'string' ? value.project_id : '', config: value.config,
        updated_at: Number(value.updated_at) || 0,
        ...(typeof value.version === 'number' && { version: value.version }),
        ...(Array.isArray(value.pictures) && { pictures: texts(value.pictures) }),
    };
}

/** Every block of the pages, with the blocks inside it */
export function allBlocks(pages: readonly BuilderPage[] | undefined): PageBlock[] {
    const inside = (blocks?: PageBlock[]): PageBlock[] => (blocks ?? []).flatMap(block => [block, ...inside(block.children)]);
    return (pages ?? []).flatMap(page => inside(page.blocks));
}

/** The pictures that the settings name, as `assets/<file>` */
export function pictureNames(studio: WidgetStudioConfig): string[] {
    const { rich } = studio.window, blocks = allBlocks(rich.pages);
    const named = [rich.about?.logoUrl, rich.about?.coverUrl, ...(rich.home?.banners ?? []), ...blocks.flatMap(block => [block.mediaUrl, block.imageUrl])];
    return [...new Set(named.filter((one): one is string => typeof one === 'string' && one.startsWith('assets/') && !one.includes('..')))];
}

/** The field that names the person, in every form that the page builder makes */
const NAME_FIELD = 'f-name';
function formsOf(studio: WidgetStudioConfig, stored: unknown): Fields[] {
    const before = new Map((Array.isArray(stored) ? stored : []).filter(isFields).map(form => [form.id, form.name_field_id]));
    return allBlocks(studio.window.rich.pages).filter(block => block.kind === 'sdk_form').map(block => {
        const list = (block.fields ?? []).map(({ id, kind, label, options }) => {
            const choices = (options ?? []).filter(one => one.trim());
            return { id, kind, label, ...(choices.length > 0 && { options: choices }) };
        });
        const name = [before.get(block.id), NAME_FIELD].find(id => list.some(field => field.id === id));
        return { id: block.id, name: block.title?.trim() || 'Form', fields: list, ...(name !== undefined && { name_field_id: name }) };
    });
}

/**
 * `stored` is what the server has now: limits, retention, the model and settings of a newer App are not edited here, and a save
 * replaces the whole configuration, so they are sent back as they came.
 */
export function toServerConfig({ projectId, serverAddress, studioConfig: studio }: WidgetDraft, id: string, stored: Fields = {}): Fields {
    const { identity, content, behavior } = studio, { offlineMessage, name, subtitle, greeting, placeholder } = identity;
    const websites = behavior.allowedOrigins.filter(origin => origin !== serverAddress);
    return {
        model: null, ...stored,
        id, org_id: typeof stored.org_id === 'string' ? stored.org_id : '', project_id: projectId, status: studio.status,
        identity: { ...fields(stored.identity), name, subtitle, greeting, placeholder },
        // The chat window is a page of the server and writes to it, so the server refuses its own window without this
        allowed_origins: serverAddress ? [...websites, serverAddress] : websites,
        handover: { ...fields(stored.handover), handoff_timeout_secs: behavior.handoffTimeoutSecs, ai_return_secs: Math.round(behavior.aiReturnHours * 3600) },
        // A row that nobody wrote into is no reason to refuse the save
        quick_replies: content.quickReplies.filter(one => one.trim()),
        faqs: content.faqs.filter(one => one.question.trim() || one.answer.trim()).map(({ id: faq, question, answer }) => ({ id: faq, question, answer })),
        forms: formsOf(studio, stored.forms),
        design: { ...fields(stored.design), schema: DESIGN_SCHEMA, offline_message: offlineMessage, lead_fields: content.leadFields, launcher: studio.launcher, window: studio.window, app: { ...fields(fields(stored.design).app), server_address: serverAddress } },
        behavior: { ...fields(stored.behavior), mode: behavior.mode, ai: behavior.ai },
    };
}

/** Values of a known kind only: a number where a text belongs would stop the page from being drawn. Unknown keys are kept. */
function fitted<Value>(base: Value, value: unknown, free: readonly string[] = []): Value {
    if (Array.isArray(base)) return (Array.isArray(value) ? value.filter(one => base.length === 0 || typeof one === typeof base[0] && one !== null) : base) as Value;
    if (isFields(base)) {
        if (!isFields(value)) return base;
        const known = Object.entries(base).map(([key, usual]) => [key, value[key] === undefined ? usual : free.includes(key) ? value[key] : fitted(usual, value[key], free)]);
        return { ...value, ...Object.fromEntries(known) } as Value;
    }
    return typeof value === typeof base ? value as Value : base;
}

const seconds = (value: unknown, usual: number) => typeof value === 'number' && value > 0 ? value : usual;
const MODES: readonly unknown[] = ['ai-and-human', 'ai-only', 'human-only'];

/** What the server holds the look or the AI's rules for; an older server has neither */
export const keepsLook = (widget: ServerWidget) => isFields(widget.config.design);

/**
 * The server's settings for the App. A part that the server does not know stays as it is in `draft`; a key that is missing in a part it
 * does know has its usual value from `usual`. The result still goes through `mergeStudioConfig`.
 */
export function fromServer(widget: ServerWidget, draft: WidgetDraft, usual: WidgetStudioConfig): WidgetDraft {
    const { config } = widget, now = draft.studioConfig, design = isFields(config.design) ? config.design : null, rules = isFields(config.behavior) ? config.behavior : null;
    const { name, subtitle, greeting, placeholder } = fitted(now.identity, config.identity), handover = fields(config.handover);
    const said = design && fields(design.app).server_address, serverAddress = typeof said === 'string' ? said : draft.serverAddress;
    const look = design && {
        launcher: fitted(usual.launcher, design.launcher),
        window: fitted(usual.window, design.window),
    };
    const faqs = (Array.isArray(config.faqs) ? config.faqs : []).filter((one): one is FaqItem => isFields(one) && [one.id, one.question, one.answer].every(text => typeof text === 'string'));
    return {
        projectId: widget.project_id, serverAddress,
        studioConfig: {
            ...now, ...look,
            status: config.status === 'paused' ? 'paused' : 'active',
            identity: { ...now.identity, name, subtitle, greeting, placeholder, ...(design && { offlineMessage: typeof design.offline_message === 'string' ? design.offline_message : usual.identity.offlineMessage }) },
            content: {
                quickReplies: texts(config.quick_replies), faqs,
                leadFields: design ? (Array.isArray(design.lead_fields) ? texts(design.lead_fields) as typeof now.content.leadFields : usual.content.leadFields) : now.content.leadFields,
            },
            behavior: {
                ...now.behavior,
                allowedOrigins: texts(config.allowed_origins).filter(origin => origin !== serverAddress),
                handoffTimeoutSecs: seconds(handover.handoff_timeout_secs, now.behavior.handoffTimeoutSecs),
                aiReturnHours: seconds(handover.ai_return_secs, now.behavior.aiReturnHours * 3600) / 3600,
                // The thinking effort is a word or a number
                ...(rules && { mode: MODES.includes(rules.mode) ? rules.mode as typeof now.behavior.mode : usual.behavior.mode, ai: fitted(usual.behavior.ai, rules.ai, ['thinkingEffort']) }),
            },
        },
    };
}

/** One text for the same settings: the server may give the keys in another order */
function ordered(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(ordered);
    return isFields(value) ? Object.fromEntries(Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => [key, ordered(value[key])])) : value;
}
export const sameSettings = (one: unknown, other: unknown) => JSON.stringify(ordered(one)) === JSON.stringify(ordered(other));

/** True when a save would change nothing. `read` is `fromServer` with the App's own merge behind it. */
export function isSaved(draft: WidgetDraft, widget: ServerWidget, read: (widget: ServerWidget, draft: WidgetDraft) => WidgetDraft): boolean {
    const written = (one: WidgetDraft) => toServerConfig(one, widget.id, widget.config);
    return sameSettings(written(draft), written(read(widget, draft)));
}
