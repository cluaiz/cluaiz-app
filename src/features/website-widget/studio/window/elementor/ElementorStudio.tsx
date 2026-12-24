import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
    CalendarDays,
    ChevronRight,
    Columns2,
    FormInput,
    GripHorizontal,
    Heading,
    HelpCircle,
    Image as ImageIcon,
    Info,
    LayoutGrid,
    LayoutTemplate,
    Minus,
    MousePointerClick,
    Search,
    Sparkles,
    Square,
    Star,
    Tag,
    Type,
    Video,
} from 'lucide-react';
import { ChatWindow, type ChatSendExtra, type ChatWindowMessage } from '@cluaiz/ui/chat';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetStudioConfig } from '../../types';
import {
    MAX_WIDGET_PAGES,
    buildWindowDesignVars,
    isFixedWidgetPage,
    resolveAttachmentAccept,
    type WindowBlock,
    type WindowBlockKind,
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
import { DRAG_ADD_PREFIX, type BlockActionPayload, type CanvasDropHandlers } from './ElementorCanvasNode';
import { NavigatorTree } from './NavigatorTree';
import { buildStarterPages } from './starterPages';
import { StudioHeaderBar } from './StudioHeaderBar';
import { StudioPagesBar } from './StudioPagesBar';
import { WidgetBottomNav, WidgetPageBody, toChatWindowAttachments } from './WidgetPageRenderer';
import { useResolvedAssetUrl } from '../../widgetAssets';

const ELEMENT_ICONS: Record<WindowBlockKind, typeof Square> = {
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

type SidebarTab = 'elements' | 'inspector' | 'layers';

const MIN_SIDEBAR_PX = 260;
const DEFAULT_SIDEBAR_PX = 300;
const DEFAULT_WIDTH_PX = 380;
const DEFAULT_HEIGHT_PX = 540;

function maxSidebarPx(): number {
    if (typeof window === 'undefined') return 420;
    return Math.max(320, Math.round(window.innerWidth * 0.3));
}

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
    const [sidebarW, setSidebarW] = useState(DEFAULT_SIDEBAR_PX);
    const [resizing, setResizing] = useState(false);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [undoStack, setUndoStack] = useState<WindowBlock[][]>([]);
    const [redoStack, setRedoStack] = useState<WindowBlock[][]>([]);
    const [showTemplates, setShowTemplates] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatWindowMessage[]>(() => [
        { id: 'c1', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
    ]);

    useEffect(() => {
        if (!resizing) return;
        const onMove = (e: PointerEvent) => {
            setSidebarW(prev => Math.max(MIN_SIDEBAR_PX, Math.min(maxSidebarPx(), prev + e.movementX)));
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

    const widgetWidthPx = Math.max(320, Math.min(520, config.window.widthPx || DEFAULT_WIDTH_PX));
    const widgetHeightPx = Math.max(440, Math.min(720, config.window.heightPx || DEFAULT_HEIGHT_PX));
    const showInnerNav = rich.navMode !== 'chat-only' && pages.length > 1;
    const hideScrollbar = rich.hideScrollbar !== false;
    const showCover = Boolean(activePage && !isChatPage && activePage.showCover !== false);
    const resolvedLogo = useResolvedAssetUrl(rich.about.logoUrl) || '/logo/logo.svg';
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

    const toggleScrollbar = () => {
        if (!canEdit) return;
        const nextVal = !hideScrollbar;
        onPatch(c => {
            c.window.rich.hideScrollbar = nextVal;
            return c;
        });
    };

    const updatePageMeta = (id: string, patch: Partial<WindowPageItem>) => {
        if (!canEdit) return;
        onPatch(c => {
            c.window.rich.pages = c.window.rich.pages.map(p => (p.id === id ? { ...p, ...patch } : p));
            return c;
        });
    };

    const updateWidgetSize = (widthPx: number, heightPx: number) => {
        if (!canEdit) return;
        onPatch(c => {
            c.window.widthPx = widthPx;
            c.window.heightPx = heightPx;
            return c;
        });
    };

    const selectBlock = (id: string | null) => {
        setSelectedBlockId(id);
        if (id) setSidebarTab('inspector');
    };

    const sendChatPayload = (rawText: string, extra?: ChatSendExtra) => {
        const text = rawText.trim();
        const attachments = toChatWindowAttachments(extra);
        if (!text && attachments.length === 0) return;
        const chat = pages.find(p => p.kind === 'chat');
        if (chat) switchPage(chat.id, true);
        const now = Date.now();
        setChatMessages(prev => [
            ...prev,
            {
                id: `u-${now}`,
                role: 'user',
                text,
                attachments: attachments.length > 0 ? attachments : undefined,
                time: 'Just now',
            },
            {
                id: `a-${now + 1}`,
                role: 'assistant',
                text: `Preview reply: received ${text ? `"${text}"` : ''}${text && attachments.length ? ' with ' : ''}${attachments.length ? `${attachments.length} attachment${attachments.length > 1 ? 's' : ''}` : ''}.`,
                time: 'Just now',
            },
        ]);
    };

    const runAction = (blk: WindowBlock, payload?: BlockActionPayload) => {
        const act = blk.action;
        if (!act) return;
        if (act.type === 'page' && act.value) {
            const target = pages.find(p => p.id === act.value || p.kind === act.value);
            if (target) switchPage(target.id, target.kind === 'chat');
        } else if (act.type === 'chat') {
            if (payload && (payload.text?.trim() || payload.extra?.attachments?.length)) {
                sendChatPayload(payload.text ?? '', payload.extra);
            } else {
                const chat = pages.find(p => p.kind === 'chat');
                if (chat) switchPage(chat.id, true);
            }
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
            iconName: 'Layers',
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

    const q = search.trim().toLowerCase();
    const visibleCatalog = q
        ? ELEMENT_CATALOG.filter(e => e.label.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q))
        : ELEMENT_CATALOG;

    return (
        <div className={`flex min-h-0 flex-1 overflow-hidden bg-[var(--bg-primary)] ${resizing ? 'select-none cursor-col-resize' : ''}`}>
            {/* FOUNDATION-MATCHED RESIZABLE LEFT SIDEBAR (min 260px, max 30%) */}
            <aside
                style={{ width: `${sidebarW}px` }}
                className="relative flex shrink-0 flex-col border-r border-[var(--border-color)] bg-[var(--bg-secondary)]"
            >
                <div className="shrink-0 border-b border-[var(--border-color)] px-md py-sm">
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

                <div className="min-h-0 flex-1 overflow-y-auto p-md">
                    {sidebarTab === 'elements' && (
                        <div className="flex flex-col gap-lg">
                            <Input
                                sizeVariant="sm"
                                placeholder="Search elements..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />

                            {ELEMENT_CATEGORIES.map(cat => {
                                const items = visibleCatalog.filter(e => e.category === cat.id);
                                if (items.length === 0) return null;
                                return (
                                    <div key={cat.id} className="flex flex-col gap-sm">
                                        <span className="text-2xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                                            {cat.label}
                                        </span>
                                        <div className="grid grid-cols-2 gap-sm">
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
                                                        className="group/t flex cursor-grab flex-col items-center gap-xs rounded-md bg-[var(--bg-primary)] px-sm py-md text-center transition-colors hover:bg-[var(--bg-tertiary)] active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
                                                        title={item.desc}
                                                    >
                                                        <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--bg-secondary)] text-[var(--text-secondary)] transition-colors group-hover/t:text-[var(--text-primary)]">
                                                            <Icon size={14} aria-hidden="true" />
                                                        </span>
                                                        <span className="text-xs font-medium text-[var(--text-primary)]">{item.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            <div className="border-t border-[var(--border-color)] pt-md">
                                <button
                                    type="button"
                                    onClick={() => setShowTemplates(v => !v)}
                                    className="flex w-full cursor-pointer items-center justify-between text-2xs font-semibold uppercase tracking-wide text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                                >
                                    <span>Page templates</span>
                                    <ChevronRight size={14} className={`transition-transform ${showTemplates ? 'rotate-90' : ''}`} aria-hidden="true" />
                                </button>
                                {showTemplates && (
                                    <div className="mt-sm flex flex-col gap-sm">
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
                                                className="flex cursor-pointer flex-col gap-xs rounded-md bg-[var(--bg-primary)] p-sm text-left transition-colors hover:bg-[var(--bg-tertiary)] disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                <strong className="text-sm font-semibold text-[var(--text-primary)]">{tpl.label}</strong>
                                                <span className="text-xs text-[var(--text-muted)]">{tpl.desc}</span>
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
                            <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xl text-center">
                                <strong className="text-sm font-semibold text-[var(--text-primary)]">No element selected</strong>
                                <span className="text-xs text-[var(--text-muted)]">Click any block inside the widget preview to edit Content, Style &amp; Advanced.</span>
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

                {/* 8px resize handle with crisp accent hairline on hover/drag (FOUNDATION.md §4) */}
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize elements sidebar"
                    onPointerDown={startResize}
                    title="Drag to resize sidebar"
                    className="group/rs absolute -right-1 top-0 z-sticky flex h-full w-2 cursor-col-resize items-center justify-center"
                >
                    <span
                        className={`h-full transition-opacity ${
                            resizing ? 'opacity-100' : 'opacity-0 group-hover/rs:opacity-100'
                        }`}
                        style={{ width: 'var(--divider-line-w, 2px)', background: 'var(--accent-color)' }}
                    />
                </div>
            </aside>

            {/* RIGHT POPUP PREVIEW STAGE + BOTTOM PAGES STRIP */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <StudioHeaderBar
                    activePage={activePage}
                    isFixed={isFixed}
                    isChatPage={isChatPage}
                    canEdit={canEdit}
                    showCover={showCover}
                    hideScrollbar={hideScrollbar}
                    canUndo={undoStack.length > 0}
                    canRedo={redoStack.length > 0}
                    hasBlocks={totalCount > 0}
                    widgetWidthPx={widgetWidthPx}
                    widgetHeightPx={widgetHeightPx}
                    onUpdatePage={patch => activePage && updatePageMeta(activePage.id, patch)}
                    onToggleCover={togglePageCover}
                    onToggleScrollbar={toggleScrollbar}
                    onChangeSize={updateWidgetSize}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onClearPage={() => {
                        commitBlocks([]);
                        setSelectedBlockId(null);
                    }}
                    onLoadStarter={loadStarterKit}
                    onResetSize={() => updateWidgetSize(DEFAULT_WIDTH_PX, DEFAULT_HEIGHT_PX)}
                />

                {/* Live Floating Chat Widget Preview Stage */}
                <div
                    className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto p-lg"
                    style={{
                        background:
                            'radial-gradient(circle, var(--border-subtle) 1px, transparent 1px) 0 0 / 20px 20px, var(--bg-primary)',
                    }}
                    onClick={() => setSelectedBlockId(null)}
                >
                    <div className="flex flex-col items-end gap-md">
                        <div
                            style={{
                                ...designVars,
                                width: `${widgetWidthPx}px`,
                                height: `${widgetHeightPx}px`,
                                maxHeight: 'calc(100vh - 220px)',
                                borderRadius: 'var(--cw-win-r, var(--radius-lg))',
                                boxShadow: 'var(--shadow-lg)',
                                border: '1px solid var(--border-color)',
                            }}
                            className="flex flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]"
                        >
                            {isChatPage ? (
                                <div className="flex min-h-0 flex-1 flex-col">
                                    <div className="flex shrink-0 items-center justify-between bg-[var(--accent-color)] px-md py-sm text-[var(--accent-contrast)]">
                                        <div className="flex items-center gap-sm">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
                                                <img src={resolvedLogo} alt="" className="h-5 w-5 object-contain" />
                                            </span>
                                            <div>
                                                <div className="text-sm font-semibold leading-tight">{config.identity.name || 'Cluaiz Assistant'}</div>
                                                <div className="text-2xs opacity-90">{config.identity.subtitle || 'Typically replies in seconds'}</div>
                                            </div>
                                        </div>
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                                            <Minus size={12} aria-hidden="true" />
                                        </span>
                                    </div>
                                    <ChatWindow
                                        className="min-h-0 flex-1"
                                        background="var(--bg-primary)"
                                        showHeader={false}
                                        showMinimap={false}
                                        showScrollToBottom={rich.chat.showScrollToBottom !== false}
                                        showEmptyState={false}
                                        showAttachments={config.window.allowAttachments}
                                        showAudioDeck={rich.chat.showSpeaker}
                                        showSpeaker={rich.chat.showSpeaker}
                                        showReactions={rich.chat.showReactions}
                                        showTime={rich.chat.showTimestamps}
                                        showThinking={Boolean(rich.chat.showThinking)}
                                        showTools={Boolean(rich.chat.showTools)}
                                        showSources={rich.chat.showSources !== false}
                                        showVoice={false}
                                        showAttach={config.window.allowAttachments}
                                        showUpload={config.window.allowAttachments}
                                        accept={resolveAttachmentAccept('custom', rich.chat.attachmentCustomTypes)}
                                        attachMode="picker"
                                        modelPlacement="none"
                                        messages={chatMessages}
                                        placeholder={config.identity.placeholder || 'Write a message...'}
                                        onSend={(text, extra) => sendChatPayload(text, extra)}
                                    />
                                </div>
                            ) : activePage ? (
                                <WidgetPageBody
                                    config={config}
                                    page={activePage}
                                    hideScrollbar={hideScrollbar}
                                    selectedBlockId={selectedBlockId}
                                    onHideCover={canEdit ? togglePageCover : undefined}
                                    onSelectBlock={selectBlock}
                                    onMoveDelta={(id, delta) => commitBlocks(moveBlockByDelta(blocks, id, delta))}
                                    onDuplicateBlock={id => {
                                        const res = duplicateBlockInTree(blocks, id);
                                        commitBlocks(res.next);
                                        if (res.newId) setSelectedBlockId(res.newId);
                                    }}
                                    onDeleteBlock={id => {
                                        commitBlocks(deleteBlockFromTree(blocks, id));
                                        if (selectedBlockId === id) setSelectedBlockId(null);
                                    }}
                                    onRunAction={runAction}
                                    dropHandlers={dropHandlers}
                                />
                            ) : null}

                            {/* Shared active-color-only bottom navigation bar (zero background pill) */}
                            {showInnerNav && (
                                <WidgetBottomNav
                                    pages={pages}
                                    activePageId={activePage?.id}
                                    onSelectPage={p => switchPage(p.id, p.kind === 'chat')}
                                />
                            )}
                        </div>

                        {/* Floating Popup Launcher Bubble Cue */}
                        <div
                            aria-hidden="true"
                            style={{
                                background: rich.brandColor || 'var(--accent-color)',
                                color: 'var(--accent-contrast)',
                                boxShadow: 'var(--shadow-md)',
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-full"
                        >
                            <img src={resolvedLogo} alt="" className="h-6 w-6 object-contain" />
                        </div>
                    </div>
                </div>

                <StudioPagesBar
                    pages={pages}
                    activePageId={activePage?.id}
                    canEdit={canEdit}
                    onSelectPage={switchPage}
                    onUpdatePage={updatePageMeta}
                    onDeletePage={deletePage}
                    onAddPage={addBlankPage}
                />
            </div>
        </div>
    );
}
