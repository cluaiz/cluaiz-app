import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_STUDIO_CONFIG, mergeStudioConfig, type WidgetStudioConfig } from '../src/features/website-widget/studio/types';
import { buildStarterPages, createElementBlock, ELEMENT_CATALOG, PAGE_TEMPLATES, type BuilderPage } from '../packages/page-builder/src/index.ts';
import { fromServer, isSaved, pictureNames, readWidget, toServerConfig, type Fields, type ServerWidget, type WidgetDraft } from '../src/features/website-widget/server/widgetConfig.ts';

const SERVER = 'https://widget.example.com';
const read = (widget: ServerWidget, draft: WidgetDraft): WidgetDraft => { const raw = fromServer(widget, draft, DEFAULT_STUDIO_CONFIG); return { ...raw, studioConfig: mergeStudioConfig(raw.studioConfig) }; };
function plain<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
const fresh = (): WidgetDraft => ({ projectId: '', serverAddress: '', studioConfig: structuredClone(DEFAULT_STUDIO_CONFIG) });
const widgetOf = (config: Fields, more: Partial<ServerWidget> = {}): ServerWidget => ({ id: 'w-1', project_id: String(config.project_id), version: 1, pictures: [], updated_at: 1, config: plain(config), ...more });

/** Every value of the App's settings changed, so that a forgotten one is seen */
function changed<Value>(value: Value): Value {
    if (Array.isArray(value)) return value.map(changed) as Value;
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, changed(one)])) as Value;
    return (typeof value === 'boolean' ? !value : typeof value === 'number' ? value + 1 : value) as Value;
}
function mine(): WidgetDraft {
    const studio: WidgetStudioConfig = mergeStudioConfig(changed(structuredClone(DEFAULT_STUDIO_CONFIG)));
    studio.status = 'paused';
    studio.identity = { name: 'नमस्ते Shop', subtitle: 's', greeting: 'g\nh', placeholder: 'p', offlineMessage: 'away' };
    studio.launcher = { ...studio.launcher, shape: 'pill', icon: 'bot', horizontal: 'left', vertical: 'top', offsetX: 33, offsetY: 44, magneticStrength: 0.35 };
    studio.window = { ...studio.window, theme: 'light', customAccent: '#123456' };
    studio.window.rich.about.logoUrl = 'assets/logo-1.png';
    studio.window.rich.home.banners = ['assets/banner-1.png'];
    studio.content = { quickReplies: ['One', 'Two'], faqs: [{ id: 'q', question: 'Q?', answer: 'A' }], leadFields: ['phone'] };
    studio.behavior = { mode: 'human-only', handoffTimeoutSecs: 90, aiReturnHours: 1.5, allowedOrigins: ['https://shop.example'], ai: { ...studio.behavior.ai, tone: 'sales', language: 'hi', systemPrompt: 'Be kind', thinkingEffort: 2048, temperature: 0.4 } };
    return { projectId: 'p1', serverAddress: SERVER, studioConfig: studio };
}

test('every setting of the Studio comes back as it was sent', () => {
    const draft = mine(), back = read(widgetOf(toServerConfig(draft, 'w-1')), fresh());
    assert.deepEqual(plain(back), plain(draft));
});

test('the defaults come back too, and an unchanged widget counts as saved whatever the order of the keys', () => {
    const draft = { ...fresh(), projectId: 'p1' }, config = toServerConfig(draft, 'w-1');
    assert.deepEqual(plain(read(widgetOf(config), mine()).studioConfig), plain(draft.studioConfig));
    const turned = Object.fromEntries(Object.entries(plain(config)).reverse());
    assert.equal(isSaved(draft, widgetOf(turned), read), true);
    draft.studioConfig.launcher.offsetX = 21;
    assert.equal(isSaved(draft, widgetOf(turned), read), false);
});

test('the server itself is always allowed and is not shown as a website', () => {
    const draft = mine(), config = toServerConfig(draft, 'w-1');
    assert.deepEqual(config.allowed_origins, ['https://shop.example', SERVER]);
    assert.deepEqual(read(widgetOf(config), fresh()).studioConfig.behavior.allowedOrigins, ['https://shop.example']);
    draft.studioConfig.behavior.allowedOrigins.push(SERVER);
    assert.deepEqual(toServerConfig(draft, 'w-1').allowed_origins, ['https://shop.example', SERVER], 'not twice');
    assert.deepEqual(toServerConfig({ ...draft, serverAddress: '' }, 'w-1').allowed_origins, ['https://shop.example', SERVER]);
});

