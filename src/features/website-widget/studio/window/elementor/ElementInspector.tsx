import { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, ImagePlus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { ColorField } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { useWidgetRuntime } from '../../widgetRuntimeContext';
import type {
    BlockActionType,
    BlockAlign,
    ShortcutsLayout,
    WindowBlock,
    WindowFormField,
    WindowFormFieldKind,
    WindowPageItem,
} from '../windowTypes';
import { ELEMENT_CATALOG } from './elementCatalog';

type InspectorTab = 'content' | 'style' | 'advanced';

const FIELD_KINDS: Array<{ value: WindowFormFieldKind; label: string }> = [
    { value: 'text', label: 'Text input' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'textarea', label: 'Long text' },
    { value: 'select', label: 'Dropdown' },
    { value: 'date', label: 'Date (Calendar)' },
    { value: 'checkbox', label: 'Checkbox' },
];

const ACTION_OPTIONS: Array<{ value: BlockActionType; label: string }> = [
    { value: 'none', label: 'None' },
    { value: 'chat', label: 'Start chat prompt' },
    { value: 'page', label: 'Open widget page' },
    { value: 'url', label: 'Redirect / Open URL' },
    { value: 'webhook', label: 'Webhook / API endpoint' },
];

export function ElementInspector({
    block,
    index,
    total,
    pages,
    canEdit = true,
    onBack,
    onUpdate,
    onMove,
    onDuplicate,
    onDelete,
}: {
    block: WindowBlock;
    index: number;
    total: number;
    pages: WindowPageItem[];
    canEdit?: boolean;
    onBack: () => void;
    onUpdate: (patch: Partial<WindowBlock>) => void;
    onMove: (delta: -1 | 1) => void;
    onDuplicate: () => void;
    onDelete: () => void;
}) {
    const [tab, setTab] = useState<InspectorTab>('content');
    const [newFieldKind, setNewFieldKind] = useState<WindowFormFieldKind>('text');
    const imgInputRef = useRef<HTMLInputElement>(null);
    const runtime = useWidgetRuntime();
    const meta = ELEMENT_CATALOG.find(e => e.kind === block.kind);
    const s = block.style ?? {};
    const c = block.container ?? {};
    const action = block.action ?? { type: 'none' as BlockActionType, value: '', method: 'POST' as const };
    const fields = block.fields ?? [];

    const patchStyle = (patch: Partial<NonNullable<WindowBlock['style']>>) => onUpdate({ style: { ...s, ...patch } });
    const patchContainer = (patch: Partial<NonNullable<WindowBlock['container']>>) => onUpdate({ container: { ...c, ...patch } });
    const patchAction = (patch: Partial<NonNullable<WindowBlock['action']>>) => onUpdate({ action: { ...action, ...patch } });

    const addFormField = () => {
        const label = FIELD_KINDS.find(k => k.value === newFieldKind)?.label ?? 'Field';
        const next: WindowFormField = {
            id: `f-${Date.now()}`,
            kind: newFieldKind,
            label,
            placeholder: newFieldKind === 'date' ? 'Pick a date' : `Enter ${label.toLowerCase()}`,
            options: newFieldKind === 'select' ? ['Option A', 'Option B'] : undefined,
        };
        onUpdate({ fields: [...fields, next] });
    };

    const updateField = (id: string, patch: Partial<WindowFormField>) =>
        onUpdate({ fields: fields.map(f => (f.id === id ? { ...f, ...patch } : f)) });

    return (
        <div className="flex flex-col gap-md">
            <div className="flex min-h-[var(--control-h-md)] items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-sm py-xs">
                <div className="flex min-w-0 items-center gap-xs">
                    <IconButton size="xs" aria-label="Back to elements" onClick={onBack}><ArrowLeft size={14} aria-hidden="true" /></IconButton>
                    <Badge tone="accent" size="sm">{meta?.label ?? block.kind}</Badge>
                    <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{block.title || meta?.label}</span>
                </div>
                <div className="flex shrink-0 items-center gap-xs">
                    <IconButton size="xs" disabled={!canEdit || index <= 0} aria-label="Move up" onClick={() => onMove(-1)}><ArrowUp size={12} aria-hidden="true" /></IconButton>
                    <IconButton size="xs" disabled={!canEdit || index >= total - 1} aria-label="Move down" onClick={() => onMove(1)}><ArrowDown size={12} aria-hidden="true" /></IconButton>
                    <IconButton size="xs" disabled={!canEdit} aria-label="Duplicate element" onClick={onDuplicate}><Copy size={12} aria-hidden="true" /></IconButton>
                    <IconButton size="xs" disabled={!canEdit} aria-label="Delete element" onClick={onDelete}><Trash2 size={12} aria-hidden="true" /></IconButton>
                </div>
            </div>

            <Tabs
                variant="underline"
                size="sm"
                fullWidth
                value={tab}
                onChange={v => setTab(v as InspectorTab)}
                items={[
                    { id: 'content', label: 'Content' },
                    { id: 'style', label: 'Style' },
                    { id: 'advanced', label: 'Advanced' },
                ]}
            />

            {tab === 'content' && (
                <div className="flex flex-col gap-md">
                    {(block.kind === 'container' || block.kind === 'columns' || block.kind === 'grid') && (
                        <>
                            <Input label="Layer label" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                            {block.kind === 'container' && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Direction</span>
                                    <Tabs
                                        variant="segment"
                                        size="sm"
                                        fullWidth
                                        value={c.direction ?? 'column'}
                                        onChange={v => patchContainer({ direction: v as 'row' | 'column' })}
                                        items={[
                                            { id: 'column', label: 'Column ↓' },
                                            { id: 'row', label: 'Row →' },
                                        ]}
                                    />
                                </div>
                            )}
                            {(block.kind === 'columns' || block.kind === 'grid') && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Columns</span>
                                    <Tabs
                                        variant="segment"
                                        size="sm"
                                        fullWidth
                                        value={String(c.columns ?? 2)}
                                        onChange={v => patchContainer({ columns: Number(v) })}
                                        items={[
                                            { id: '1', label: '1' },
                                            { id: '2', label: '2' },
                                            { id: '3', label: '3' },
                                            { id: '4', label: '4' },
                                        ]}
                                    />
                                </div>
                            )}
                            <ElasticSlider min={0} max={32} step={2} value={c.gapPx ?? 10} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Inner gap" label="Gap between items" onChange={v => patchContainer({ gapPx: v })} />
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Align items</span>
                                <Tabs
                                    variant="segment"
                                    size="sm"
                                    fullWidth
                                    value={c.alignItems ?? 'stretch'}
                                    onChange={v => patchContainer({ alignItems: v as NonNullable<WindowBlock['container']>['alignItems'] })}
                                    items={[
                                        { id: 'start', label: 'Start' },
                                        { id: 'center', label: 'Center' },
                                        { id: 'end', label: 'End' },
                                        { id: 'stretch', label: 'Fill' },
                                    ]}
                                />
                            </div>
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Justify</span>
                                <Tabs
                                    variant="segment"
                                    size="sm"
                                    fullWidth
                                    value={c.justifyContent ?? 'start'}
                                    onChange={v => patchContainer({ justifyContent: v as NonNullable<WindowBlock['container']>['justifyContent'] })}
                                    items={[
                                        { id: 'start', label: 'Start' },
                                        { id: 'center', label: 'Center' },
                                        { id: 'between', label: 'Spread' },
                                    ]}
                                />
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!canEdit}
                                onClick={() => {
                                    const col: WindowBlock = {
                                        id: `col-${Date.now().toString(36)}`,
                                        kind: 'container',
                                        enabled: true,
                                        title: `Column ${(block.children?.length ?? 0) + 1}`,
                                        container: { direction: 'column', gapPx: 8 },
                                        style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 },
                                        children: [],
                                    };
                                    onUpdate({ children: [...(block.children ?? []), col] });
                                }}
                            >
                                <Plus size={13} aria-hidden="true" /> Add inner cell / column
                            </Button>
                        </>
                    )}
                    {block.kind === 'hero' && (
                        <>
                            <div className="grid gap-md md:grid-cols-2">
                                <Input label="Greeting title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                                <Input label="Subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                            </div>
                            <Input label="Action button (Left/Right logo)" labelPosition="stacked" value={block.ctaLabel ?? ''} disabled={!canEdit} onChange={e => onUpdate({ ctaLabel: e.target.value })} />
                            <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                                <span className="text-xs font-medium text-[var(--text-primary)]">Show time greeting (Good morning/evening)</span>
                                <ToggleSwitch size="sm" active={block.showDynamicGreeting !== false} disabled={!canEdit} aria-label="Toggle time greeting" onToggle={() => onUpdate({ showDynamicGreeting: block.showDynamicGreeting === false })} />
                            </div>
                            <p className="text-2xs text-[var(--text-muted)]">Cover banner image, curve corners, and logo alignment live in the Theme tab.</p>
                        </>
                    )}

                    {(block.kind === 'heading' || block.kind === 'banner' || block.kind === 'badge' || block.kind === 'text') && (
                        <>
                            <Input label="Title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                            {block.kind !== 'text' && (
                                <Input label="Subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                            )}
                            {(block.kind === 'text' || block.kind === 'banner') && (
                                <TextArea label="Body text" rows={3} value={block.body ?? ''} disabled={!canEdit} onChange={e => onUpdate({ body: e.target.value })} />
                            )}
                        </>
                    )}

                    {block.kind === 'ask' && (
                        <Input label="Search placeholder" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                    )}

                    {block.kind === 'shortcuts' && (
                        <>
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Card layout</span>
                                <Tabs variant="segment" size="md" fullWidth value={block.layout ?? 'bento'} onChange={v => onUpdate({ layout: v as ShortcutsLayout })} items={[{ id: 'bento', label: 'Bento' }, { id: 'grid', label: 'Grid' }, { id: 'list', label: 'List' }]} />
                            </div>
                            <Input label="Section title (optional)" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                        </>
                    )}

                    {(block.kind === 'highlights' || block.kind === 'faqs' || block.kind === 'contact' || block.kind === 'rating') && (
                        <Input label="Section title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                    )}

                    {block.kind === 'image' && (
                        <>
                            <input
                                ref={imgInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={e => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    if (runtime?.saveAssetFile) {
                                        void runtime.saveAssetFile('media', file)
                                            .then(relPath => onUpdate({ mediaUrl: relPath }))
                                            .catch(() => {});
                                    } else {
                                        const reader = new FileReader();
                                        reader.onload = () => { if (typeof reader.result === 'string') onUpdate({ mediaUrl: reader.result }); };
                                        reader.readAsDataURL(file);
                                    }
                                }}
                            />
                            <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => imgInputRef.current?.click()}><ImagePlus size={14} aria-hidden="true" /> Upload image</Button>
                            <Input label="Or image URL" labelPosition="stacked" placeholder="https://..." value={block.mediaUrl ?? ''} disabled={!canEdit} onChange={e => onUpdate({ mediaUrl: e.target.value })} />
                            <Input label="Caption title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                            <Input label="Caption subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                        </>
                    )}

                    {block.kind === 'video' && (
                        <>
                            <Input label="YouTube or demo video URL" labelPosition="stacked" placeholder="https://www.youtube.com/watch?v=..." value={block.mediaUrl ?? ''} disabled={!canEdit} onChange={e => onUpdate({ mediaUrl: e.target.value })} />
                            <Input label="Card title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                            <Input label="Subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                        </>
                    )}

                    {block.kind === 'button' && (
                        <>
                            <Input label="Button label" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value, action: { ...action, label: e.target.value } })} />
                            <p className="text-2xs text-[var(--text-muted)]">Set what happens on click in the Advanced tab (Chat, Page, URL, or Webhook).</p>
                        </>
                    )}

                    {block.kind === 'calendar' && (
                        <>
                            <Input label="Title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                            <Input label="Subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />
                            <Input label="Confirm button label" labelPosition="stacked" value={block.ctaLabel ?? ''} disabled={!canEdit} onChange={e => onUpdate({ ctaLabel: e.target.value })} />
                        </>
                    )}

                    {block.kind === 'sdk_form' && (
                        <>
                            <div className="grid gap-md md:grid-cols-2">
                                <Input label="Form title" labelPosition="stacked" value={block.title ?? ''} disabled={!canEdit} onChange={e => onUpdate({ title: e.target.value })} />
                                <Input label="Submit button" labelPosition="stacked" value={block.ctaLabel ?? ''} disabled={!canEdit} onChange={e => onUpdate({ ctaLabel: e.target.value })} />
                            </div>
                            <Input label="Subtitle" labelPosition="stacked" value={block.subtitle ?? ''} disabled={!canEdit} onChange={e => onUpdate({ subtitle: e.target.value })} />

                            <div className="flex flex-wrap items-center justify-between gap-sm">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Form fields ({fields.length})</span>
                                <div className="flex items-center gap-xs">
                                    <Dropdown trigger="button" size="sm" select="single" aria-label="New field type" disabled={!canEdit} value={newFieldKind} options={FIELD_KINDS} onChange={v => setNewFieldKind(v as WindowFormFieldKind)} />
                                    <Button variant="outline" size="sm" disabled={!canEdit} onClick={addFormField}><Plus size={12} aria-hidden="true" /> Add</Button>
                                </div>
                            </div>

                            <div className="flex flex-col gap-xs">
                                {fields.map((f, fIdx) => (
                                    <div key={f.id} className="flex flex-col gap-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-sm">
                                        <div className="flex items-center justify-between gap-sm">
                                            <Badge tone="neutral" size="sm">{f.kind}</Badge>
                                            <div className="flex items-center gap-0.5">
                                                <IconButton size="xs" disabled={!canEdit || fIdx === 0} aria-label="Move field up" onClick={() => { const l = [...fields]; [l[fIdx - 1], l[fIdx]] = [l[fIdx], l[fIdx - 1]]; onUpdate({ fields: l }); }}><ArrowUp size={11} aria-hidden="true" /></IconButton>
                                                <IconButton size="xs" disabled={!canEdit} aria-label="Remove field" onClick={() => onUpdate({ fields: fields.filter(x => x.id !== f.id) })}><Trash2 size={11} aria-hidden="true" /></IconButton>
                                            </div>
                                        </div>
                                        <div className="grid gap-sm md:grid-cols-2">
                                            <Input label="Label" labelPosition="stacked" value={f.label} disabled={!canEdit} onChange={e => updateField(f.id, { label: e.target.value })} />
                                            <Input label="Placeholder" labelPosition="stacked" value={f.placeholder ?? ''} disabled={!canEdit} onChange={e => updateField(f.id, { placeholder: e.target.value })} />
                                        </div>
                                        {f.kind === 'select' && (
                                            <Input label="Options (comma separated)" labelPosition="stacked" value={(f.options ?? []).join(', ')} disabled={!canEdit} onChange={e => updateField(f.id, { options: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {block.kind === 'spacer' && (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Height</span>
                            <ElasticSlider min={8} max={64} step={4} value={block.heightPx ?? 20} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Spacer height" onChange={v => onUpdate({ heightPx: v })} />
                        </div>
                    )}

                    {block.kind === 'divider' && (
                        <p className="text-2xs text-[var(--text-muted)]">Clean theme-aware divider. Adjust spacing and color in Style / Advanced.</p>
                    )}
                </div>
            )}

            {tab === 'style' && (
                <div className="flex flex-col gap-md">
                    <div className="flex items-center justify-between gap-sm">
                        <span className="text-2xs text-[var(--text-muted)]">Inherits global Theme unless overridden below.</span>
                        <Button variant="ghost" size="sm" disabled={!canEdit} onClick={() => onUpdate({ style: undefined })}><RotateCcw size={12} aria-hidden="true" /> Reset</Button>
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Alignment</span>
                        <Tabs variant="segment" size="md" fullWidth value={s.align ?? 'left'} onChange={v => patchStyle({ align: v as BlockAlign })} items={[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]} />
                    </div>
                    <div className="grid gap-md md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Background override</span>
                            <div className="flex items-center gap-xs">
                                <ColorField value={s.bgColor || '#1e1e24'} disabled={!canEdit} aria-label="Block background color" onChange={hex => patchStyle({ bgColor: hex })} />
                                {s.bgColor && <Button variant="ghost" size="sm" onClick={() => patchStyle({ bgColor: undefined })}>Clear</Button>}
                            </div>
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Text color override</span>
                            <div className="flex items-center gap-xs">
                                <ColorField value={s.textColor || '#ffffff'} disabled={!canEdit} aria-label="Block text color" onChange={hex => patchStyle({ textColor: hex })} />
                                {s.textColor && <Button variant="ghost" size="sm" onClick={() => patchStyle({ textColor: undefined })}>Clear</Button>}
                            </div>
                        </div>
                    </div>
                    <div className="grid gap-md md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Border width</span>
                            <ElasticSlider min={0} max={4} step={1} value={s.borderWidthPx ?? 0} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Block border width" onChange={v => patchStyle({ borderWidthPx: v })} />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Corner radius</span>
                            <ElasticSlider min={0} max={28} step={2} value={s.radiusPx ?? 12} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Block corner radius" onChange={v => patchStyle({ radiusPx: v })} />
                        </div>
                    </div>
                    <div className="grid gap-md md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Font size</span>
                            <ElasticSlider min={11} max={26} step={1} value={s.fontSizePx ?? 13} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Block font size" onChange={v => patchStyle({ fontSizePx: v })} />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Shadow</span>
                            <Tabs variant="segment" size="sm" fullWidth value={s.shadow ?? 'none'} onChange={v => patchStyle({ shadow: v as NonNullable<WindowBlock['style']>['shadow'] })} items={[{ id: 'none', label: 'None' }, { id: 'sm', label: 'SM' }, { id: 'md', label: 'MD' }, { id: 'lg', label: 'LG' }]} />
                        </div>
                    </div>
                </div>
            )}

            {tab === 'advanced' && (
                <div className="flex flex-col gap-md">
                    <div className="grid gap-md md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Padding</span>
                            <ElasticSlider min={0} max={28} step={2} value={s.paddingPx ?? 0} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Block padding" onChange={v => patchStyle({ paddingPx: v })} />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Margin top</span>
                            <ElasticSlider min={0} max={32} step={2} value={s.marginTopPx ?? 0} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Block margin top" onChange={v => patchStyle({ marginTopPx: v })} />
                        </div>
                    </div>
                    <div className="flex flex-col gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Action / Endpoint after click or submit</span>
                        <Dropdown trigger="button" size="md" select="single" aria-label="Action type" disabled={!canEdit} value={action.type} options={ACTION_OPTIONS} onChange={v => patchAction({ type: v as BlockActionType })} />
                        {action.type === 'chat' && (
                            <Input label="Chat prompt to send" labelPosition="stacked" placeholder="Tell me about pricing" value={action.value ?? ''} disabled={!canEdit} onChange={e => patchAction({ value: e.target.value })} />
                        )}
                        {action.type === 'page' && (
                            <Dropdown trigger="button" size="md" select="single" aria-label="Target widget page" disabled={!canEdit} value={action.value || pages[0]?.id || 'chat'} options={pages.map(p => ({ value: p.id, label: p.label }))} onChange={v => patchAction({ value: String(v) })} />
                        )}
                        {action.type === 'url' && (
                            <Input label="Destination URL (supports {{field}} tags)" labelPosition="stacked" placeholder="https://example.com/thanks?name={{name}}" value={action.value ?? ''} disabled={!canEdit} onChange={e => patchAction({ value: e.target.value })} />
                        )}
                        {action.type === 'webhook' && (
                            <>
                                <div className="grid gap-md md:grid-cols-2">
                                    <Input label="Endpoint URL" labelPosition="stacked" placeholder="https://api.example.com/hook" value={action.value ?? ''} disabled={!canEdit} onChange={e => patchAction({ value: e.target.value })} />
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">HTTP method</span>
                                        <Tabs variant="segment" size="md" fullWidth value={action.method ?? 'POST'} onChange={v => patchAction({ method: v as 'POST' | 'GET' })} items={[{ id: 'POST', label: 'POST' }, { id: 'GET', label: 'GET' }]} />
                                    </div>
                                </div>
                                <p className="text-2xs text-[var(--text-muted)]">Schema is saved cleanly; live authenticated webhook delivery runs once Engine widget backend is connected.</p>
                            </>
                        )}
                    </div>
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <span className="text-xs font-medium text-[var(--text-primary)]">Visible on page</span>
                        <ToggleSwitch size="sm" active={block.enabled} disabled={!canEdit} aria-label="Toggle block visibility" onToggle={() => onUpdate({ enabled: !block.enabled })} />
                    </div>
                    <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <span className="text-xs font-medium text-[var(--text-primary)]">Hide on mobile preview</span>
                        <ToggleSwitch size="sm" active={Boolean(block.hideOnMobile)} disabled={!canEdit} aria-label="Hide block on mobile" onToggle={() => onUpdate({ hideOnMobile: !block.hideOnMobile })} />
                    </div>
                    <TextArea label="Scoped custom CSS (optional)" rows={3} placeholder="/* e.g. letter-spacing: 0.02em; */" value={block.customCss ?? ''} disabled={!canEdit} onChange={e => onUpdate({ customCss: e.target.value })} />
                </div>
            )}
        </div>
    );
}
