import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChatAudioDeck, type ChatAudioDeckProps } from './ChatAudioDeck';
import { useBrowserSpeech } from './useBrowserSpeech';
import { motionDuration, motionEase } from '../motion/tokens';
import { Archive, ArchiveRestore, CheckSquare, FileCode, FileText, Search, Trash2, WifiOff } from '../icon/lucide';
import { ChatUnloadButton } from './ChatUnloadButton';
import { useScrollReveal } from '../hooks';
import { ChatScrollbarMinimap, type ChatMinimapMessage } from './ChatScrollbarMinimap';
import { ChatContextMeter, type ChatContextMeterProps } from './ChatContextMeter';
import { ContextWindowPopover, type ContextWindowPopoverProps } from './ContextWindowPopover';
import { ChatModelSelector, type ChatModelSelectorProps } from './ChatModelSelector';
import { ChatScrollToBottomButton } from './ChatScrollToBottomButton';
import { DynamicGreeting } from './DynamicGreeting';
import { ChatSearchField, chatSearchFilterCount, emptyChatSearchFilters, type ChatSearchFilters } from './ChatSearchField';
import { ChatWindowComposer, type ChatWindowComposerHandle, type ChatWindowComposerProps } from './ChatWindowComposer';
import { useChatSearchHighlight } from './useChatSearchHighlight';
import { useChatWindowMenus, type ChatWindowMenuProps, type ChatWindowRowHandlers } from './ChatWindowMenus';
import { ChatWindowHeader, type ChatWindowMenuItem } from './ChatWindowHeader';
import { PrivateGreeting, PrivateModeSelector, PrivateModeToggleButton, type PrivateChatMode } from './ChatPrivateBanner';
import { chatPart } from './chatItems';
import { useChatScroll } from './useChatScroll';
import { ChatTypingSign } from './ChatPersonMessage';
import { ChatWindowMessageView, followsMessage, messageWords, sameMessageView, type ChatSender, type ChatWindowMessage, type ChatWindowMessageParts, type ChatWindowMessageRenderers, type ChatWindowMessageViewProps } from './ChatWindowMessages';

export type ChatModelPlacement = 'header' | 'composer' | 'none';

/** The models for the built-in selector (ChatModelSelector without its open state). */
export type ChatWindowModels = Pick<ChatModelSelectorProps, 'currentModel' | 'currentLogo' | 'local' | 'cloud' | 'logos' | 'loading' | 'error' | 'onRetry' | 'onPick' | 'onOpenModelsPage' | 'selecting'>;

export interface ChatWindowProps extends ChatWindowMessageParts, ChatWindowMessageRenderers, ChatWindowMenuProps, Omit<ChatWindowComposerProps, 'modelSelector' | 'floating'> {
    /** Any CSS background for the window (colour, gradient, image). Default var(--bg-primary). */
    background?: string;
    className?: string;
    style?: React.CSSProperties;

