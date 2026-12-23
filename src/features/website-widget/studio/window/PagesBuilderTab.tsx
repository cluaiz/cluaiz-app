import { useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    Eye,
    EyeOff,
    FileText,
    HelpCircle,
    Home,
    Info,
    Layers,
    Lock,
    MessageSquare,
    Newspaper,
    Plus,
    Rocket,
    Sparkles,
    Star,
    Trash2,
} from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig, WindowStartView } from '../types';
import { AboutTab, FaqTab, FormTab } from './FaqFormAboutTabs';
import {
    MAX_WIDGET_PAGES,
    isFixedWidgetPage,
    type WindowBlock,
    type WindowBlockKind,
    type WindowNavMode,
    type WindowPageIcon,
    type WindowPageItem,
    type WindowShortcutAction,
} from './windowTypes';

export const PAGE_ICON_MAP: Record<WindowPageIcon, typeof Home> = {
    home: Home,
    message: MessageSquare,
    help: HelpCircle,
    form: FileText,
    info: Info,
    news: Newspaper,
    sparkles: Sparkles,
    layers: Layers,
    star: Star,
    rocket: Rocket,
};

const ICON_OPTIONS: Array<{ value: WindowPageIcon; label: string }> = [
    { value: 'home', label: 'Home' },
    { value: 'message', label: 'Message' },
    { value: 'help', label: 'Help' },
    { value: 'form', label: 'Form' },
    { value: 'info', label: 'Info' },
    { value: 'news', label: 'News' },
    { value: 'sparkles', label: 'Sparkles' },
    { value: 'layers', label: 'Layers' },
    { value: 'star', label: 'Star' },
    { value: 'rocket', label: 'Rocket' },
];

const BLOCK_OPTIONS: Array<{ value: WindowBlockKind; label: string }> = [
    { value: 'hero', label: 'Hero banner' },
    { value: 'ask', label: 'Quick ask bar' },
    { value: 'shortcuts', label: 'Shortcut cards' },
    { value: 'highlights', label: 'Highlights strip' },
    { value: 'faqs', label: 'Popular FAQs' },
    { value: 'banner', label: 'Announcement banner' },
    { value: 'contact', label: 'Contact card' },
    { value: 'rating', label: 'Rating widget' },
    { value: 'text', label: 'Text block' },
];

const ACTION_OPTS: Array<{ value: WindowShortcutAction; label: string }> = [
    { value: 'chat', label: 'Start chat prompt' },
    { value: 'faq', label: 'Open FAQ page' },
    { value: 'form', label: 'Open Lead form' },
    { value: 'url', label: 'Open link' },
];

