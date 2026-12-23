import { useEffect, useState } from 'react';
import {
    ArrowDown,
    ArrowUp,
    CalendarDays,
    ChevronDown,
    ChevronRight,
    Columns2,
    Eye,
    FileText,
    FormInput,
    Heading,
    HelpCircle,
    Home,
    Image as ImageIcon,
    Info,
    Layers,
    LayoutGrid,
    LayoutTemplate,
    Lock,
    MessageSquare,
    Minus,
    MousePointerClick,
    Newspaper,
    Plus,
    Redo2,
    Rocket,
    Search,
    Sparkles,
    Square,
    Star,
    Tag,
    Trash2,
    Type,
    Undo2,
    Video,
} from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig, WindowStartView } from '../types';
import { AboutTab, FaqTab, FormTab } from './FaqFormAboutTabs';
import { ElementInspector } from './elementor/ElementInspector';
import { NavigatorTree } from './elementor/NavigatorTree';
import {
    ELEMENT_CATALOG,
    ELEMENT_CATEGORIES,
    PAGE_TEMPLATES,
    createElementBlock,
} from './elementor/elementCatalog';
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

const ACTION_OPTS: Array<{ value: WindowShortcutAction; label: string }> = [
    { value: 'chat', label: 'Start chat prompt' },
    { value: 'faq', label: 'Open FAQ page' },
    { value: 'form', label: 'Open Lead form' },
    { value: 'url', label: 'Open link' },
];

const ELEMENT_ICONS: Record<WindowBlockKind, typeof Home> = {
    container: Square,
    columns: Columns2,
    grid: LayoutGrid,
    hero: LayoutTemplate,
    heading: Heading,
    text: Type,
    banner: Sparkles,
    badge: Tag,
    image: ImageIcon,
    video: Video,
    button: MousePointerClick,
    ask: Search,
    sdk_form: FormInput,
    calendar: CalendarDays,
    faqs: HelpCircle,
    rating: Star,
    shortcuts: LayoutGrid,
    highlights: Sparkles,
    contact: Info,
    divider: Minus,
    spacer: Square,
};

type StudioPanelMode = 'elements' | 'templates' | 'inspector' | 'layers';