test('settings that the App does not edit are sent back as they came', () => {
    const stored = { model: 'm', org_id: 'org_1', limits: { org_daily_messages: 7 }, retention: { retention_days: 5 }, keep_form_attempts: true, later: 1, handover: { extra: 2 }, design: { later: 3, app: { other: 4 } } };
    const config = toServerConfig(mine(), 'w-1', stored);
    for (const key of ['model', 'org_id', 'limits', 'retention', 'keep_form_attempts', 'later'] as const) assert.deepEqual(config[key], stored[key]);
    assert.deepEqual(config.handover, { extra: 2, handoff_timeout_secs: 90, ai_return_secs: 5400 });
    assert.equal((config.design as Fields).later, 3);
    assert.deepEqual((config.design as Fields).app, { other: 4, server_address: SERVER });
});

test('forms of the pages are sent with the ids of their fields, also from inside a container', () => {
    const draft = mine(), home = draft.studioConfig.window.rich.pages[0];
    home.blocks = [{ id: 'box', kind: 'container', enabled: true, children: [{ id: 'form-1', kind: 'sdk_form', enabled: true, title: ' ', fields: [
        { id: 'f-name', kind: 'text', label: 'Name', placeholder: 'x', required: true }, { id: 'size', kind: 'select', label: 'Size', options: ['S', ' '] }] }] }];
    draft.studioConfig.window.rich.pages = [home];
    assert.deepEqual(plain(toServerConfig(draft, 'w-1').forms), [{ id: 'form-1', name: 'Form', name_field_id: 'f-name', fields: [{ id: 'f-name', kind: 'text', label: 'Name' }, { id: 'size', kind: 'select', label: 'Size', options: ['S'] }] }]);
    const kept = toServerConfig(draft, 'w-1', { forms: [{ id: 'form-1', name_field_id: 'size' }] }).forms as Fields[];
    assert.equal(kept[0].name_field_id, 'size');
});

test('empty rows are left out, half written ones go to the server, which says what is missing', () => {
    const draft = mine();
    draft.studioConfig.content.quickReplies = ['', 'Yes', '  '];
    draft.studioConfig.content.faqs = [{ id: 'a', question: '', answer: '' }, { id: 'b', question: 'Q', answer: '' }];
    const config = toServerConfig(draft, 'w-1');
    assert.deepEqual(config.quick_replies, ['Yes']);
    assert.deepEqual(config.faqs, [{ id: 'b', question: 'Q', answer: '' }]);
});

test('an older server without the look leaves the look of this computer alone', () => {
    const draft = mine(), { design: _design, behavior: _behavior, ...older } = toServerConfig(draft, 'w-1');
    const back = read(widgetOf({ ...older, identity: { name: 'New', greeting: 'g', subtitle: '', placeholder: 'p' } }), draft);
    assert.equal(back.studioConfig.identity.name, 'New');
    assert.equal(back.studioConfig.identity.offlineMessage, 'away');
    assert.deepEqual(back.studioConfig.launcher, draft.studioConfig.launcher);
    assert.equal(back.studioConfig.behavior.ai.systemPrompt, 'Be kind');
    assert.equal(isSaved(draft, widgetOf(older), read), true);
});

test('wrong kinds of values are replaced by the usual ones, and unknown keys are kept', () => {
    const config = toServerConfig(mine(), 'w-1');
    const bad = { ...config, identity: null, quick_replies: 'x', faqs: [null, 3, { id: 1 }], allowed_origins: [4, 'https://a.example'], handover: { ai_return_secs: 'x' },
        design: { launcher: { sizePx: 'big', label: 5, triggerMessages: { time: [1, 'Hi'] }, newer: 'kept' }, window: { rich: { pages: [null, 'x'], home: 7 } }, lead_fields: 9 }, behavior: { mode: 'other', ai: { tone: 4, policy: [] } } };
    const { studioConfig: got } = read(widgetOf(bad), fresh());
    assert.equal(got.identity.name, DEFAULT_STUDIO_CONFIG.identity.name);
    assert.deepEqual([got.launcher.sizePx, got.launcher.label, got.launcher.triggerMessages.time], [56, 'Chat with us', ['Hi']]);
    assert.equal((got.launcher as unknown as Fields).newer, 'kept');
    assert.deepEqual(got.window.rich.pages.map(page => page.kind).slice(0, 2), ['home', 'chat']);
    assert.deepEqual([got.content.quickReplies, got.content.faqs, got.behavior.allowedOrigins], [[], [], ['https://a.example']]);
    assert.deepEqual([got.behavior.mode, got.behavior.ai.tone, got.behavior.aiReturnHours], ['ai-and-human', 'friendly', 24]);
});