    showHeader?: boolean;
    /** Your own header in place of ChatWindowHeader. */
    header?: React.ReactNode;
    /** Where the model selector sits: top-left of the header, in the composer toolbar, or nowhere. */
    modelPlacement?: ChatModelPlacement;
    /** Your own selector; without it ChatModelSelector is drawn from `models`. */
    modelSelector?: React.ReactNode;
    models?: ChatWindowModels;
    /** Next to the model in the header; default the Unload button while `loadedModel` is set. */
    modelStatus?: React.ReactNode;
    /** The model loaded in memory now: an Unload button after the model (with onUnloadModel). */
    loadedModel?: string | null;
    onUnloadModel?(model: string): Promise<unknown> | void;
    /** The model list opens (read the lists again here). */
    onModelMenuOpen?(): void;
    /** "Select messages" in the "..." menu (with the selection bar). Default true while there are messages. */
    showSelectMessages?: boolean;
    /** "Export as Markdown" and "Export as JSON" in the "..." menu. */
    onExport?(format: 'markdown' | 'json'): void;
    /** Archive / Unarchive in the "..." menu, with onArchiveChange. */
    archived?: boolean;
    onArchiveChange?(archived: boolean): void;
    /** "Delete chat" in the "..." menu; it asks first with chatTitle. */
    onDeleteChat?(): void | Promise<unknown>;
    chatTitle?: string;
    /** In place of the composer while readOnly. Default "Read only". */
    readOnlyLabel?: React.ReactNode;
    showSearch?: boolean;
    showFilters?: boolean;
    /** Marks every hit of the search words inside the messages. Default true. */
    showSearchHighlight?: boolean;
    showMenu?: boolean;
    /** Rows of the "..." menu: a list (added before Delete chat), or a function of the built-in rows (Search, Select messages, Export, Archive, Delete chat, each while it can work). */
    menuItems?: ChatWindowMenuItem[] | ((defaults: ChatWindowMenuItem[]) => ChatWindowMenuItem[]);
    /** The private-chat toggle in the header (the ghost button); shown with onPrivateChange. It reads isPrivate. */
    showPrivateToggle?: boolean;
    /** When the private toggle shows: 'new-chat' only while the chat has no messages (or is private, so it can be turned off), 'always' on every chat. Default 'new-chat'. */
    privateToggleWhen?: 'new-chat' | 'always';
    onPrivateChange?(isPrivate: boolean): void;
    /** Whether a private chat uses memory/plugins/instructions ('personalized', default) or ignores them ('unpersonalized'). */
    privateMode?: PrivateChatMode;
    onPrivateModeChange?(mode: PrivateChatMode): void;
    headerEnd?: React.ReactNode;
    /** Ctrl+F opens and closes Search this chat while showSearch is on. Default true. */
    searchShortcut?: boolean | (() => boolean);
    /** A side-pane toggle in the header (the App's project files pane). */
    showPaneToggle?: boolean;
    paneOpen?: boolean;
    paneSide?: 'left' | 'right';
    paneLabel?: string;
    onPaneToggle?(): void;
    showClose?: boolean;
    onClose?(): void;

    messages?: ChatWindowMessage[];
    /** Somebody writes now: a sign after the last message, on the left. */
    typing?: ChatSender | null;
    /** Your own message list in place of the built-in one (it then owns scrolling and the scroll button). */
    messageList?: React.ReactNode;
    /** Draw each message yourself (the App maps its store message to ChatMessageBubble here); default ChatWindowMessageView. */
    renderMessage?(message: ChatWindowMessage, index: number, row: ChatWindowRowHandlers): React.ReactNode;
    /** Over the top of the list, e.g. the audio player of the message being read aloud. */
    listTop?: React.ReactNode;
    /** The scrolling list element, for your own scroll logic (with scrollButton). */
    listRef?: React.Ref<HTMLDivElement>;
    /** The empty element after the last message, for "scroll to bottom" logic. */
    listEndRef?: React.Ref<HTMLDivElement>;
    onListScroll?(event: React.UIEvent<HTMLDivElement>): void;
    onListContextMenu?(event: React.MouseEvent<HTMLDivElement>): void;
    /** The minimap rail beside the scrollbar. A turn's card bookmarks its message (Bookmark through onMessageAction). */
    showMinimap?: boolean;
    /** The minimap's messages when they differ from `messages` (the App keeps the whole chat there while a search filters the list). */
    minimapMessages?: ChatMinimapMessage[];
    loadPreview?(filePath: string, displayName: string): string | null | undefined;
    /** Show emptyState with the floating composer; default when there are no messages. */
    showEmptyState?: boolean;
    /** Shown when there are no messages (a greeting); the composer floats under it. */
    emptyState?: React.ReactNode;
    renderMarkdown?: (text: string, message?: ChatWindowMessage) => React.ReactNode;
    onSpeak?(message: ChatWindowMessage): void;
    speakingId?: string;
    /** The sound bar over the list after Read aloud (default on; off when you pass listTop). */
    showAudioDeck?: boolean;
    /** Drive the sound bar from your own TTS; without it the browser's speechSynthesis reads the message. */
    audio?: ChatAudioDeckProps & { messageId: string };
    /** The message being read aloud when the host keeps it (with useSpeechEngine); Read aloud then calls onSpeak. */
    speech?: ChatSpeechTarget | null;
    /** Your read-aloud engine as a hook: it gets the message and returns the sound bar's state. It runs in a part
     *  keyed by the message, so each message starts fresh (the App passes its Engine TTS here). */
    useSpeechEngine?(target: ChatSpeechTarget): ChatAudioDeckProps;
    showScrollToBottom?: boolean;
    /** Drive the scroll-to-bottom button yourself (with your own messageList). */
    scrollButton?: { show: boolean; unreadCount?: number; onClick(): void };

