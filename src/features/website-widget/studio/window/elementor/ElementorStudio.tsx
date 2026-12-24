import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
    CalendarDays,
    ChevronRight,
    Columns2,
    Eye,
    EyeOff,
    FileText,
    FormInput,
    GripHorizontal,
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
    X,
} from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ChatWindow } from '@cluaiz/ui/chat';
import { Badge } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig } from '../../types';
import {
    MAX_WIDGET_PAGES,
    buildWindowDesignVars,
    isFixedWidgetPage,
    type WindowBlock,
    type WindowBlockKind,
    type WindowPageIcon,
    type WindowPageItem,
} from '../windowTypes';
import {
    countBlocks,
    deleteBlockFromTree,
    duplicateBlockInTree,
    findBlock,
    findBlockLocation,
    insertBlockAt,
    moveBlockByDelta,
    moveBlockInTree,
    updateBlockInTree,
} from './blockTree';
import { ELEMENT_CATALOG, ELEMENT_CATEGORIES, PAGE_TEMPLATES, createElementBlock } from './elementCatalog';
import { ElementInspector } from './ElementInspector';
import { DRAG_ADD_PREFIX, ElementorCanvasNodeList, type CanvasDropHandlers } from './ElementorCanvasNode';
import { FixedCoverHeader } from './FixedCoverHeader';
import { NavigatorTree } from './NavigatorTree';
import { buildStarterPages } from './starterPages';