test('an answer that is no widget is not read as one', () => {
    for (const bad of [null, 'x', [], {}, { id: 'a' }, { id: 1, config: {} }, { id: 'a', config: [] }]) assert.equal(readWidget(bad), null);
    assert.deepEqual(readWidget({ id: 'a', config: {}, updated_at: 'x' }), { id: 'a', project_id: '', config: {}, updated_at: 0 });
});

test('pictures are found in the logo, the banners and blocks inside blocks', () => {
    const { studioConfig } = mine();
    studioConfig.window.rich.pages[0].blocks = [{ id: 'c', kind: 'container', enabled: true, children: [{ id: 'i', kind: 'image', enabled: true, mediaUrl: 'assets/media-1.png' }, { id: 'j', kind: 'image', enabled: true, mediaUrl: 'https://x.example/a.png', imageUrl: 'assets/../secret' }] }];
    assert.deepEqual(pictureNames(studioConfig).sort(), ['assets/banner-1.png', 'assets/logo-1.png', 'assets/media-1.png']);
});

/** What `check_design` of cluaiz-widget/server/core/src/design.rs refuses. `badgeColor` is one of five words there for a visitor, not a color. */
function refusedByServer(value: unknown, path = 'design', key = '', depth = 0): string[] {
    if (depth > 20) return [`${path}: depth`];
    if (Array.isArray(value)) return value.flatMap((one, at) => refusedByServer(one, `${path}[${at}]`, key, depth + 1));
    if (value && typeof value === 'object') return Object.entries(value).flatMap(([name, one]) => refusedByServer(one, `${path}.${name}`, name, depth + 1));
    if (typeof value !== 'string') return [];
    const bad: string[] = [];
    if ([...value].length > 4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(value)) bad.push(`${path}: text`);
    if (key === 'badgeColor' ? !['danger', 'success', 'warning', 'info', 'accent'].includes(value) : (key.endsWith('Color') || key === 'customAccent') && value && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) bad.push(`${path}: color ${value}`);
    if (key === 'customGoogleFont' && !/^[A-Za-z0-9 -]{0,60}$/.test(value)) bad.push(`${path}: font`);
    if (['logoUrl', 'coverUrl', 'mediaUrl', 'imageUrl', 'website', 'linkedin', 'twitter', 'banners', 'server_address'].includes(key) && /^(?!https?:|mailto:|tel:)[a-z][a-z0-9+.-]*:(?!\d)/i.test(value.trim())) bad.push(`${path}: address`);
    return bad;
}

test('the server takes the defaults, every element, every template and the starter pages', () => {
    const page = (blocks: BuilderPage['blocks']): BuilderPage => ({ id: 'x', kind: 'custom', label: 'X', icon: 'info', enabled: true, blocks });
    const sets: BuilderPage[][] = [DEFAULT_STUDIO_CONFIG.window.rich.pages, buildStarterPages(), [page(ELEMENT_CATALOG.map(one => createElementBlock(one.kind)))], ...PAGE_TEMPLATES.map(one => [page(one.build())])];
    for (const pages of sets) {
        const draft = mine();
        draft.studioConfig.window.rich.pages = pages;
        const config = plain(toServerConfig(draft, 'w-1')), forms = config.forms as { id: string; name: string; fields: Fields[] }[];
        assert.deepEqual(refusedByServer(config.design), []);
        assert.ok(JSON.stringify(config.design).length < 256 * 1024);
        assert.equal(new Set(forms.map(form => form.id)).size, forms.length);
        for (const form of forms) for (const field of form.fields) {
            assert.deepEqual(Object.keys(field).filter(key => !['id', 'kind', 'label', 'options'].includes(key)), [], 'an unknown key of a field is refused');
            assert.ok(String(field.label).trim());
        }
    }
    assert.deepEqual(refusedByServer({ brandColor: 'red', website: 'javascript:alert(1)', logoUrl: 'localhost:3000' }).length, 2);
});