export function PagesBuilderTab({
    config,
    canEdit,
    onPatch,
    onFocusPage,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
    onFocusPage?: (pageId: string) => void;
}) {
    const rich = config.window.rich;
    const pages = rich.pages;
    const [selectedId, setSelectedId] = useState<string>(pages[0]?.id ?? 'home');
    const [newBlockKind, setNewBlockKind] = useState<WindowBlockKind>('banner');

    const selected = pages.find(p => p.id === selectedId) ?? pages[0];
    const selectedIdx = selected ? pages.findIndex(p => p.id === selected.id) : -1;
    const selectedFixed = selected ? isFixedWidgetPage(selected) : false;
    const atPageLimit = pages.length >= MAX_WIDGET_PAGES;
    const isChatOnly = rich.navMode === 'chat-only';
    const enabledPages = pages.filter(p => isFixedWidgetPage(p) || p.enabled);

    const updatePage = (id: string, patch: Partial<WindowPageItem>) =>
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => {
                if (p.id !== id) return p;
                if (isFixedWidgetPage(p)) {
                    return { ...p, blocks: patch.blocks ?? p.blocks };
                }
                return { ...p, ...patch };
            });
            return c;
        });

    const movePage = (idx: number, delta: -1 | 1) => {
        const item = pages[idx];
        if (!item || isFixedWidgetPage(item)) return;
        const nextIdx = idx + delta;
        if (nextIdx < 2 || nextIdx >= pages.length) return;
        onPatch(c => {
            const list = [...c.window.rich.pages];
            const [moved] = list.splice(idx, 1);
            list.splice(nextIdx, 0, moved);
            c.window.rich.pages = list;
            return c;
        });
    };

    const addCustomPage = () => {
        if (pages.length >= MAX_WIDGET_PAGES) return;
        const id = `page-${Date.now()}`;
        const nextPage: WindowPageItem = {
            id,
            kind: 'custom',
            label: `Page ${pages.length + 1}`,
            icon: 'layers',
            enabled: true,
            blocks: [
                { id: `blk-${Date.now()}-1`, kind: 'hero', enabled: true, title: 'Custom page', subtitle: 'Add your own content blocks below.', bgMode: 'solid' },
                { id: `blk-${Date.now()}-2`, kind: 'text', enabled: true, title: 'Welcome', body: 'Write anything you want visitors to see here.' },
            ],
        };
        onPatch(c => {
            c.window.rich.pages = [...c.window.rich.pages, nextPage];
            return c;
        });
        setSelectedId(id);
        onFocusPage?.(id);
    };

    const blocks = selected?.blocks ?? [];
    const updateBlock = (blockId: string, patch: Partial<WindowBlock>) => {
        if (!selected) return;
        updatePage(selected.id, { blocks: blocks.map(b => (b.id === blockId ? { ...b, ...patch } : b)) });
    };
    const moveBlock = (idx: number, delta: -1 | 1) => {
        if (!selected) return;
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= blocks.length) return;
        const list = [...blocks];
        const [item] = list.splice(idx, 1);
        list.splice(nextIdx, 0, item);
        updatePage(selected.id, { blocks: list });
    };
    const addBlock = () => {
        if (!selected) return;
        const meta = BLOCK_OPTIONS.find(o => o.value === newBlockKind);
        updatePage(selected.id, {
            blocks: [
                ...blocks,
                {
                    id: `blk-${Date.now()}`,
                    kind: newBlockKind,
                    enabled: true,
                    title: meta?.label ?? 'Block',
                    subtitle: newBlockKind === 'banner' ? 'New announcement for your visitors.' : '',
                    body: newBlockKind === 'text' ? 'Add custom copy here.' : '',
                    bgMode: 'solid',
                },
            ],
        });
    };

    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Pages & navigation builder</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Up to {MAX_WIDGET_PAGES} pages total. Home and Chat stay fixed; rename, change icons, or customize the rest.
                        </p>
                    </div>
                    {!isChatOnly && (
                        <Button variant="outline" size="sm" disabled={!canEdit || atPageLimit} onClick={addCustomPage}>
                            <Plus style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            {atPageLimit ? `Max ${MAX_WIDGET_PAGES} reached` : 'Add page'}
                        </Button>
                    )}
                </div>
                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Widget structure</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={rich.navMode}
                            onChange={val => onPatch(c => {
                                c.window.rich.navMode = val as WindowNavMode;
                                if (val === 'chat-only') c.window.startView = 'chat';
                                return c;
                            })}
                            items={[
                                { id: 'chat-only', label: 'Chat only' },
                                { id: 'multi-page', label: 'Multi-page' },
                            ]}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Start page</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Start page"
                            disabled={!canEdit}
                            value={isChatOnly ? 'chat' : config.window.startView}
                            options={enabledPages.slice(0, 2).map(p => ({ value: p.kind === 'chat' ? 'chat' : 'home', label: p.label }))}
                            onChange={val => onPatch(c => { c.window.startView = val as WindowStartView; return c; })}
                        />
                    </div>
                </div>
            </Card>

            {!isChatOnly && (
                <div className="flex flex-col gap-lg">
                    <Card variant="plain" padding="md" className="gap-sm">
                        <div className="flex items-center justify-between gap-sm">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Pages ({pages.length} / {MAX_WIDGET_PAGES}) — click to inspect, reorder, or toggle</span>
                            {selected && !selectedFixed && (
                                <div className="flex items-center gap-0.5">
                                    <IconButton size="xs" disabled={!canEdit || selectedIdx <= 2} aria-label={`Move ${selected.label} earlier`} onClick={() => movePage(selectedIdx, -1)}>
                                        <ArrowUp style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                    </IconButton>
                                    <IconButton size="xs" disabled={!canEdit || selectedIdx >= pages.length - 1} aria-label={`Move ${selected.label} later`} onClick={() => movePage(selectedIdx, 1)}>
                                        <ArrowDown style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                    </IconButton>
                                </div>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-xs">
                            {pages.map(p => {
                                const Icon = PAGE_ICON_MAP[p.icon] ?? Layers;
                                const active = selected?.id === p.id;
                                const fixed = isFixedWidgetPage(p);
                                return (
                                    <div
                                        key={p.id}
                                        onClick={() => { setSelectedId(p.id); onFocusPage?.(p.id); }}
                                        className={`inline-flex cursor-pointer items-center gap-sm rounded-full border bg-[var(--bg-primary)] px-md py-1.5 text-xs font-medium transition-colors ${
                                            active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)] text-[var(--text-primary)]' : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                                        } ${!fixed && !p.enabled ? 'opacity-60' : ''}`}
                                    >
                                        <Icon size={14} aria-hidden="true" />
                                        <span>{p.label}</span>
                                        {fixed ? (
                                            <Badge tone="accent" size="sm">
                                                <Lock size={10} aria-hidden="true" /> Fixed
                                            </Badge>
                                        ) : (
                                            <span onClick={e => e.stopPropagation()} className="inline-flex">
                                                <ToggleSwitch size="sm" active={p.enabled} disabled={!canEdit} aria-label={`Toggle ${p.label}`} onToggle={() => updatePage(p.id, { enabled: !p.enabled })} />
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </Card>

                    <div className="flex flex-col gap-lg">
                        {selected && (
                            <Card variant="plain" padding="lg" className="gap-lg">
                                <div className="flex items-center justify-between gap-md">
                                    <div>
                                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">{selected.label} settings</h3>
                                        {selectedFixed && (
                                            <p className="mt-xs text-xs text-[var(--text-secondary)]">Fixed default page — rename, icon, and removal are locked.</p>
                                        )}
                                    </div>
                                    {selectedFixed ? (
                                        <Badge tone="accent" size="sm">
                                            <Lock size={11} aria-hidden="true" /> Fixed
                                        </Badge>
                                    ) : selected.kind === 'custom' ? (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={!canEdit}
                                            onClick={() => {
                                                const remaining = pages.filter(p => p.id !== selected.id);
                                                onPatch(c => { c.window.rich.pages = remaining; return c; });
                                                setSelectedId(remaining[0]?.id ?? 'chat');
                                            }}
                                        >
                                            <Trash2 style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                            Delete page
                                        </Button>
                                    ) : null}
                                </div>
                                <div className="grid gap-lg md:grid-cols-2">
                                    <Input label="Page label" labelPosition="stacked" value={selected.label} disabled={!canEdit || selectedFixed} onChange={e => updatePage(selected.id, { label: e.target.value })} />
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Icon</span>
                                        <Dropdown trigger="button" size="md" select="single" aria-label="Page icon" disabled={!canEdit || selectedFixed} value={selected.icon} options={ICON_OPTIONS} onChange={val => updatePage(selected.id, { icon: val as WindowPageIcon })} />
                                    </div>
                                </div>
                            </Card>
                        )}

                        {selected && (selected.kind === 'home' || selected.kind === 'custom') && (
                            <Card variant="plain" padding="lg" className="gap-lg">
                                <div className="flex flex-wrap items-center justify-between gap-md">
                                    <div>
                                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Page blocks</h3>
                                        <p className="mt-xs text-xs text-[var(--text-secondary)]">Reorder, hide, edit, or add blocks live on this page.</p>
                                    </div>
                                    <div className="flex items-center gap-xs">
                                        <Dropdown trigger="button" size="md" select="single" aria-label="Block type to add" disabled={!canEdit} value={newBlockKind} options={BLOCK_OPTIONS} onChange={val => setNewBlockKind(val as WindowBlockKind)} />
                                        <Button variant="outline" size="sm" disabled={!canEdit} onClick={addBlock}>
                                            <Plus style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                            Add
                                        </Button>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-sm">
                                    {blocks.map((blk, idx) => (
                                        <div key={blk.id} className="flex flex-col gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                                            <div className="flex items-center justify-between gap-sm">
                                                <div className="flex items-center gap-xs">
                                                    <Badge tone={blk.enabled ? 'accent' : 'neutral'} size="sm">{blk.kind}</Badge>
                                                    <span className="text-xs font-medium text-[var(--text-primary)]">{blk.title || blk.kind}</span>
                                                </div>
                                                <div className="flex items-center gap-xs">
                                                    <IconButton size="xs" disabled={!canEdit || idx === 0} aria-label="Move block up" onClick={() => moveBlock(idx, -1)}><ArrowUp style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /></IconButton>
                                                    <IconButton size="xs" disabled={!canEdit || idx === blocks.length - 1} aria-label="Move block down" onClick={() => moveBlock(idx, 1)}><ArrowDown style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /></IconButton>
                                                    <IconButton size="xs" disabled={!canEdit} aria-label={blk.enabled ? 'Hide block' : 'Show block'} onClick={() => updateBlock(blk.id, { enabled: !blk.enabled })}>{blk.enabled ? <Eye style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> : <EyeOff style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />}</IconButton>
                                                    <IconButton size="xs" disabled={!canEdit} aria-label="Delete block" onClick={() => updatePage(selected.id, { blocks: blocks.filter(b => b.id !== blk.id) })}><Trash2 style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /></IconButton>
                                                </div>
                                            </div>

                                            {blk.enabled && (blk.kind === 'hero' || blk.kind === 'banner' || blk.kind === 'text' || blk.kind === 'ask') && (
                                                <div className="grid gap-md md:grid-cols-2">
                                                    {blk.kind !== 'ask' && <Input label="Title" labelPosition="stacked" value={blk.title ?? ''} disabled={!canEdit} onChange={e => updateBlock(blk.id, { title: e.target.value })} />}
                                                    <Input label={blk.kind === 'ask' ? 'Placeholder' : 'Subtitle'} labelPosition="stacked" value={blk.subtitle ?? ''} disabled={!canEdit} onChange={e => updateBlock(blk.id, { subtitle: e.target.value })} />
                                                    {blk.kind === 'hero' && (
                                                        <div className="flex flex-col gap-xs">
                                                            <span className="text-xs font-medium text-[var(--text-secondary)]">Hero style</span>
                                                            <Tabs variant="segment" size="md" fullWidth value={blk.bgMode ?? 'gradient'} onChange={val => updateBlock(blk.id, { bgMode: val as 'solid' | 'gradient' | 'image' })} items={[{ id: 'solid', label: 'Solid' }, { id: 'gradient', label: 'Gradient' }, { id: 'image', label: 'Image' }]} />
                                                        </div>
                                                    )}
                                                    {blk.kind === 'hero' && blk.bgMode === 'image' && (
                                                        <Input label="Background image URL" labelPosition="stacked" placeholder="https://..." value={blk.imageUrl ?? ''} disabled={!canEdit} onChange={e => updateBlock(blk.id, { imageUrl: e.target.value })} />
                                                    )}
                                                    {blk.kind === 'text' && (
                                                        <TextArea label="Body text" labelPosition="stacked" rows={2} value={blk.body ?? ''} disabled={!canEdit} onChange={e => updateBlock(blk.id, { body: e.target.value })} />
                                                    )}
                                                </div>
                                            )}

                                            {blk.enabled && blk.kind === 'shortcuts' && (
                                                <div className="flex flex-col gap-sm">
                                                    {rich.home.shortcuts.map(sc => (
                                                        <div key={sc.id} className="flex flex-col gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                                                            <div className="flex items-end gap-sm">
                                                                <div className="min-w-0 flex-1">
                                                                    <Input label="Chip label" labelPosition="stacked" value={sc.label} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, label: e.target.value } : x)); return c; })} />
                                                                </div>
                                                                <IconButton size="md" disabled={!canEdit} aria-label="Remove shortcut" onClick={() => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.filter(x => x.id !== sc.id); return c; })}><Trash2 style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" /></IconButton>
                                                            </div>
                                                            <div className="grid gap-md md:grid-cols-2">
                                                                <div className="flex flex-col gap-xs">
                                                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Action</span>
                                                                    <Dropdown trigger="button" size="md" select="single" aria-label="Shortcut action" disabled={!canEdit} value={sc.action} options={ACTION_OPTS} onChange={val => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, action: val as WindowShortcutAction } : x)); return c; })} />
                                                                </div>
                                                                <Input label={sc.action === 'url' ? 'Destination URL' : sc.action === 'chat' ? 'Prompt sent to chat' : 'Opens view'} labelPosition="stacked" value={sc.value} disabled={!canEdit || sc.action === 'faq' || sc.action === 'form'} placeholder={sc.action === 'url' ? 'https://...' : sc.action === 'chat' ? 'Tell me about pricing' : 'Automatic'} onChange={e => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, value: e.target.value } : x)); return c; })} />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}

                        {selected?.kind === 'faq' && <FaqTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                        {selected?.kind === 'form' && <FormTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                        {selected?.kind === 'about' && <AboutTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                        {selected?.kind === 'updates' && (
                            <Card variant="plain" padding="lg" className="gap-lg">
                                <div className="flex items-center justify-between gap-md">
                                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Updates & announcements</h3>
                                    <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => onPatch(c => { c.window.rich.updates.items = [{ id: `up-${Date.now()}`, date: 'New', title: 'Release note', body: '' }, ...c.window.rich.updates.items]; return c; })}>
                                        <Plus style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                        Add update
                                    </Button>
                                </div>
                                <div className="flex flex-col gap-sm">
                                    {rich.updates.items.map(up => (
                                        <div key={up.id} className="flex flex-col gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                                            <div className="grid gap-md md:grid-cols-2">
                                                <Input label="Title" labelPosition="stacked" value={up.title} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.updates.items = c.window.rich.updates.items.map(x => (x.id === up.id ? { ...x, title: e.target.value } : x)); return c; })} />
                                                <Input label="Date label" labelPosition="stacked" value={up.date} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.updates.items = c.window.rich.updates.items.map(x => (x.id === up.id ? { ...x, date: e.target.value } : x)); return c; })} />
                                            </div>
                                            <TextArea label="Summary" labelPosition="stacked" rows={2} value={up.body} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.updates.items = c.window.rich.updates.items.map(x => (x.id === up.id ? { ...x, body: e.target.value } : x)); return c; })} />
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}
                        {selected?.kind === 'chat' && (
                            <Card variant="plain" padding="lg">
                                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Chat page</h3>
                                <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                    Uses the shared SDK ChatWindow. Configure reactions, search, export, voice calling, and human handover under the Chat UI tab above.
                                </p>
                            </Card>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