    showComposer?: boolean;
    /** Your own composer in place of ChatWindowComposer. */
    composer?: React.ReactNode;
    showContext?: boolean;
    /** How full the context is: a ring in the tool row of the message box. With your own `composer` it is a line under it. */
    context?: ChatContextMeterProps;
    /** Your own line under the composer in place of ChatContextMeter. */
    contextMeter?: React.ReactNode;
    /** The details popup of the context line (hover opens it, a click keeps it open). On by default; data from contextDetails. */
    showContextDetails?: boolean;
    /** What the context popup shows: the token breakdown, the model, compaction. Without it the popup shows the used/total only. */
    contextDetails?: Omit<ContextWindowPopoverProps, 'isOpen' | 'onClose' | 'isPinned' | 'breakdown'> & { breakdown?: ContextWindowPopoverProps['breakdown'] };
    /** Replaces the whole bottom area (composer and context line), e.g. a selection bar. */
    bottomBar?: React.ReactNode;
    /** Drawn over the window (popups, side panels, menus). */
    overlay?: React.ReactNode;
}

/** The message a speech engine reads. */
export interface ChatSpeechTarget { messageId: string; text: string; streaming?: boolean }

/** The host's speech engine for one message, keyed by it. */
function SpeechDeck({ target, use }: { target: ChatSpeechTarget; use(target: ChatSpeechTarget): ChatAudioDeckProps }) {
    return <ChatAudioDeck {...use(target)} />;
}

type MessageRowProps = ChatWindowMessageViewProps & { still: boolean };
const sameRow = (a: MessageRowProps, b: MessageRowProps) => a.still === b.still && sameMessageView(a, b);

type MadeRows = Map<React.Key, { props: MessageRowProps; row: React.ReactElement }>;
/**
 * Gives the row that was made last time while nothing in it changes: a long chat then costs little for each new word.
 * `start` is called before the rows of one drawing. Only the rows of the last drawing are held, and no function that
 * is made here holds them: a kept row would else keep every drawing before it in the memory.
 */
class MessageRows {
    private before: MadeRows = new Map();
    private now: MadeRows = new Map();
    start(): this { this.before = this.now; this.now = new Map(); return this; }
    row(key: React.Key, props: MessageRowProps): React.ReactElement {
        const old = this.before.get(key), kept = old && sameRow(old.props, props) ? old : { props, row: <MessageRow key={key} {...props} /> };
        this.now.set(key, kept);
        return kept.row;
    }
}

/** One row of the list. Memoised like the message in it: while an answer is written, only its own row is drawn again. `still`: no reveal animation. */
const MessageRow = React.memo(({ still, ...view }: MessageRowProps) =>
    <motion.div {...useScrollReveal({ amount: 'some', scale: 0.98, disabled: still })}><ChatWindowMessageView {...view} /></motion.div>,
sameRow);

const COLUMN = 'w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto';