const PAGE_ICONS: Record<WindowPageIcon, typeof Home> = {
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

const ELEMENT_ICONS: Record<WindowBlockKind, typeof Home> = {
    container: Square,
    columns: Columns2,
    grid: LayoutGrid,
    divider: Minus,
    spacer: GripHorizontal,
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
    shortcuts: LayoutGrid,
    highlights: Sparkles,
    faqs: HelpCircle,
    rating: Star,
    contact: Info,
};

const ICON_OPTIONS: Array<{ value: WindowPageIcon; label: string }> = [
    { value: 'layers', label: 'Layers' },
    { value: 'info', label: 'Info' },
    { value: 'form', label: 'Form' },
    { value: 'help', label: 'Help' },
    { value: 'sparkles', label: 'Sparkles' },
    { value: 'star', label: 'Star' },
    { value: 'news', label: 'News' },
    { value: 'rocket', label: 'Rocket' },
];

type SidebarTab = 'elements' | 'inspector' | 'layers';

const MIN_SIDEBAR_PX = 240;
const MAX_SIDEBAR_PX = 440;

export function ElementorStudio({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const rich = config.window.rich;
    const pages = rich.pages;
    const [activePageId, setActivePageId] = useState<string>(pages[0]?.id ?? 'home');
    const [sidebarTab, setSidebarTab] = useState<SidebarTab>('elements');
    const [sidebarW, setSidebarW] = useState(292);
    const [resizing, setResizing] = useState(false);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [undoStack, setUndoStack] = useState<WindowBlock[][]>([]);
    const [redoStack, setRedoStack] = useState<WindowBlock[][]>([]);
    const [showTemplates, setShowTemplates] = useState(false);

    useEffect(() => {
        if (!resizing) return;
        const onMove = (e: PointerEvent) => {
            setSidebarW(prev => Math.max(MIN_SIDEBAR_PX, Math.min(MAX_SIDEBAR_PX, prev + e.movementX)));
        };
        const onUp = () => setResizing(false);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [resizing]);

    const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        setResizing(true);
    };

    const activePage = pages.find(p => p.id === activePageId) ?? pages[0];
    const isFixed = activePage ? isFixedWidgetPage(activePage) : false;
    const isChatPage = activePage?.kind === 'chat';
    const blocks = activePage?.blocks ?? [];
    const selectedBlock = selectedBlockId ? findBlock(blocks, selectedBlockId) : null;
    const selectedLoc = selectedBlockId ? findBlockLocation(blocks, selectedBlockId) : null;
    const atLimit = pages.length >= MAX_WIDGET_PAGES;
    const totalCount = countBlocks(blocks);

    const widgetWidthPx = Math.max(320, Math.min(520, config.window.widthPx || 380));
    const widgetHeightPx = Math.max(460, Math.min(720, config.window.heightPx || 540));
    const showInnerNav = rich.navMode !== 'chat-only' && pages.length > 1;
    const showCover = Boolean(activePage && !isChatPage && activePage.showCover !== false);
    const canvasBlocks = showCover ? blocks.filter(b => b.kind !== 'hero') : blocks;
    const designVars = buildWindowDesignVars(rich, rich.themeMode, rich.brandColor) as CSSProperties;

    const switchPage = (id: string, isChat: boolean) => {
        setActivePageId(id);
        setSelectedBlockId(null);
        setUndoStack([]);
        setRedoStack([]);
        if (isChat) setSidebarTab('elements');
    };

    const commitBlocks = (next: WindowBlock[]) => {
        if (!activePage) return;
        setUndoStack(s => [...s.slice(-24), blocks]);
        setRedoStack([]);
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === activePage.id ? { ...p, blocks: next } : p));
            return c;
        });
    };

    const handleUndo = () => {
        if (!activePage || undoStack.length === 0) return;
        const prev = undoStack[undoStack.length - 1];
        setUndoStack(s => s.slice(0, -1));
        setRedoStack(s => [...s, blocks]);
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === activePage.id ? { ...p, blocks: prev } : p));
            return c;
        });
    };

    const handleRedo = () => {
        if (!activePage || redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setRedoStack(s => s.slice(0, -1));
        setUndoStack(s => [...s, blocks]);
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === activePage.id ? { ...p, blocks: next } : p));
            return c;
        });
    };

    const togglePageCover = () => {
        if (!activePage || isChatPage || !canEdit) return;
        const nextVal = activePage.showCover === false ? true : false;
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === activePage.id ? { ...p, showCover: nextVal } : p));
            return c;
        });
    };

    const selectBlock = (id: string | null) => {
        setSelectedBlockId(id);
        if (id) setSidebarTab('inspector');
    };

    const runAction = (blk: WindowBlock) => {
        const act = blk.action;
        if (!act) return;
        if (act.type === 'page' && act.value) {
            const target = pages.find(p => p.id === act.value || p.kind === act.value);
            if (target) switchPage(target.id, target.kind === 'chat');
        } else if (act.type === 'chat') {
            const chat = pages.find(p => p.kind === 'chat');
            if (chat) switchPage(chat.id, true);
        } else if (act.type === 'url' && act.value) {
            window.open(act.value, '_blank', 'noopener,noreferrer');
        }
    };

    const dropHandlers: CanvasDropHandlers = {
        onDropNew: (kind, parentId, index) => {
            if (!canEdit || isChatPage) return;
            const created = createElementBlock(kind);
            commitBlocks(insertBlockAt(blocks, parentId, index, created));
            selectBlock(created.id);
        },
        onDropMove: (blockId, parentId, index) => {
            if (!canEdit || isChatPage) return;
            commitBlocks(moveBlockInTree(blocks, blockId, parentId, index));
            setSelectedBlockId(blockId);
        },
    };

    const addBlankPage = () => {
        if (!canEdit || atLimit) return;
        const id = `page-${Date.now().toString(36)}`;
        const next: WindowPageItem = {
            id,
            kind: 'custom',
            label: `Page ${pages.length + 1}`,
            icon: 'layers',
            enabled: true,
            showCover: true,
            blocks: [],
        };
        onPatch(c => {
            c.window.rich.pages = [...c.window.rich.pages, next];
            return c;
        });
        switchPage(id, false);
    };

    const loadStarterKit = () => {
        if (!canEdit) return;
        const starter = buildStarterPages();
        onPatch(c => {
            c.window.rich.pages = starter;
            return c;
        });
        switchPage('home', false);
    };

    const deletePage = (id: string) => {
        const target = pages.find(p => p.id === id);
        if (!target || isFixedWidgetPage(target)) return;
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.filter(p => p.id !== id);
            return c;
        });
        if (activePageId === id) switchPage('home', false);
    };

    const updateActivePageMeta = (patch: Partial<WindowPageItem>) => {
        if (!activePage || isFixedWidgetPage(activePage)) return;
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === activePage.id ? { ...p, ...patch } : p));
            return c;
        });
    };

    const q = search.trim().toLowerCase();
    const visibleCatalog = q
        ? ELEMENT_CATALOG.filter(e => e.label.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q))
        : ELEMENT_CATALOG;

    return (
        <div className={`flex min-h-0 flex-1 overflow-hidden bg-[var(--bg-primary)] ${resizing ? 'select-none cursor-col-resize' : ''}`}>
            {/* THEME-MATCHED RESIZABLE LEFT SIDEBAR */}
            <aside
                style={{
                    width: `${sidebarW}px`,
                    background: 'color-mix(in srgb, var(--bg-secondary) 88%, var(--bg-tertiary))',
                }}
                className="relative flex shrink-0 flex-col border-r border-[var(--border-color)]"
            >
                <div className="shrink-0 border-b border-[var(--border-color)] px-sm py-sm">
                    <Tabs
                        variant="segment"
                        size="sm"
                        fullWidth
                        value={sidebarTab}
                        onChange={v => setSidebarTab(v as SidebarTab)}
                        items={[
                            { id: 'elements', label: 'Elements' },
                            { id: 'inspector', label: selectedBlock ? 'Edit' : 'Style' },
                            { id: 'layers', label: `Layers (${totalCount})` },
                        ]}
                    />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-sm py-md">
                    {sidebarTab === 'elements' && (
                        <div className="flex flex-col gap-md">
                            <Input
                                sizeVariant="sm"
                                placeholder="Search elements…"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />

                            {ELEMENT_CATEGORIES.map(cat => {
                                const items = visibleCatalog.filter(e => e.category === cat.id);
                                if (items.length === 0) return null;
                                return (
                                    <div key={cat.id} className="flex flex-col gap-xs">
                                        <span className="px-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                            {cat.label}
                                        </span>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            {items.map(item => {
                                                const Icon = ELEMENT_ICONS[item.kind] ?? Square;
                                                return (
                                                    <button
                                                        key={item.kind}
                                                        type="button"
                                                        draggable={canEdit && !isChatPage}
                                                        disabled={!canEdit || isChatPage}
                                                        onDragStart={e => {
                                                            e.dataTransfer.setData('text/plain', `${DRAG_ADD_PREFIX}${item.kind}`);
                                                            e.dataTransfer.effectAllowed = 'copy';
                                                        }}
                                                        onClick={() => dropHandlers.onDropNew(item.kind, null, null)}
                                                        className="group/t flex cursor-grab flex-col items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]/70 px-xs py-2.5 text-center transition-all hover:-translate-y-[1px] hover:border-[var(--accent-color)] hover:bg-[var(--bg-primary)] active:cursor-grabbing disabled:opacity-45"
                                                        title={item.desc}
                                                    >
                                                        <span
                                                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--accent-color)] transition-colors"
                                                            style={{ background: 'color-mix(in srgb, var(--accent-color) 14%, var(--bg-secondary))' }}
                                                        >
                                                            <Icon size={14} aria-hidden="true" />
                                                        </span>
                                                        <span className="text-[11px] font-medium text-[var(--text-primary)]">{item.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            <div className="border-t border-[var(--border-color)] pt-sm">
                                <button
                                    type="button"
                                    onClick={() => setShowTemplates(v => !v)}
                                    className="flex w-full cursor-pointer items-center justify-between px-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                    <span>Page templates</span>
                                    <ChevronRight size={13} className={`transition-transform ${showTemplates ? 'rotate-90' : ''}`} aria-hidden="true" />
                                </button>
                                {showTemplates && (
                                    <div className="mt-xs flex flex-col gap-1.5">
                                        {PAGE_TEMPLATES.map(tpl => (
                                            <button
                                                key={tpl.id}
                                                type="button"
                                                disabled={!canEdit || isChatPage}
                                                onClick={() => {
                                                    const next = tpl.build();
                                                    commitBlocks(next);
                                                    setSelectedBlockId(null);
                                                }}
                                                className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]/75 p-sm text-left transition-colors hover:border-[var(--accent-color)] hover:bg-[var(--bg-primary)]"
                                            >
                                                <strong className="text-xs font-semibold text-[var(--text-primary)]">{tpl.label}</strong>
                                                <span className="text-[10px] text-[var(--text-muted)]">{tpl.desc}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {sidebarTab === 'inspector' && (
                        selectedBlock && selectedLoc ? (
                            <ElementInspector
                                block={selectedBlock}
                                index={selectedLoc.index}
                                total={selectedLoc.siblings.length}
                                pages={pages}
                                canEdit={canEdit}
                                onBack={() => setSidebarTab('elements')}
                                onUpdate={patch => commitBlocks(updateBlockInTree(blocks, selectedBlock.id, patch))}
                                onMove={delta => commitBlocks(moveBlockByDelta(blocks, selectedBlock.id, delta))}
                                onDuplicate={() => {
                                    const res = duplicateBlockInTree(blocks, selectedBlock.id);
                                    commitBlocks(res.next);
                                    if (res.newId) setSelectedBlockId(res.newId);
                                }}
                                onDelete={() => {
                                    commitBlocks(deleteBlockFromTree(blocks, selectedBlock.id));
                                    setSelectedBlockId(null);
                                    setSidebarTab('elements');
                                }}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-xs rounded-lg border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)]/50 px-md py-xl text-center text-xs text-[var(--text-muted)]">
                                <strong className="text-sm text-[var(--text-primary)]">No element selected</strong>
                                <span>Click any element inside the popup preview to edit Content, Style &amp; Advanced.</span>
                            </div>
                        )
                    )}

                    {sidebarTab === 'layers' && (
                        <NavigatorTree
                            blocks={blocks}
                            selectedId={selectedBlockId}
                            canEdit={canEdit}
                            onSelect={selectBlock}
                            onMoveDelta={(id, delta) => commitBlocks(moveBlockByDelta(blocks, id, delta))}
                            onToggle={id => {
                                const node = findBlock(blocks, id);
                                if (node) commitBlocks(updateBlockInTree(blocks, id, { enabled: !node.enabled }));
                            }}
                            onDuplicate={id => {
                                const res = duplicateBlockInTree(blocks, id);
                                commitBlocks(res.next);
                                if (res.newId) setSelectedBlockId(res.newId);
                            }}
                            onDelete={id => {
                                commitBlocks(deleteBlockFromTree(blocks, id));
                                if (selectedBlockId === id) setSelectedBlockId(null);
                            }}
                        />
                    )}
                </div>

                {/* Smooth Resize Handle on Sidebar Right Edge */}
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize elements sidebar"
                    onPointerDown={startResize}
                    title="Drag to resize sidebar"
                    className={`absolute -right-1 top-0 z-30 h-full w-2 cursor-col-resize transition-colors ${
                        resizing ? 'bg-[var(--accent-color)]/60' : 'hover:bg-[var(--accent-color)]/35'
                    }`}
                />
            </aside>

            {/* RIGHT POPUP PREVIEW STAGE + BOTTOM PAGES STRIP */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {/* Compact toolbar */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-sm border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-xs">
                    <div className="flex min-w-0 items-center gap-sm">
                        {isFixed ? (
                            <div className="flex items-center gap-xs">
                                <strong className="text-sm font-semibold text-[var(--text-primary)]">{activePage?.label}</strong>
                                <Badge tone="accent" size="sm"><Lock size={10} aria-hidden="true" /> Fixed</Badge>
                            </div>
                        ) : (
                            <div className="flex items-center gap-xs">
                                <Input
                                    sizeVariant="sm"
                                    value={activePage?.label ?? ''}
                                    disabled={!canEdit}
                                    aria-label="Page name"
                                    onChange={e => updateActivePageMeta({ label: e.target.value })}
                                    className="w-36"
                                />
                                <Dropdown
                                    trigger="button"
                                    size="sm"
                                    select="single"
                                    aria-label="Page icon"
                                    disabled={!canEdit}
                                    value={activePage?.icon ?? 'layers'}
                                    options={ICON_OPTIONS}
                                    onChange={v => updateActivePageMeta({ icon: v as WindowPageIcon })}
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-xs">
                        <Button variant="ghost" size="sm" disabled={!canEdit} onClick={loadStarterKit} title="Load built-in Home, Chat, About & Contact starter">
                            <Sparkles size={12} aria-hidden="true" /> Load starter
                        </Button>
                        {!isChatPage && activePage && (
                            <Button variant={showCover ? 'outline' : 'ghost'} size="sm" disabled={!canEdit} onClick={togglePageCover}>
                                {showCover ? <Eye size={12} aria-hidden="true" /> : <EyeOff size={12} aria-hidden="true" />}
                                <span>{showCover ? 'Cover on' : 'Cover off'}</span>
                            </Button>
                        )}
                        <Badge tone="neutral" size="sm">{widgetWidthPx} × {widgetHeightPx}</Badge>
                        <div className="mx-0.5 h-4 w-px bg-[var(--border-color)]" />
                        <IconButton size="xs" disabled={undoStack.length === 0 || isChatPage} aria-label="Undo" onClick={handleUndo}><Undo2 size={13} aria-hidden="true" /></IconButton>
                        <IconButton size="xs" disabled={redoStack.length === 0 || isChatPage} aria-label="Redo" onClick={handleRedo}><Redo2 size={13} aria-hidden="true" /></IconButton>
                        {!isChatPage && totalCount > 0 && (
                            <Button variant="ghost" size="sm" disabled={!canEdit} onClick={() => { commitBlocks([]); setSelectedBlockId(null); }}>
                                <Trash2 size={12} aria-hidden="true" /> Clear
                            </Button>
                        )}
                    </div>
                </div>

                {/* Live Floating Popup Preview Stage */}
                <div
                    className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto p-lg"
                    style={{
                        background:
                            'radial-gradient(ellipse at 50% 35%, color-mix(in srgb, var(--accent-color) 10%, transparent), transparent 62%), radial-gradient(circle, color-mix(in srgb, var(--border-color) 85%, transparent) 1px, transparent 1px) 0 0 / 20px 20px, var(--bg-primary)',
                    }}
                    onClick={() => setSelectedBlockId(null)}
                >
                    <div className="flex flex-col items-end gap-3">
                        {/* Real Floating Chat Widget Popup */}
                        <div
                            style={{
                                ...designVars,
                                width: `${widgetWidthPx}px`,
                                height: `${widgetHeightPx}px`,
                                maxHeight: 'calc(100vh - 210px)',
                                borderRadius: 'var(--cw-win-r, 18px)',
                                boxShadow: '0 24px 64px rgba(0,0,0,0.45), 0 0 0 1px color-mix(in srgb, var(--border-color) 90%, white 8%)',
                            }}
                            className="flex flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]"
                        >
                            {isChatPage ? (
                                <div className="flex min-h-0 flex-1 flex-col">
                                    <div className="flex shrink-0 items-center justify-between bg-[var(--accent-color)] px-md py-sm text-[var(--accent-contrast)]">
                                        <div className="flex items-center gap-sm">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                                                <img src={rich.about.logoUrl || '/logo/logo.svg'} alt="" className="h-5 w-5 object-contain" />
                                            </span>
                                            <div>
                                                <div className="text-sm font-bold leading-tight">{config.identity.name || 'Cluaiz Assistant'}</div>
                                                <div className="text-[10px] opacity-85">{config.identity.subtitle || 'Typically replies in seconds'}</div>
                                            </div>
                                        </div>
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                                            <Minus size={12} aria-hidden="true" />
                                        </span>
                                    </div>
                                    <ChatWindow
                                        className="min-h-0 flex-1"
                                        background="var(--bg-primary)"
                                        showHeader={false}
                                        showMinimap={false}
                                        showEmptyState={false}
                                        modelPlacement="none"
                                        messages={[
                                            { id: 'c1', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
                                        ]}
                                        placeholder={config.identity.placeholder || 'Write a message…'}
                                        onSend={() => {}}
                                    />
                                </div>
                            ) : (
                                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                                    {showCover && activePage && (
                                        <FixedCoverHeader
                                            config={config}
                                            page={activePage}
                                            onHide={canEdit ? togglePageCover : undefined}
                                        />
                                    )}
                                    <div className="flex flex-1 flex-col gap-1 px-sm pb-sm pt-1">
                                        <ElementorCanvasNodeList
                                            blocks={canvasBlocks}
                                            parentId={null}
                                            config={config}
                                            selectedId={selectedBlockId}
                                            onSelect={selectBlock}
                                            onMoveDelta={(id, delta) => commitBlocks(moveBlockByDelta(blocks, id, delta))}
                                            onDuplicate={id => {
                                                const res = duplicateBlockInTree(blocks, id);
                                                commitBlocks(res.next);
                                                if (res.newId) setSelectedBlockId(res.newId);
                                            }}
                                            onDelete={id => {
                                                commitBlocks(deleteBlockFromTree(blocks, id));
                                                if (selectedBlockId === id) setSelectedBlockId(null);
                                            }}
                                            onRunAction={runAction}
                                            dropHandlers={dropHandlers}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Working Icon-Matched Widget Bottom Navbar */}
                            {showInnerNav && (
                                <nav
                                    aria-label="Widget bottom navigation preview"
                                    className="grid shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-1 py-1"
                                    style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}
                                >
                                    {pages.map(p => {
                                        const Icon = PAGE_ICONS[p.icon] ?? Layers;
                                        const active = p.id === activePage?.id;
                                        return (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={e => { e.stopPropagation(); switchPage(p.id, p.kind === 'chat'); }}
                                                className={`flex min-w-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg border-0 px-1 py-1.5 text-[10px] transition-colors ${
                                                    active
                                                        ? 'font-semibold text-[var(--accent-color)]'
                                                        : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                                }`}
                                                style={active ? { background: 'color-mix(in srgb, var(--accent-color) 14%, transparent)' } : undefined}
                                            >
                                                <Icon size={14} aria-hidden="true" />
                                                <span className="max-w-full truncate">{p.label}</span>
                                            </button>
                                        );
                                    })}
                                </nav>
                            )}
                        </div>

                        {/* Floating Popup Launcher Bubble Cue */}
                        <div
                            aria-hidden="true"
                            style={{
                                background: rich.brandColor || 'var(--accent-color)',
                                boxShadow: '0 10px 28px rgba(0,0,0,0.4)',
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-full text-white"
                        >
                            <img src={rich.about.logoUrl || '/logo/logo.svg'} alt="" className="h-6 w-6 object-contain" />
                        </div>
                    </div>
                </div>

                {/* BOTTOM PAGES STRIP */}
                <footer className="flex shrink-0 items-center gap-xs overflow-x-auto border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm">
                    <span className="shrink-0 pr-xs text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Pages ({pages.length}/{MAX_WIDGET_PAGES})
                    </span>
                    {pages.map(p => {
                        const Icon = PAGE_ICONS[p.icon] ?? Layers;
                        const fixed = isFixedWidgetPage(p);
                        const active = p.id === activePage?.id;
                        return (
                            <div
                                key={p.id}
                                onClick={() => switchPage(p.id, p.kind === 'chat')}
                                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-md py-1.5 text-xs font-medium transition-colors ${
                                    active
                                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/15 text-[var(--text-primary)]'
                                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--accent-color)]'
                                }`}
                            >
                                <Icon size={13} aria-hidden="true" />
                                <span>{p.label}</span>
                                {fixed ? (
                                    <Lock size={10} className="opacity-60" aria-hidden="true" />
                                ) : (
                                    <button
                                        type="button"
                                        aria-label={`Remove ${p.label}`}
                                        onClick={e => { e.stopPropagation(); deletePage(p.id); }}
                                        className="ml-0.5 cursor-pointer rounded p-0.5 opacity-60 hover:bg-black/20 hover:opacity-100"
                                    >
                                        <X size={11} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                    <Button variant="outline" size="sm" disabled={!canEdit || atLimit} onClick={addBlankPage} className="shrink-0">
                        <Plus size={13} aria-hidden="true" />
                        {atLimit ? `Max ${MAX_WIDGET_PAGES}` : 'Add page'}
                    </Button>
                </footer>
            </div>
        </div>
    );
}