export function PagesBuilderTab({
    config,
    canEdit,
    selectedBlockId = null,
    onSelectBlock,
    onPatch,
    onFocusPage,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string | null) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
    onFocusPage?: (pageId: string) => void;
}) {
    const rich = config.window.rich;
    const pages = rich.pages;
    const fixedPages = pages.filter(p => isFixedWidgetPage(p));
    const customPages = pages.filter(p => !isFixedWidgetPage(p));

    const [selectedId, setSelectedId] = useState<string>(fixedPages[0]?.id ?? 'home');
    const [openAccordionId, setOpenAccordionId] = useState<string | null>(null);
    const [panelMode, setPanelMode] = useState<StudioPanelMode>('elements');
    const [query, setQuery] = useState('');
    const [undoStack, setUndoStack] = useState<WindowBlock[][]>([]);
    const [redoStack, setRedoStack] = useState<WindowBlock[][]>([]);

    const selected = pages.find(p => p.id === selectedId) ?? pages[0];
    const isBlockPage = selected?.kind === 'home' || selected?.kind === 'custom';
    const atPageLimit = pages.length >= MAX_WIDGET_PAGES;
    const isChatOnly = rich.navMode === 'chat-only';
    const blocks = selected?.blocks ?? [];
    const activeBlockIdx = selectedBlockId ? blocks.findIndex(b => b.id === selectedBlockId) : -1;
    const activeBlock = activeBlockIdx >= 0 ? blocks[activeBlockIdx] : null;

    useEffect(() => {
        if (selectedBlockId && blocks.some(b => b.id === selectedBlockId)) {
            setPanelMode('inspector');
        }
    }, [selectedBlockId]);

    const selectPage = (id: string, isAccordion: boolean) => {
        setSelectedId(id);
        onSelectBlock?.(null);
        setUndoStack([]);
        setRedoStack([]);
        if (isAccordion) setOpenAccordionId(prev => (prev === id ? null : id));
        else setOpenAccordionId(null);
        onFocusPage?.(id);
    };

    const updatePage = (id: string, patch: Partial<WindowPageItem>) =>
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => {
                if (p.id !== id) return p;
                if (isFixedWidgetPage(p)) return { ...p, blocks: patch.blocks ?? p.blocks };
                return { ...p, ...patch };
            });
            return c;
        });

    const commitBlocks = (nextBlocks: WindowBlock[]) => {
        if (!selected) return;
        setUndoStack(s => [...s.slice(-24), blocks]);
        setRedoStack([]);
        updatePage(selected.id, { blocks: nextBlocks });
    };

    const handleUndo = () => {
        if (!selected || undoStack.length === 0) return;
        const prev = undoStack[undoStack.length - 1];
        setUndoStack(s => s.slice(0, -1));
        setRedoStack(s => [...s, blocks]);
        updatePage(selected.id, { blocks: prev });
    };

    const handleRedo = () => {
        if (!selected || redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setRedoStack(s => s.slice(0, -1));
        setUndoStack(s => [...s, blocks]);
        updatePage(selected.id, { blocks: next });
    };

    const movePage = (pageId: string, delta: -1 | 1) => {
        const idx = pages.findIndex(p => p.id === pageId);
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
            blocks: [createElementBlock('heading'), createElementBlock('text')],
        };
        onPatch(c => {
            c.window.rich.pages = [...c.window.rich.pages, nextPage];
            return c;
        });
        setSelectedId(id);
        setOpenAccordionId(id);
        setPanelMode('elements');
        onSelectBlock?.(null);
        onFocusPage?.(id);
    };

    const deletePage = (id: string) => {
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.filter(p => p.id !== id);
            return c;
        });
        if (selectedId === id) setSelectedId('home');
        if (openAccordionId === id) setOpenAccordionId(null);
    };

    const addElement = (kind: WindowBlockKind) => {
        if (!isBlockPage || !selected) return;
        const created = createElementBlock(kind);
        const next = [...blocks];
        if (activeBlockIdx >= 0) next.splice(activeBlockIdx + 1, 0, created);
        else next.push(created);
        commitBlocks(next);
        onSelectBlock?.(created.id);
        setPanelMode('inspector');
        onFocusPage?.(selected.id);
    };

    const reorderBlocks = (fromIdx: number, toIdx: number) => {
        if (toIdx < 0 || toIdx >= blocks.length || fromIdx === toIdx) return;
        const list = [...blocks];
        const [moved] = list.splice(fromIdx, 1);
        list.splice(toIdx, 0, moved);
        commitBlocks(list);
    };

    const duplicateBlock = (id: string) => {
        const idx = blocks.findIndex(b => b.id === id);
        if (idx < 0) return;
        const copy: WindowBlock = { ...structuredClone(blocks[idx]), id: `blk-${Date.now()}-c` };
        const list = [...blocks];
        list.splice(idx + 1, 0, copy);
        commitBlocks(list);
        onSelectBlock?.(copy.id);
    };

    const deleteBlock = (id: string) => {
        commitBlocks(blocks.filter(b => b.id !== id));
        if (selectedBlockId === id) {
            onSelectBlock?.(null);
            setPanelMode('elements');
        }
    };

    const q = query.trim().toLowerCase();
    const visibleCatalog = q
        ? ELEMENT_CATALOG.filter(item => item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q))
        : ELEMENT_CATALOG;

    return (
        <div className="flex flex-col gap-lg">
            {/* SECTION 1: Fixed Default Pages (Home & Chat) */}
            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Home &amp; Chat (default)</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">Fixed core pages — always enabled. Click either to preview or customize.</p>
                    </div>
                    <div className="flex items-center gap-xs">
                        <Tabs
                            variant="segment"
                            size="sm"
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
                        {!isChatOnly && (
                            <Dropdown
                                trigger="button"
                                size="sm"
                                select="single"
                                aria-label="Start page"
                                disabled={!canEdit}
                                value={config.window.startView}
                                options={fixedPages.map(p => ({ value: p.kind === 'chat' ? 'chat' : 'home', label: `Start: ${p.label}` }))}
                                onChange={val => onPatch(c => { c.window.startView = val as WindowStartView; return c; })}
                            />
                        )}
                    </div>
                </div>

                <div className="grid gap-sm md:grid-cols-2">
                    {fixedPages.map(p => {
                        const Icon = PAGE_ICON_MAP[p.icon] ?? Home;
                        const active = selected?.id === p.id;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => selectPage(p.id, false)}
                                className={`flex cursor-pointer items-center gap-sm rounded-md border bg-[var(--bg-primary)] px-md py-sm text-left transition-colors ${
                                    active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)] hover:border-[var(--accent-color)]'
                                }`}
                            >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--accent-color)]" style={{ background: 'color-mix(in srgb, var(--accent-color) 14%, var(--bg-secondary))' }}>
                                    <Icon size={16} aria-hidden="true" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold text-[var(--text-primary)]">{p.label}</div>
                                    <div className="truncate text-2xs text-[var(--text-muted)]">{p.kind === 'home' ? 'Cover, sections & shortcuts' : 'Live AI & human chat'}</div>
                                </div>
                                <Badge tone="accent" size="sm"><Lock size={10} aria-hidden="true" /> Fixed</Badge>
                            </button>
                        );
                    })}
                </div>
            </Card>

            {/* SECTION 2: Unified Add & Design Hub */}
            {!isChatOnly && (
                <Card variant="plain" padding="lg" className="gap-md">
                    <div className="flex flex-wrap items-center justify-between gap-md">
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Add &amp; Design</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Editing <strong className="text-[var(--text-primary)]">{selected?.label ?? 'Home'}</strong> · {pages.length} / {MAX_WIDGET_PAGES} pages used.
                            </p>
                        </div>
                        <div className="flex items-center gap-xs">
                            <Button variant="outline" size="sm" disabled={!canEdit || atPageLimit} onClick={addCustomPage}>
                                <Plus size={13} aria-hidden="true" />
                                {atPageLimit ? `Max ${MAX_WIDGET_PAGES} pages` : 'New page'}
                            </Button>
                            <IconButton size="xs" disabled={!canEdit || undoStack.length === 0} aria-label="Undo block change" onClick={handleUndo}><Undo2 size={13} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit || redoStack.length === 0} aria-label="Redo block change" onClick={handleRedo}><Redo2 size={13} aria-hidden="true" /></IconButton>
                        </div>
                    </div>

                    {isBlockPage ? (
                        <>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={panelMode}
                                onChange={v => setPanelMode(v as StudioPanelMode)}
                                items={[
                                    { id: 'elements', label: `+ Elements (${ELEMENT_CATALOG.length})` },
                                    { id: 'templates', label: `Templates (${PAGE_TEMPLATES.length})` },
                                    { id: 'inspector', label: activeBlock ? `Edit: ${activeBlock.kind}` : 'Inspector' },
                                    { id: 'layers', label: `Layers (${blocks.length})` },
                                ]}
                            />

                            {panelMode === 'elements' && (
                                <div className="flex flex-col gap-md">
                                    <Input placeholder="Search elements (video, calendar, form, button, heading...)" value={query} onChange={e => setQuery(e.target.value)} />
                                    {ELEMENT_CATEGORIES.map(cat => {
                                        const items = visibleCatalog.filter(e => e.category === cat.id);
                                        if (items.length === 0) return null;
                                        return (
                                            <div key={cat.id} className="flex flex-col gap-xs">
                                                <span className="text-2xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{cat.label}</span>
                                                <div className="grid grid-cols-2 gap-sm md:grid-cols-3">
                                                    {items.map(item => {
                                                        const Icon = ELEMENT_ICONS[item.kind] ?? Layers;
                                                        return (
                                                            <button
                                                                key={item.kind}
                                                                type="button"
                                                                disabled={!canEdit}
                                                                onClick={() => addElement(item.kind)}
                                                                className="flex cursor-pointer flex-col items-start gap-0.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-sm text-left transition-colors hover:border-[var(--accent-color)]"
                                                            >
                                                                <span className="mb-1 flex h-7 w-7 items-center justify-center rounded-sm text-[var(--accent-color)]" style={{ background: 'color-mix(in srgb, var(--accent-color) 14%, var(--bg-secondary))' }}>
                                                                    <Icon size={15} aria-hidden="true" />
                                                                </span>
                                                                <strong className="text-xs font-semibold text-[var(--text-primary)]">{item.label}</strong>
                                                                <span className="text-2xs text-[var(--text-muted)]">{item.desc}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {panelMode === 'templates' && (
                                <div className="grid gap-sm md:grid-cols-2">
                                    {PAGE_TEMPLATES.map(tpl => (
                                        <button
                                            key={tpl.id}
                                            type="button"
                                            disabled={!canEdit}
                                            onClick={() => {
                                                const next = tpl.build();
                                                commitBlocks(next);
                                                onSelectBlock?.(next[0]?.id ?? null);
                                                setPanelMode(next.length > 0 ? 'layers' : 'elements');
                                                if (selected) onFocusPage?.(selected.id);
                                            }}
                                            className="flex cursor-pointer flex-col gap-0.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-left hover:border-[var(--accent-color)]"
                                        >
                                            <div className="flex items-center justify-between gap-sm">
                                                <strong className="text-sm font-semibold text-[var(--text-primary)]">{tpl.label}</strong>
                                                <ChevronRight size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                                            </div>
                                            <span className="text-xs text-[var(--text-muted)]">{tpl.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {panelMode === 'inspector' && (
                                activeBlock ? (
                                    <ElementInspector
                                        block={activeBlock}
                                        index={activeBlockIdx}
                                        total={blocks.length}
                                        pages={pages}
                                        canEdit={canEdit}
                                        onBack={() => setPanelMode('elements')}
                                        onUpdate={patch => commitBlocks(blocks.map(b => (b.id === activeBlock.id ? { ...b, ...patch } : b)))}
                                        onMove={delta => reorderBlocks(activeBlockIdx, activeBlockIdx + delta)}
                                        onDuplicate={() => duplicateBlock(activeBlock.id)}
                                        onDelete={() => deleteBlock(activeBlock.id)}
                                    />
                                ) : (
                                    <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xl text-center text-xs text-[var(--text-muted)]">
                                        <strong className="text-sm text-[var(--text-primary)]">Click any element on the preview</strong>
                                        <span>Or open Layers to pick an element and customize Content, Style &amp; Advanced.</span>
                                        <div className="mt-sm flex items-center gap-xs">
                                            <Button variant="outline" size="sm" onClick={() => setPanelMode('elements')}><Plus size={13} aria-hidden="true" /> Add element</Button>
                                            <Button variant="ghost" size="sm" onClick={() => setPanelMode('layers')}><Eye size={13} aria-hidden="true" /> Layers</Button>
                                        </div>
                                    </div>
                                )
                            )}

                            {panelMode === 'layers' && (
                                <NavigatorTree
                                    blocks={blocks}
                                    selectedId={selectedBlockId}
                                    canEdit={canEdit}
                                    onSelect={id => { onSelectBlock?.(id); setPanelMode('inspector'); }}
                                    onMoveDelta={(id, delta) => {
                                        const idx = blocks.findIndex(b => b.id === id);
                                        if (idx >= 0) reorderBlocks(idx, idx + delta);
                                    }}
                                    onToggle={id => commitBlocks(blocks.map(b => (b.id === id ? { ...b, enabled: !b.enabled } : b)))}
                                    onDuplicate={duplicateBlock}
                                    onDelete={deleteBlock}
                                />
                            )}
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-lg text-center text-xs text-[var(--text-muted)]">
                            <strong className="text-sm text-[var(--text-primary)]">{selected?.label} uses its own dedicated settings</strong>
                            <span>Select Home above, open a custom page below, or click + New page to design with Elements &amp; Templates.</span>
                        </div>
                    )}
                </Card>
            )}

            {/* SECTION 3: Expandable Page Sections (ONE open at a time) */}
            {!isChatOnly && (
                <div className="flex flex-col gap-xs">
                    <span className="px-xs text-2xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Other pages ({customPages.length}) — one opens at a time
                    </span>

                    {customPages.map(p => {
                        const Icon = PAGE_ICON_MAP[p.icon] ?? Layers;
                        const isOpen = openAccordionId === p.id;
                        const pIdx = pages.findIndex(x => x.id === p.id);
                        return (
                            <div
                                key={p.id}
                                className={`overflow-hidden rounded-lg border bg-[var(--bg-secondary)] transition-colors ${
                                    isOpen ? 'border-[var(--accent-color)]' : 'border-[var(--border-color)]'
                                }`}
                            >
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    onClick={() => selectPage(p.id, true)}
                                    className="flex w-full cursor-pointer items-center gap-sm border-0 bg-transparent px-md py-sm text-left text-[var(--text-primary)]"
                                >
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--accent-color)]" style={{ background: 'color-mix(in srgb, var(--accent-color) 14%, var(--bg-primary))' }}>
                                        <Icon size={15} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-sm font-semibold text-[var(--text-primary)]">{p.label}</div>
                                        <div className="truncate text-2xs text-[var(--text-muted)]">
                                            {p.kind === 'custom' ? `Custom page · ${(p.blocks ?? []).length} elements` : `${p.kind.toUpperCase()} page settings`}
                                        </div>
                                    </div>
                                    <Badge tone={p.enabled ? 'accent' : 'neutral'} size="sm">{p.enabled ? 'Shown' : 'Hidden'}</Badge>
                                    {isOpen ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                                </button>

                                {isOpen && (
                                    <div className="flex flex-col gap-md border-t border-[var(--border-color)] p-md">
                                        <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                                            <span className="text-xs font-medium text-[var(--text-primary)]">Show “{p.label}” inside widget navigation</span>
                                            <ToggleSwitch size="sm" active={p.enabled} disabled={!canEdit} aria-label={`Toggle ${p.label}`} onToggle={() => updatePage(p.id, { enabled: !p.enabled })} />
                                        </div>

                                        <div className="grid items-end gap-md md:grid-cols-[1fr_1fr_auto]">
                                            <Input label="Page name" labelPosition="stacked" value={p.label} disabled={!canEdit} onChange={e => updatePage(p.id, { label: e.target.value })} />
                                            <div className="flex flex-col gap-xs">
                                                <span className="text-xs font-medium text-[var(--text-secondary)]">Icon</span>
                                                <Dropdown trigger="button" size="md" select="single" aria-label="Page icon" disabled={!canEdit} value={p.icon} options={ICON_OPTIONS} onChange={val => updatePage(p.id, { icon: val as WindowPageIcon })} />
                                            </div>
                                            <div className="flex items-center gap-0.5">
                                                <IconButton size="xs" disabled={!canEdit || pIdx <= 2} aria-label="Move page earlier" onClick={() => movePage(p.id, -1)}><ArrowUp size={13} aria-hidden="true" /></IconButton>
                                                <IconButton size="xs" disabled={!canEdit || pIdx >= pages.length - 1} aria-label="Move page later" onClick={() => movePage(p.id, 1)}><ArrowDown size={13} aria-hidden="true" /></IconButton>
                                                {p.kind === 'custom' && (
                                                    <IconButton size="xs" disabled={!canEdit} aria-label={`Delete ${p.label}`} onClick={() => deletePage(p.id)}><Trash2 size={13} aria-hidden="true" /></IconButton>
                                                )}
                                            </div>
                                        </div>

                                        {p.kind === 'faq' && <FaqTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                                        {p.kind === 'form' && <FormTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                                        {p.kind === 'about' && <AboutTab config={config} canEdit={canEdit} onPatch={onPatch} />}
                                        {p.kind === 'updates' && (
                                            <Input label="Updates page title" labelPosition="stacked" value={rich.updates.title} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.updates.title = e.target.value; return c; })} />
                                        )}
                                        {p.kind === 'custom' && (
                                            <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-center text-xs text-[var(--text-muted)]">
                                                <strong className="text-sm text-[var(--text-primary)]">{(p.blocks ?? []).length} elements on {p.label}</strong>
                                                <span>Use the “Add &amp; Design” section above (or click any element on the preview) to edit.</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Home shortcut chips */}
            {!isChatOnly && selected?.kind === 'home' && (
                <Card variant="plain" padding="lg" className="gap-md">
                    <div className="flex items-center justify-between gap-md">
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Ask bar shortcut chips</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">Quick suggestion pills shown below the Home search bar.</p>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => onPatch(c => {
                                c.window.rich.home.shortcuts = [
                                    ...c.window.rich.home.shortcuts,
                                    { id: `sc-${Date.now()}`, label: 'New link', subtitle: '', action: 'chat', value: 'Tell me more' },
                                ];
                                return c;
                            })}
                        >
                            <Plus size={13} aria-hidden="true" /> Add chip
                        </Button>
                    </div>
                    <div className="flex flex-col gap-sm">
                        {rich.home.shortcuts.map(sc => (
                            <div key={sc.id} className="flex flex-col gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                                <div className="grid gap-md md:grid-cols-2">
                                    <Input label="Label" labelPosition="stacked" value={sc.label} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, label: e.target.value } : x)); return c; })} />
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Action</span>
                                        <Dropdown trigger="button" size="md" select="single" aria-label={`Action for ${sc.label}`} disabled={!canEdit} value={sc.action} options={ACTION_OPTS} onChange={val => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, action: val as WindowShortcutAction } : x)); return c; })} />
                                    </div>
                                </div>
                                <div className="flex items-end gap-sm">
                                    <div className="min-w-0 flex-1">
                                        {(sc.action === 'chat' || sc.action === 'url') ? (
                                            <Input label={sc.action === 'url' ? 'Link URL' : 'Prompt to send'} labelPosition="stacked" value={sc.value} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x => (x.id === sc.id ? { ...x, value: e.target.value } : x)); return c; })} />
                                        ) : (
                                            <span className="text-xs text-[var(--text-muted)]">{sc.action === 'faq' ? 'Opens the FAQ page.' : 'Opens the Lead form page.'}</span>
                                        )}
                                    </div>
                                    <IconButton size="xs" disabled={!canEdit} aria-label={`Delete ${sc.label}`} onClick={() => onPatch(c => { c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.filter(x => x.id !== sc.id); return c; })}><Trash2 size={13} aria-hidden="true" /></IconButton>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
        </div>
    );
}