function matches(m: ChatWindowMessage, words: string, f: ChatSearchFilters) {
    if (m.compaction) return false;
    if (words && !messageWords(m).toLowerCase().includes(words.toLowerCase())) return false;
    if (f.bookmarked && !m.bookmarked) return false;
    if (f.reactions.size && !(m.reactions ?? []).some(r => f.reactions.has(r))) return false;
    if (f.kinds.size) {
        const kinds = m.kinds ?? [...(m.attachments ?? []).flatMap(a => a.kind ? [a.kind] : []), ...(/```/.test(m.text) ? ['code' as const] : [])];
        if (!kinds.some(k => f.kinds.has(k))) return false;
    }
    if (f.range?.from) {
        if (m.date === undefined) return false;
        const day = new Date(m.date); day.setHours(0, 0, 0, 0);
        if (day < new Date(f.range.from.toDateString()) || day > new Date((f.range.to ?? f.range.from).toDateString())) return false;
    }
    return true;
}

/**
 * The App's chat window as one component: header (model, search with filters, "..." menu, close), the message
 * list with every part of a message, scroll-to-bottom, the composer and the context line. Every part has a show*
 * prop. Pass data and callbacks directly, or use the props returned by useAppChat or useChatSession.
 */
export function ChatWindow(props: ChatWindowProps) {
    const { background = 'var(--bg-primary)', className = '', style, showHeader = true, header, modelPlacement = 'header', modelSelector, models,
        modelStatus, loadedModel, onUnloadModel, onModelMenuOpen, showSelectMessages, onExport, archived, onArchiveChange, onDeleteChat, chatTitle, readOnlyLabel,
        renderThought, onSkipThinking, showSearch = true, showFilters = true, showSearchHighlight = true, showMenu = true, menuItems = [], headerEnd, showClose, onClose, showPrivateToggle, privateToggleWhen = 'new-chat', onPrivateChange, privateMode = 'personalized', onPrivateModeChange,
        searchShortcut = true, showPaneToggle, paneOpen, paneSide, paneLabel, onPaneToggle,
        messages = [], typing, messageList, renderMessage, listTop, listRef, listEndRef, onListScroll, onListContextMenu,
        showMinimap = true, minimapMessages, loadPreview, showEmptyState, emptyState, renderMarkdown, onSpeak, speakingId, showAudioDeck = true, audio, speech: hostSpeech, useSpeechEngine, showScrollToBottom = true, scrollButton,
        showComposer = true, composer, showContext = true, context, contextMeter, showContextDetails, contextDetails, bottomBar, overlay, streaming = false, ...rest } = props;
    const parts: ChatWindowMessageParts = { showAttachments: rest.showAttachments, showThinking: rest.showThinking, showTools: rest.showTools,
        showSources: rest.showSources, showTelemetry: rest.showTelemetry, showTime: rest.showTime, showReactions: rest.showReactions, showSpeaker: rest.showSpeaker,
        showModelLoad: rest.showModelLoad, showApprovals: rest.showApprovals, showCompaction: rest.showCompaction };

    const speech = useBrowserSpeech();
    const builtInDeck = showAudioDeck && !listTop;
    const speak = (m: ChatWindowMessage) => {
        onSpeak?.(m);
        if (!builtInDeck || audio || useSpeechEngine) return;
        if (speech.id === m.id) speech.stop(); else speech.speak(m.id, m.text);
    };
    const engineDeck = builtInDeck && useSpeechEngine && hostSpeech ? hostSpeech : null;
    const deck = !builtInDeck || useSpeechEngine ? null : audio ?? (speech.id ? { messageId: speech.id, playing: speech.playing, progress: speech.progress,
        duration: speech.duration, level: speech.level, onPlay: speech.play, onPause: speech.pause, onSeek: speech.seek, onClose: speech.stop } : null);
    const speaking = speakingId ?? (useSpeechEngine ? hostSpeech?.messageId : builtInDeck && !audio ? speech.id : undefined);
    const [modelOpen, setModelOpen] = React.useState(false);
    const [searching, setSearching] = React.useState(false);
    const [words, setWords] = React.useState('');
    const [filters, setFilters] = React.useState<ChatSearchFilters>(emptyChatSearchFilters);
    const list = React.useRef<HTMLDivElement>(null), rows = React.useState(() => new MessageRows())[0].start();
    // The built-in composer's handle, shared with the host's composerRef: Ask in the selection popover quotes into it
    const ownComposer = React.useRef<ChatWindowComposerHandle | null>(null);
    const hostComposerRef = rest.composerRef;
    const composerRef = React.useCallback((handle: ChatWindowComposerHandle | null) => {
        ownComposer.current = handle;
        if (typeof hostComposerRef === 'function') hostComposerRef(handle);
        else if (hostComposerRef) (hostComposerRef as React.MutableRefObject<ChatWindowComposerHandle | null>).current = handle;
    }, [hostComposerRef]);
    /** Ask: the selected text goes in as a quote chip at the composer's caret (or the end), so you can write around it.
     *  The chip is a link back to the message: click it and the quoted text is painted there. */
    const askInComposer = (text: string, messageIndex: number) => {
        const handle = ownComposer.current;
        if (!handle) return;
        handle.focus();
        handle.insertQuote(text, messageIndex);
    };
    const menu = useChatWindowMenus(props, messages, onSpeak || (builtInDeck && speech.supported) ? m => speak(m) : undefined,
        showComposer && !composer && !rest.readOnly ? askInComposer : undefined);
    const selecting = menu.selecting;
    // Opening the model list: the host reads its lists again, and the chosen model scrolls into view
    React.useEffect(() => {
        if (!modelOpen) return;
        onModelMenuOpen?.();
        requestAnimationFrame(() => root.current?.querySelector('[data-chosen-model="true"]')?.scrollIntoView({ block: 'nearest' }));
    }, [modelOpen]); // eslint-disable-line react-hooks/exhaustive-deps
    const reveal = useScrollReveal({ amount: 'some', scale: 0.98, disabled: streaming || selecting });
    const setList = (el: HTMLDivElement | null) => {
        list.current = el;
        scroll.viewportRef.current = el;
        if (typeof listRef === 'function') listRef(el);
        else if (listRef) (listRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    };

    // With no models the list still opens when it can offer Install models / Add provider, as in the App
    const noModels = Boolean(models && !models.loading && !models.error && models.local.length + models.cloud.length === 0);
    const selector = modelPlacement === 'none' ? null : modelSelector ?? (models && <ChatModelSelector {...models} disabled={noModels && !models.onOpenModelsPage} side={modelPlacement === 'header' ? 'bottom' : 'top'}
        isModelOpen={modelOpen} onToggleOpen={() => setModelOpen(o => !o)} onClose={() => setModelOpen(false)}
        onPick={(id, place) => { setModelOpen(false); models.onPick(id, place); }} />);
    const searchActive = searching && (Boolean(words.trim()) || chatSearchFilterCount(filters) > 0);
    const shown = messages.map((m, i) => ({ m, i })).filter(({ m }) => !searchActive || matches(m, words.trim(), filters));
    const root = React.useRef<HTMLDivElement>(null);
    const marks = useChatSearchHighlight({ query: searching ? words.trim() : '', shown: shown.map(s => s.i), active: false, enabled: showSearchHighlight, root });
    const empty = showEmptyState ?? (!messageList && messages.length === 0);
    const scroll = useChatScroll({ messages, isStreaming: streaming, listKey: empty || Boolean(messageList) });
    // The show rule (chatPart): search needs messages, close and the pane toggle need their callback, Read aloud needs onSpeak or browser speech
    const searchOn = chatPart(showSearch, messageList ?? (messages.length > 0 || undefined));
    const canSpeak = Boolean(onSpeak) || (builtInDeck && speech.supported);
    const hasMessages = messages.length > 0;
    const deleteChat = onDeleteChat && (async () => {
        if (typeof window !== 'undefined' && !window.confirm(`Delete "${chatTitle || 'this chat'}"? This cannot be undone.`)) return;
        await onDeleteChat();
    });
    const groups: ChatWindowMenuItem[][] = [
        [...(searchOn ? [{ id: 'search', label: 'Search', icon: <Search size={14} />, onSelect: () => setSearching(true) }] : []),
            ...(chatPart(showSelectMessages, (hasMessages && rest.showSelectionBar !== false) || undefined) ? [{ id: 'select', label: 'Select messages', icon: <CheckSquare size={14} />, onSelect: () => menu.setSelecting(true) }] : [])],
        onExport && hasMessages ? [{ id: 'md', label: 'Export as Markdown', icon: <FileText size={14} />, onSelect: () => onExport('markdown') },
            { id: 'json', label: 'Export as JSON', icon: <FileCode size={14} />, onSelect: () => onExport('json') }] : [],
        [...(onArchiveChange && !rest.readOnly ? [{ id: 'archive', label: archived ? 'Unarchive' : 'Archive', icon: archived ? <ArchiveRestore size={14} /> : <Archive size={14} />, onSelect: () => onArchiveChange(!archived) }] : []),
            ...(Array.isArray(menuItems) ? menuItems : []),
            ...(deleteChat && !rest.readOnly ? [{ id: 'delete', danger: true, label: 'Delete chat', icon: <Trash2 size={14} />, onSelect: () => void deleteChat() }] : [])],
    ];
    const headerDefaults = groups.filter(g => g.length).flatMap((g, i) => i ? [{ separator: true as const, id: `sep-${i}` }, ...g] : g);
    const headerItems = typeof menuItems === 'function' ? menuItems(headerDefaults) : headerDefaults;

    // The App's scroll logic (useChatScroll): follow the streaming answer at the bottom, never fight a manual
    // scroll, the scroll-to-bottom button with the unread count. A host with its own scrollButton keeps its own.
    const column = React.useRef<HTMLDivElement>(null);

    // The composer moves between the empty state and the bottom (layout), as in the App, and only then: without
    // layoutDependency it also slid after every change of the window's width or place, and hung out of it on the way. The id is per
    // window: with a shared id, two ChatWindows on one page (a split, the showcase) hide all composers but the last.
    const composerLayoutId = `chat-window-composer-${React.useId()}`;
    const meter: ChatContextMeterProps | undefined = context && { ...context, popover: context.popover ?? (chatPart(showContextDetails, contextDetails) ? (api => <ContextWindowPopover {...contextDetails}
        breakdown={contextDetails?.breakdown ?? null} isOpen={api.open} isPinned={api.pinned} onClose={api.close} />) : undefined) };
    // The ring stands in our own message box; a host's box gets the line under it
    const ring = showContext && !empty && !contextMeter && !composer ? meter : undefined;
    const composerNode = showComposer && <motion.div layout layoutDependency={empty} layoutId={composerLayoutId} className="relative w-full">
        {rest.readOnly && !composer ? <p role="status" className={`text-center text-base text-[var(--text-secondary)] ${empty ? '' : 'pb-md'}`}>{readOnlyLabel ?? 'Read only'}</p>
            : composer ?? <ChatWindowComposer {...rest} composerRef={composerRef} streaming={streaming} floating={empty} context={ring}
                modelSelector={modelPlacement === 'composer' ? selector : undefined} />}
    </motion.div>;
    const contextNode = showContext && !empty && (contextMeter ?? (composer && meter && <ChatContextMeter {...meter} />));

    return <div ref={root} className={`@container/chat relative flex h-full min-h-0 flex-col overflow-hidden ${className}`}
        style={{ background, ...style }} data-chat-window>
        {showHeader && (header ?? <ChatWindowHeader
            modelSelector={modelPlacement === 'header' && !selecting ? selector : undefined}
            start={modelStatus ?? (onUnloadModel && <ChatUnloadButton model={loadedModel} onUnload={onUnloadModel} />)}
            searchOpen={searchOn && searching} searchShortcut={searchOn && searchShortcut} onSearchOpenChange={setSearching}
            showPaneToggle={chatPart(showPaneToggle ?? false, onPaneToggle)} paneOpen={paneOpen} paneSide={paneSide} paneLabel={paneLabel} onPaneToggle={onPaneToggle}
            search={<ChatSearchField value={words} onChange={setWords} filters={filters} onFiltersChange={setFilters} showFilters={showFilters}
                count={shown.length} reactions={[...new Set(messages.flatMap(m => m.reactions ?? []))]}
                dates={messages.flatMap(m => m.date === undefined ? [] : [new Date(m.date)])} onClose={() => setSearching(false)} />}
            showMenu={showMenu && messages.length > 0}
            menuItems={headerItems}
            end={<>{chatPart(showPrivateToggle, onPrivateChange) && (privateToggleWhen === 'always' || messages.length === 0 || rest.isPrivate) && <>{rest.isPrivate && onPrivateModeChange && <PrivateModeSelector mode={privateMode} onChange={onPrivateModeChange} />}<PrivateModeToggleButton isIncognito={Boolean(rest.isPrivate)} onClick={() => onPrivateChange?.(!rest.isPrivate)} /></>}{headerEnd}</>}
            showClose={chatPart(showClose, onClose) && messages.length > 0} onClose={onClose} />)}

        {!empty && (messageList ?? <div className="flex-1 relative overflow-hidden flex flex-col min-h-0">
                {listTop ?? <AnimatePresence>{(deck || engineDeck) && <motion.div key="audio-deck" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ duration: motionDuration.normal, ease: motionEase.standard }} className={`relative z-40 ${COLUMN} px-lg @4xl/chat:px-0 pt-sm pb-xs flex-shrink-0`}>
                    {engineDeck && useSpeechEngine ? <SpeechDeck key={engineDeck.messageId} target={engineDeck} use={useSpeechEngine} /> : deck && <ChatAudioDeck {...deck} />}
                </motion.div>}</AnimatePresence>}
                {/* Short (24px) top fade: it only softens the edge and never covers the first message */}
                <div className="absolute top-0 left-0 right-0 h-6 bg-gradient-to-b from-[var(--bg-primary)] to-transparent pointer-events-none z-sticky" />
                <div ref={setList} className="flex-1 overflow-y-auto p-lg font-[family-name:var(--font-family)] text-px-13 leading-relaxed relative z-base @4xl/chat:px-14"
                    style={{ fontFamily: 'var(--font-family)', backgroundColor: 'var(--bg-primary)' }}
                    onContextMenu={e => { menu.onListContextMenu(e); onListContextMenu?.(e); }}
                    onScroll={e => { scroll.handleScroll(e); onListScroll?.(e); }}>
                    <div ref={column} className={`${COLUMN} flex flex-col gap-lg pb-xl`}>
                        {shown.map(({ m, i }, at) => renderMessage ? <motion.div key={m.rowKey || m.id || i} {...reveal}>{renderMessage(m, i, menu.rowHandlers(i))}</motion.div>
                            : rows.row(m.rowKey || m.id || i, { still: streaming || selecting, message: rest.readOnly && m.onRetry ? { ...m, onRetry: undefined } : m, index: i, follows: followsMessage(shown[at - 1]?.m, m) || undefined, ...parts, row: menu.rowHandlers(i),
                                renderMarkdown, renderThought, onSkipThinking: rest.readOnly ? undefined : onSkipThinking,
                                onSpeak: canSpeak ? speak : undefined, speaking: speaking === m.id, onPreviewAttachment: rest.onPreviewAttachment }))}
                        {typing && !searchActive && <ChatTypingSign from={typing} />}
                        <div ref={listEndRef} className="h-6 flex-shrink-0" />
                    </div>
                </div>
                {showMinimap && <ChatScrollbarMinimap messages={minimapMessages ?? messages.map(m => ({ id: m.id, sender: m.role, text: m.text, time: m.time, bookmarked: m.bookmarked }))}
                    containerRef={list} loadPreview={loadPreview} onToggleBookmark={rest.onMessageAction && !rest.readOnly ? id => {
                        const i = messages.findIndex(m => m.id === id);
                        if (i >= 0) rest.onMessageAction?.('bookmark', messages[i], i);
                    } : undefined} />}
            </div>)}
        {/* The box keeps its place in the tree from the empty state to the first message: a place of its own in each made a
            new box, without what was being written */}
        <div className={empty ? 'flex-1 flex flex-col items-center justify-center p-sm @lg/chat:p-lg @2xl/chat:p-2xl z-20 relative' : 'relative'}>
            {empty ? <>
                {/* The call strip opens over the gap under the greeting: the greeting makes room, the box stays */}
                {emptyState ?? <div className={`transition-transform duration-normal ${rest.call?.phase ? '-translate-y-4' : ''}`}>{rest.isPrivate ? <PrivateGreeting mode={privateMode} /> : <DynamicGreeting />}</div>}
                {/* Engine offline: a faint WifiOff mark behind the greeting */}
                {rest.offline && <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-base">
                    <WifiOff className="w-56 h-56 @lg/chat:w-64 @lg/chat:h-64 text-[var(--text-secondary)] opacity-[0.08] stroke-[1]" />
                </div>}
            </> : <>
                {/* Full-width fade from the list into the composer */}
                <div className="absolute left-0 right-0 h-6 -top-6 bg-gradient-to-b from-transparent to-[var(--bg-primary)] pointer-events-none z-sticky" />
                {showScrollToBottom && (scrollButton
                    ? <ChatScrollToBottomButton show={scrollButton.show} streamingHere={streaming} unreadCount={scrollButton.unreadCount ?? 0} onClick={scrollButton.onClick} />
                    : !messageList && <ChatScrollToBottomButton show={scroll.showScrollButton} streamingHere={streaming} unreadCount={scroll.unreadCount} onClick={() => scroll.scrollToBottom()} />)}
            </>}
            {(empty ? undefined : bottomBar ?? menu.selectionBar) ?? ((composerNode || contextNode) && <div className={`${COLUMN} z-sticky px-sm @lg/chat:px-lg @2xl/chat:px-2xl ${empty ? '' : contextNode ? 'relative' : 'relative pb-sm @lg/chat:pb-md'}`}>
                {composerNode}
                {contextNode}
            </div>)}
        </div>
        {marks}
        {overlay}
        {menu.menus}
    </div>;
}
