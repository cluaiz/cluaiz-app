import { useLegacyChatEvents } from '../hooks/useLegacyChatEvents';
import { useExtensionChat } from '../hooks/useExtensionChat';
import type { ExtensionChatBinding } from '../../extensions/ExtensionChatWorkspace';
import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { currentChatPrefs } from '../../../store/chat/useChatPrefsStore';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useThemeStore } from '../../../store/ui/useThemeStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useChatStore } from '../../../store/chat/useChatStore';
import type { ChatMessage } from '../../../store/chat/types';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { TypingDots } from '../../../components/ui/TypingDots';
import * as Icons from '../../../components/animate-ui/icons';
import { useIconHover } from '../../../components/animate-ui/icons';
import { Button } from '../../../components/ui/Button';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';
const { ChevronDown, WifiOff, ArrowLeftRight } = AnimatedIcons;
import { toast } from '../../../components/ui/toast';
import { DynamicGreeting } from './DynamicGreeting';
import { ChatInput } from './ChatInput';
import { ChatScrollToBottomButton, PrivateGreeting, PrivateModeToggleButton } from './ChatPrivateBanner';
import { ChatContextMenus, ChatMessageSelectionBar, TextSelectionPopover } from './ChatSelectionAndMenus';
import { ChatSplitSidePane } from './ChatSplitSidePane';
import { isProfileViewer, useProfileAccess } from '../../profile/ProfileAccessState';
import { MessageBubble } from './MessageBubble';
import { ChatScrollbarMinimap } from './ChatScrollbarMinimap';
import { DateRange } from '../../../components/ui/dropdown/CalendarDropdown';
import { useChatScroll } from '../hooks/useChatScroll';
import { motion, AnimatePresence } from 'framer-motion';
import { useScrollReveal } from '../../../hooks/useScrollReveal';
import { Tooltip } from '../../../components/ui/tooltip';
import { LiveTelemetryBar } from './LiveTelemetryBar';
import { CompactionCard } from './CompactionCard';
import { AUTO_COMPACT_PERCENT, MIN_AUTO_COMPACT, MIN_MANUAL_COMPACT, compactSession, messagesSinceCompaction } from '../utils/compactChat';
import { chatRequestModel, isProviderModel, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useChatTelemetry } from '../hooks/useChatTelemetry';
import { WorkspaceEditorPane, CODE_WORKSPACE_ENABLED } from '../../workspace';
import { ResizableDivider } from '../../../components/ui/ResizableDivider';
import { useChatSend } from '../hooks/useChatSend';
import { cluaizEngine } from '../../../core/engine';
import { PersistentAudioDeck } from '../../../components/ui/PersistentAudioPlayer';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import { AiMemoryPanel } from './AiMemoryPanel';
import { ConversationMemoryPanel } from './ConversationMemoryPanel';
import { ContextDetailsPanel } from './ContextDetailsPanel';
import { useProjectStore } from '../../../store/workspace/useProjectStore';
import { useSystemEventsStore } from '../../../store/engine/useSystemEventsStore';
import { chatLoadLabel } from '../utils/chatLoadLabel';
import { ChatTopBar } from './ChatTopBar';

/** The chat side of a split never gets narrower than this; its contents switch to their compact form below 384px */
const CHAT_MIN_PX = 300;
/** The other side (editor, flow builder) keeps at least this much */
const WORKSPACE_MIN_PX = 320;
const SPLIT_DIVIDER_PX = 8;
const EMPTY_MESSAGES: ChatMessage[] = [];

export function ChatWorkspace({ workspace, chatBinding, projectChat, projectFiles, projectRoot }: {
    workspace?: React.ReactNode;
    chatBinding?: ExtensionChatBinding | null;
    projectChat?: boolean;
    projectFiles?: React.ReactNode;
    projectRoot?: string;
} = {}) {
    const isBoundChat = chatBinding !== undefined;
    const { splitPaneWidth, setSplitPaneWidth, splitReversed: defaultSplitReversed, toggleSplitReversed, activeChatData } = useLayoutStore();
    const activeAudioDeck = useSpeechHighlightStore((s) => s.activeDeck);
    const closeAudioDeck = useSpeechHighlightStore((s) => s.closeDeck);
    const [isDragging, setIsDragging] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [activeFilter, setActiveFilter] = useState('All');
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    // "Save chat history" off in Settings → Chats & History: new chats start in Private Mode
    const [isIncognito, setIsIncognito] = useState(() => !currentChatPrefs().saveHistory);
    const [memoryOpen, setMemoryOpen] = useState(false);
    const [conversationMemoryOpen, setConversationMemoryOpen] = useState(false);
    const [contextDetailsOpen, setContextDetailsOpen] = useState(false);
    const previewOptionsRef = useRef<(() => import('../../../core/engine').SendChatOptions) | null>(null);
    const ideRoot = useProjectStore(state => state.projects[state.activeProjectId || '']?.rootPath);
    const memoryWorkspace = projectChat ? projectRoot : ideRoot;

    const {
        activeSessionId: mainSessionId,
        sessions,
        switchSession,
        deleteSession,
        updateSession,
        updateMessage,
        deleteMessage
    } = useChatStore();

    // The active session's messages
    const requestedSessionId = isBoundChat ? chatBinding?.handle.id ?? null : mainSessionId;
    const candidate = requestedSessionId ? sessions[requestedSessionId] : null;
    const activeSession = isBoundChat && candidate?.extensionId !== chatBinding?.sdk.identity.id ? null : candidate;
    /** Private chat on (new chat toggle) or the open chat was started private: drives the private look */
    const activeSessionId = isBoundChat ? activeSession?.id ?? null : mainSessionId;
    const messages = activeSession?.messages ?? EMPTY_MESSAGES;
    const draftOrg = useChatStore(state => state.draftOrgId);
    const accessPending = useProfileAccess(state => state.identityPending);
    const readOnly = useProfileAccess(state => state.identityPending || isProfileViewer(state.identity, activeSession?.orgId ?? draftOrg));
    const accessLabel = accessPending ? 'Checking chat access…' : 'Viewer access · Read only';

    // Chat Project Workspace resolution (Left Chat + Right Project Workspace, or Full-Screen on Create / Empty Project)
    const privateNow = activeSession ? Boolean(activeSession.isIncognito) : isIncognito;
    const hasProjectFiles = projectFiles !== undefined;
    const resolvedWorkspace = projectFiles ?? workspace;
    const [availableWidth, setAvailableWidth] = useState(0);
    const [showProjectFiles, setShowProjectFiles] = useState<boolean | null>(null);
    const [projectFilesOnLeft, setProjectFilesOnLeft] = useState(false);
    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!hasProjectFiles || !container) return;
        const measure = () => setAvailableWidth(container.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(container);
        return () => observer.disconnect();
    }, [hasProjectFiles]);
    const projectSplitWidth = availableWidth - SPLIT_DIVIDER_PX;
    const canSplitProject = projectSplitWidth >= CHAT_MIN_PX + WORKSPACE_MIN_PX;
    const projectFilesOpen = hasProjectFiles && (showProjectFiles ?? canSplitProject);
    const overlayProjectFiles = projectFilesOpen && !canSplitProject;
    const splitReversed = hasProjectFiles ? projectFilesOnLeft : defaultSplitReversed;
    const [ownSplit, setOwnSplit] = useState(hasProjectFiles ? 60 : 50);
    const ownsSplit = hasProjectFiles || workspace !== undefined;
    const visibleSplitPaneWidth = hasProjectFiles
        ? projectFilesOpen && canSplitProject
            ? Math.min(100 - WORKSPACE_MIN_PX / projectSplitWidth * 100, Math.max(CHAT_MIN_PX / projectSplitWidth * 100, ownSplit))
            : 100
        : ownsSplit ? ownSplit : CODE_WORKSPACE_ENABLED && !projectChat ? splitPaneWidth : 100;
    const setSplit = ownsSplit ? setOwnSplit : setSplitPaneWidth;

    const [inputValue, setInputValue] = useState('');
    const [composerVersion, setComposerVersion] = useState(0);
    const permissions = useEngineStore((state) => state.permissions);
    // The model the chat really runs on: a chosen provider (cloud) model, else the Engine's chat model. Before,
    // the Engine's local model was asked for even when a cloud model answered, so a Gemini chat showed the local
    // model's loaded 16k and "Safe VRAM" (owner report, 2026-11-29)
    const chosenProviderModel = useProvidersStore(state => state.chatModel);
    const providerList = useProvidersStore(state => state.providers);
    const providerCatalogueList = useProvidersStore(state => state.catalogue);
    const engineChatModel = permissions?.chat_models?.text;
    const contextModel = useMemo(
        () => chatRequestModel(engineChatModel) || 'default',
        [engineChatModel, chosenProviderModel, providerList, providerCatalogueList] // eslint-disable-line react-hooks/exhaustive-deps
    );
    const contextModelInfo = useMemo(() => {
        if (contextModel === 'default') return null;
        const cloud = isProviderModel(contextModel, providerList);
        const listed = cloud && providerList.some(provider => provider.models.some(model => model.model === contextModel && Boolean(model.context)));
        return { label: cloud ? contextModel.slice(contextModel.indexOf('/') + 1) : contextModel, cloud, listedContext: listed };
    }, [contextModel, providerList]);
    const fetchStatus = useEngineStore((state) => state.fetchStatus);
    const initEngineSettings = useEngineStore((state) => state.initEngineSettings);
    const isEngineOnline = Boolean(permissions);
    const hasToastedOfflineRef = useRef(false);

    useEffect(() => {
        initEngineSettings();
    }, [initEngineSettings]);

    useEffect(() => {
        if (!isEngineOnline && fetchStatus === 'error' && !hasToastedOfflineRef.current) {
            hasToastedOfflineRef.current = true;
            toast.error('Cluaiz Engine is Offline');
        }
    }, [isEngineOnline, fetchStatus]);

    const telemetry = useChatTelemetry();
    const {
        breakdown,
        liveStats,
        fetchContextTelemetry,
        syncSessionTokens,
        endStreaming,
    } = telemetry;

    useEffect(() => {
        if (isBoundChat && !activeSessionId) return;
        // A new model or chat starts a fresh count, so the chat's messages are counted again once it is read
        // (before, the panel showed 0 message tokens after switching models until the next message)
        void fetchContextTelemetry(contextModel, activeSessionId || 'default').then(() => {
            const current = activeSessionId ? useChatStore.getState().sessions[activeSessionId]?.messages : undefined;
            if (current?.length) syncSessionTokens(current);
        });
    }, [activeSessionId, contextModel, fetchContextTelemetry, isBoundChat]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (isBoundChat) return;
        // Opening a new chat leaves a normal chat answering in the background; a private one stops
        const stopIfPrivate = () => {
            const { streamingSessionId, sessions: all } = useChatStore.getState();
            if (streamingSessionId && all[streamingSessionId]?.isIncognito) {
                cluaizEngine.stop().catch(console.warn);
            }
        };
        const handleNewChat = (event: Event) => {
            stopIfPrivate();
            const detail = (event as CustomEvent<{ projectId?: string | null; orgId?: string }>).detail;
            void switchSession(null, true, detail?.projectId ?? undefined, detail?.orgId);
            setInputValue('');
            setReplyingTo(null);
            setEditing(null);
            setComposerVersion(version => version + 1);
            setIsIncognito(false);
        };
        const handleNewPrivateChat = () => {
            stopIfPrivate();
            switchSession(null);
            setIsIncognito(true);
        };
        document.addEventListener('start-new-chat', handleNewChat);
        document.addEventListener('start-new-private-chat', handleNewPrivateChat);
        return () => {
            document.removeEventListener('start-new-chat', handleNewChat);
            document.removeEventListener('start-new-private-chat', handleNewPrivateChat);
        };
    }, [switchSession, isBoundChat]);

    const [msgMenu, setMsgMenu] = useState<{
        x: number;
        y: number;
        isOpen: boolean;
        messageIndex: number;
        isPinned: boolean;
        isStarred: boolean;
    } | null>(null);

    const [globalMenu, setGlobalMenu] = useState<{
        x: number;
        y: number;
        isOpen: boolean;
    } | null>(null);

    const [selectionMenu, setSelectionMenu] = useState<{
        x: number;
        y: number;
        text: string;
        messageIndex: number;
    } | null>(null);

    /** Your last message being edited in the input: on send it and the answer after it are replaced */
    const [editing, setEditing] = useState<{ text: string; messageIndex: number } | null>(null);
    const [replyingTo, setReplyingTo] = useState<{ text: string, messageIndex: number, type?: 'message' | 'selection' } | null>(null);

    const [unhighlightMenu, setUnhighlightMenu] = useState<{
        x: number;
        y: number;
        text: string;
        messageIndex: number;
    } | null>(null);

    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedMessageIndices, setSelectedMessageIndices] = useState<number[]>([]);
    useEffect(() => {
        if (!isBoundChat) return;
        setInputValue(''); setReplyingTo(null); setSelectedMessageIndices([]); setIsSelectionMode(false);
        setMsgMenu(null); setSelectionMenu(null); setUnhighlightMenu(null);
    }, [isBoundChat, activeSessionId]);

    useEffect(() => {
        const handleClickOutside = () => {
            if (selectionMenu) setSelectionMenu(null);
            if (unhighlightMenu) setUnhighlightMenu(null);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [selectionMenu]);

    const handleMessageContextMenu = useCallback((e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        const msg = messages[index];
        setMsgMenu({
            x: e.clientX,
            y: e.clientY,
            isOpen: true,
            messageIndex: index,
            isPinned: !!msg.pinned,
            isStarred: !!msg.isStarred
        });
    }, [messages]);

    const handleToggleSelect = useCallback((currentIndex: number) => {
        setSelectedMessageIndices(prev =>
            prev.includes(currentIndex)
                ? prev.filter(i => i !== currentIndex)
                : [...prev, currentIndex]
        );
    }, []);

    const handleMessageAction = (action: string, index: number) => {
        if (readOnly && action !== 'copy' && action !== 'select') return;
        if (!activeSessionId) return;

        if (action === 'delete') {
            deleteMessage(activeSessionId, index);
        } else if (action === 'pin') {
            const msg = messages[index];
            if (!msg.pinned && messages.filter(m => m.pinned).length >= 10) {
                alert('You can only pin up to 10 messages.');
            } else {
                updateMessage(activeSessionId, index, (m) => ({ ...m, pinned: !m.pinned }));
            }
        } else if (action === 'star') {
            updateMessage(activeSessionId, index, (m) => ({ ...m, isStarred: !m.isStarred }));
        } else if (action === 'copy') {
            navigator.clipboard.writeText(messages[index].text);
        } else if (action === 'reply') {
            setReplyingTo({ text: messages[index].text, messageIndex: index, type: 'message' });
        } else if (action === 'select') {
            setIsSelectionMode(true);
            setSelectedMessageIndices([index]);
        } else if (action === 'edit') {
            // The last message of yours goes back into the input; the chat stays as it is until the edit is sent
            setReplyingTo(null);
            setEditing({ text: messages[index].text, messageIndex: index });
        }
        setMsgMenu(null);
    };

    const handleMessageReact = (emoji: string, index: number) => {
        if (!activeSessionId || readOnly) return;
        updateMessage(activeSessionId, index, (m) => {
            const currentReactions = m.reactions || [];
            // Single reaction rule: Clicking same emoji toggles off, clicking different emoji replaces it
            const newReactions = currentReactions.includes(emoji) ? [] : [emoji];
            return { ...m, reactions: newReactions };
        });
    };

    const handleMessageHighlight = (index: number, text: string) => {
        if (!activeSessionId) return;
        updateMessage(activeSessionId, index, (m) => {
            const currentHighlights = m.highlights || [];
            if (!currentHighlights.includes(text)) {
                return { ...m, highlights: [...currentHighlights, text] };
            }
            return m;
        });
        setSelectionMenu(null);
        window.getSelection()?.removeAllRanges();
    };

    const handleMessageRemoveHighlight = (index: number, text: string) => {
        if (!activeSessionId) return;
        updateMessage(activeSessionId, index, (m) => {
            const currentHighlights = m.highlights || [];
            return { ...m, highlights: currentHighlights.filter(h => h !== text) };
        });
        setUnhighlightMenu(null);
    };

    const handleGlobalContextMenu = (e: React.MouseEvent) => {
        if (isBoundChat || !activeSessionId || messages.length === 0) return;
        e.preventDefault();
        setGlobalMenu({
            x: e.clientX,
            y: e.clientY,
            isOpen: true
        });
    };

    const handleGlobalAction = async (action: string) => {
        if (action === 'ai_memory') {
            setMemoryOpen(true);
            return;
        }
        if (action === 'conversation_memory') {
            setConversationMemoryOpen(true);
            return;
        }
        if (action === 'context_diagnostics') {
            setContextDetailsOpen(true);
            return;
        }
        if (action === 'archive') {
            if (!activeSessionId || !activeSession || activeSession.isIncognito) return;
            const nextArchived = !activeSession.archived;
            updateSession(activeSessionId, s => ({ ...s, archived: nextArchived }));
            toast.success(nextArchived ? 'Chat archived' : 'Chat unarchived');
            if (nextArchived) {
                await switchSession(null);
            }
            return;
        }
        if (action === 'close') {
            if (privateNow && activeSessionId) {
                try { await cluaizEngine.stop(); } catch {}
                if (!await deleteSession(activeSessionId)) return;
            }
            await switchSession(null);
        }
    };

    const [activeTab, setActiveTab] = useState<'editor' | 'pdf'>('editor');
    const [codeContent, setCodeContent] = useState(`// Neural Core Sandbox v1.0.0
import { initializeAgent } from '@cluaizd/agent';
import { db } from '@cluaizd/db';

async function main() {
    const agent = await initializeAgent({
        model: "qwen3.5:4b",
        temperature: 0.2,
        maxTokens: 2048
    });

    console.log("Agent online. Awaiting directive...");
    await agent.execute("sandbox_init");
}

main().catch(console.error);`);

    const { launchOnStartup } = useEngineStore();

    useLegacyChatEvents(!isBoundChat, launchOnStartup, telemetry);

    // The engine may be answering another chat in the background: streaming UI only for its own chat
    const streamingSessionId = useChatStore(s => s.streamingSessionId);
    const boundChat = useExtensionChat(chatBinding ?? undefined, telemetry,
        () => { setInputValue(''); setReplyingTo(null); }, inputValue, replyingTo?.text);
    const streamingHere = (isBoundChat ? boundChat.running : liveStats.isStreaming) && streamingSessionId === activeSessionId;
    // The stream already updates the live token count. Recount the transcript outside the stream.
    useEffect(() => {
        if (!streamingHere && messages.length > 0) syncSessionTokens(messages);
    }, [messages, streamingHere, syncSessionTokens]);

    // Like Claude Code: once an answer leaves the context AUTO_COMPACT_PERCENT full, the chat is
    // compacted on its own; the card shows it in the chat
    useEffect(() => {
        if (isBoundChat || !activeSessionId || streamingHere || !breakdown) return;
        const limit = breakdown.total_context_limit || 0;
        const used = breakdown.total_active_tokens || 0;
        const percent = breakdown.active_percentage || (limit > 0 ? Math.round((used * 100) / limit) : 0);
        if (percent < AUTO_COMPACT_PERCENT) return;
        const sessionMessages = useChatStore.getState().sessions[activeSessionId]?.messages || [];
        if (messagesSinceCompaction(sessionMessages).length < MIN_AUTO_COMPACT) return;
        void compactSession(activeSessionId, true);
    }, [breakdown, streamingHere, activeSessionId, isBoundChat]);
    // A long reply can exceed the viewport; reveal on any overlap, without animating live text.
    const messageReveal = useScrollReveal({ amount: 'some', scale: 0.98, disabled: streamingHere || isSelectionMode });

    const { handleSendMessage: sendMainMessage, handleRetryMessage, processing } = useChatSend({
        inputValue, setInputValue, replyingTo, setReplyingTo, isIncognito: privateNow, messages, telemetry
    });
    const activeProcessingLabel = useSystemEventsStore(state => processing?.sessionId === activeSessionId && processing
        ? chatLoadLabel(processing.label, processing.loadingModel, state.activeLoad)
        : undefined);
    const sendEdited: typeof sendMainMessage = (...args) => {
        if (editing && activeSessionId) {
            const count = useChatStore.getState().sessions[activeSessionId]?.messages.length ?? 0;
            for (let at = count - 1; at >= editing.messageIndex; at--) deleteMessage(activeSessionId, at);
            setEditing(null);
        }
        return sendMainMessage(...args);
    };
    const handleSendMessage = isBoundChat ? boundChat.send : sendEdited;
    const handleStopStreaming = async () => {
        if (isBoundChat) { boundChat.stop(); return; }
        try {
            const { cluaizEngine } = await import('../../../core/engine');
            await cluaizEngine.stop();
        } catch (e) {
            console.warn('[ChatWorkspace] Error stopping engine stream:', e);
        }
        endStreaming();
    };

    const handleSkipThinking = useCallback(async () => {
        try {
            const { cluaizEngine } = await import('../../../core/engine');
            await cluaizEngine.skipThinking();
        } catch (e) {
            console.warn('[ChatWorkspace] Error skipping reasoning:', e);
        }
    }, []);

    const filteredMessages = useMemo(() => {
        let result = messages;
        if (dateRange?.from) {
            const from = new Date(dateRange.from);
            from.setHours(0, 0, 0, 0);
            const to = dateRange.to ? new Date(dateRange.to) : new Date(from);
            to.setHours(23, 59, 59, 999);

            result = result.filter(msg => {
                const msgDate = new Date(msg.date);
                return msgDate >= from && msgDate <= to;
            });
        }
        return result;
    }, [messages, dateRange]);

    const {
        viewportRef,
        bottomRef,
        unreadCount,
        showScrollButton,
        isHeaderVisible,
        handleScroll,
        scrollToBottom
    } = useChatScroll({ messages: filteredMessages, isStreaming: streamingHere });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDragging || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const relativeX = e.clientX - containerRect.left;
            const percentage = (relativeX / containerRect.width) * 100;

            const targetWidth = splitReversed ? 100 - percentage : percentage;
            // Neither side gets narrower than it can show: the chat keeps CHAT_MIN_PX, the other pane WORKSPACE_MIN_PX
            const low = (CHAT_MIN_PX / containerRect.width) * 100, high = 100 - (WORKSPACE_MIN_PX / containerRect.width) * 100;
            if (low <= high) setSplit(Math.min(high, Math.max(low, targetWidth)));
        };

        const handleMouseUp = () => {
            setIsDragging(false);
            document.body.style.cursor = 'default';
        };

        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = 'col-resize';
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, splitReversed, setSplit]);

    return (
        <>
        <div ref={containerRef} className={`flex-1 flex overflow-hidden relative ${splitReversed ? 'flex-row-reverse' : 'flex-row'}`}>

            <div
                style={{ width: `${visibleSplitPaneWidth}%`, minWidth: visibleSplitPaneWidth < 100 ? CHAT_MIN_PX : undefined }}
                className="@container/chat h-full flex flex-col bg-[var(--bg-primary)] overflow-hidden relative"
            >
                {!isBoundChat && !projectChat && messages.length === 0 && (
                    <div className="absolute top-4 right-4 z-40 flex items-center gap-2">
                        <PrivateModeToggleButton
                            isIncognito={isIncognito}
                            onClick={async () => {
                                if (isIncognito && activeSessionId) {
                                    try { await cluaizEngine.stop(); }
                                    catch (error) { toast.error(`Could not stop private chat: ${String(error)}`); return; }
                                    if (!await deleteSession(activeSessionId)) return;
                                    switchSession(null);
                                }
                                setIsIncognito(!isIncognito);
                            }}
                        />
                    </div>
                )}
                {!isBoundChat && <ChatTopBar readOnly={readOnly} projectChat={projectChat} onSelectMessages={() => setIsSelectionMode(true)}
                    projectPane={hasProjectFiles ? {
                        open: projectFilesOpen,
                        side: splitReversed ? 'left' : 'right',
                        toggle: () => setShowProjectFiles(!projectFilesOpen),
                    } : undefined} />}
                {!isBoundChat && <AiMemoryPanel open={memoryOpen} onClose={() => setMemoryOpen(false)} chatId={activeSessionId}
                    workspacePath={memoryWorkspace} privateChat={privateNow} />}
                {!isBoundChat && <ConversationMemoryPanel open={conversationMemoryOpen} onClose={() => setConversationMemoryOpen(false)}
                    chatId={activeSessionId} privateChat={privateNow}
                    onOpenContextDiagnostics={() => { setConversationMemoryOpen(false); setContextDetailsOpen(true); }} />}
                {!isBoundChat && <ContextDetailsPanel open={contextDetailsOpen} onClose={() => setContextDetailsOpen(false)}
                    chatId={activeSessionId} privateChat={privateNow}
                    messages={messages} draftText={inputValue} getRequestOptions={() => previewOptionsRef.current?.()} />}


                {isBoundChat && !activeSession ? <div className="flex-1 flex items-center justify-center text-[var(--text-secondary)]" role="status">Open a extension chat to begin.</div> : messages.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-2 @lg/chat:p-4 @2xl/chat:p-8 z-20 relative">

                        {privateNow ? <PrivateGreeting /> : <DynamicGreeting />}

                        {/* Background offline watermark when engine is not connected */}
                        {!isEngineOnline && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0">
                                <WifiOff className="w-56 h-56 @lg/chat:w-64 @lg/chat:h-64 text-[var(--text-secondary)] opacity-[0.08] stroke-[1]" />
                            </div>
                        )}
                        <motion.div layout layoutId="chat-input-wrapper" className="w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto z-10 px-2 @lg/chat:px-4 @2xl/chat:px-8">
                            {readOnly ? <p role="status" className="text-sm text-[var(--text-secondary)]">{accessLabel}</p> : <ChatInput
                                previewOptionsRef={!isBoundChat ? previewOptionsRef : undefined}
                                key={isBoundChat ? activeSessionId : composerVersion}
                                textOnly={isBoundChat}
                                inputValue={inputValue}
                                setInputValue={setInputValue}
                                handleSendMessage={handleSendMessage}
                                replyingTo={replyingTo}
                                setReplyingTo={setReplyingTo}
                                editing={isBoundChat ? null : editing}
                                onCancelEdit={() => setEditing(null)}
                                isFloating={true}
                                isStreaming={streamingHere}
                                onStopStreaming={handleStopStreaming}
                                isPrivate={privateNow}
                            />}
                        </motion.div>
                    </div>
                ) : (
                    <>
                        <div className="flex-1 relative overflow-hidden flex flex-col min-h-0">
                            {/* Pinned Top Audio Player Deck - Fixed Flush at the Very Top of Chat */}
                            <AnimatePresence>
                                {activeAudioDeck && (!isBoundChat || messages.some(message => message.id === activeAudioDeck.messageId)) && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                        transition={{ duration: 0.18, ease: 'easeOut' }}
                                        // z-40: above the chat header (z-30), so no part of the sound bar can be covered by it
                                        className="relative z-40 w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto px-4 @4xl/chat:px-0 pt-2 pb-1 flex-shrink-0"
                                    >
                                        <PersistentAudioDeck
                                            messageId={activeAudioDeck.messageId}
                                            text={activeAudioDeck.text}
                                            isStreamingAi={activeAudioDeck.isStreaming}
                                            autoStart
                                            onClose={closeAudioDeck}
                                        />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Full-width top smoke fade-out mask */}
                            {/* Short (24px) so it only softens the edge and never covers the first message */}
                            <div className="absolute top-0 left-0 right-0 h-6 bg-gradient-to-b from-[var(--bg-primary)] to-transparent pointer-events-none z-10" />

                            <div
                                className="flex-1 overflow-y-auto p-4 font-[family-name:var(--font-family)] text-px-13 leading-relaxed relative z-0 @4xl/chat:px-14"
                                style={{ fontFamily: 'var(--font-family)', backgroundColor: 'var(--bg-primary)' }}
                                onContextMenu={handleGlobalContextMenu}
                                ref={viewportRef}
                                onScroll={(event) => {
                                    handleScroll(event);
                                    if (event.currentTarget.scrollTop < 80 && activeSessionId && activeSession?.hasOlderMessages) {
                                        void useChatStore.getState().loadOlderMessages(activeSessionId).catch(console.error);
                                    }
                                }}
                            >
                                <div className="flex flex-col space-y-4 w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto pb-6">

                                    {(() => {
                                        let absoluteIndex = 0;
                                        const grouped = (filteredMessages || []).reduce((groups, msg) => {
                                            const safeDate = msg.date || (msg as any).timestamp || Date.now();
                                            const dateStr = new Date(safeDate).toDateString();
                                            if (!groups[dateStr]) groups[dateStr] = [];
                                            groups[dateStr].push(msg);
                                            return groups;
                                        }, {} as Record<string, typeof filteredMessages>);

                                        return Object.entries(grouped).map(([dateStr, groupMsgs]) => (
                                            <div key={dateStr} className="relative flex flex-col">

                                                <div className="flex flex-col gap-4">
                                                    {groupMsgs.map((msg) => {
                                                        const currentIndex = absoluteIndex++;
                                                        const isLatestMessage = currentIndex === messages.length - 1;
                                                        return (
                                                            <motion.div key={msg.id || currentIndex} {...messageReveal}>
                                                                {msg.compaction ? <CompactionCard compaction={msg.compaction} /> : <MessageBubble
                                                                    sessionId={activeSessionId ?? undefined}
                                                                    referenceRoot={memoryWorkspace}
                                                                    autoSpeech={!isBoundChat}
                                                                    msg={msg}
                                                                    index={currentIndex}
                                                                    handleMessageContextMenu={handleMessageContextMenu}
                                                                    onTextSelect={setSelectionMenu}
                                                                    onHighlightClick={setUnhighlightMenu}
                                                                    isSelectionMode={isSelectionMode}
                                                                    isSelected={selectedMessageIndices.includes(currentIndex)}
                                                                    onToggleSelect={() => handleToggleSelect(currentIndex)}
                                                                    onSkipThinking={isBoundChat ? undefined : handleSkipThinking}
                                                                    isStreaming={streamingHere && msg.id === messages[messages.length - 1]?.id}
                                                                    processingLabel={activeProcessingLabel}
                                                                    onRetry={readOnly || isBoundChat || !isLatestMessage ? undefined : handleRetryMessage}
                                                                />}
                                                            </motion.div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ));
                                    })()}
                                    <div ref={bottomRef} className="h-6 flex-shrink-0" />
                                </div>
                            </div>
                            <ChatScrollbarMinimap messages={messages} containerRef={viewportRef} sessionId={activeSessionId} />
                        </div>

                        <div className="relative">
                            {/* Full-width bottom fade-out shadow */}
                            <div className="absolute left-0 right-0 h-6 -top-6 bg-gradient-to-b from-transparent to-[var(--bg-primary)] pointer-events-none z-10" />
                            <ChatScrollToBottomButton
                                show={showScrollButton}
                                streamingHere={streamingHere}
                                unreadCount={unreadCount}
                                onClick={() => scrollToBottom()}
                            />
                            {isSelectionMode ? (
                                <ChatMessageSelectionBar
                                    selectedIndices={selectedMessageIndices}
                                    messages={messages}
                                    readOnly={readOnly}
                                    onClear={() => { setIsSelectionMode(false); setSelectedMessageIndices([]); }}
                                    onDeleteIndices={(indices) => {
                                        if (activeSessionId) indices.forEach(i => deleteMessage(activeSessionId, i));
                                    }}
                                />
                            ) : (
                                <motion.div layout layoutId="chat-input-wrapper" className="relative w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto z-10 px-2 @lg/chat:px-4 @2xl/chat:px-8">
                                    {readOnly ? <p role="status" className="pb-3 text-center text-sm text-[var(--text-secondary)]">{accessLabel}</p> : <ChatInput
                                        previewOptionsRef={!isBoundChat ? previewOptionsRef : undefined}
                                        key={isBoundChat ? activeSessionId : undefined}
                                        textOnly={isBoundChat}
                                        inputValue={inputValue}
                                        setInputValue={setInputValue}
                                        handleSendMessage={handleSendMessage}
                                        replyingTo={replyingTo}
                                        setReplyingTo={setReplyingTo}
                                        editing={isBoundChat ? null : editing}
                                        onCancelEdit={() => setEditing(null)}
                                        isStreaming={streamingHere}
                                        onStopStreaming={handleStopStreaming}
                                        isPrivate={privateNow}
                                    />}
                                    <LiveTelemetryBar
                                        breakdown={breakdown}
                                        liveStats={liveStats}
                                        onCompact={!readOnly && !isBoundChat && activeSessionId && !streamingHere ? () => compactSession(activeSessionId, false) : undefined}
                                        onInspectContext={!isBoundChat ? () => setContextDetailsOpen(true) : undefined}
                                        model={contextModelInfo}
                                        compact={{
                                            canCompact: messagesSinceCompaction(messages).length >= MIN_MANUAL_COMPACT,
                                            autoEligible: messagesSinceCompaction(messages).length >= MIN_AUTO_COMPACT,
                                        }}
                                    />
                                </motion.div>
                            )}
                        </div>
                    </>
                )}

                {selectionMenu && (
                    <TextSelectionPopover
                        selectionMenu={selectionMenu}
                        readOnly={readOnly}
                        onReply={setReplyingTo}
                        onClose={() => setSelectionMenu(null)}
                    />
                )}
            </div>

            <ChatSplitSidePane
                visibleSplitPaneWidth={visibleSplitPaneWidth}
                hasProjectFiles={hasProjectFiles}
                projectFilesOpen={projectFilesOpen}
                overlayProjectFiles={overlayProjectFiles}
                projectFiles={projectFiles}
                resolvedWorkspace={resolvedWorkspace}
                splitReversed={splitReversed}
                onStartDrag={() => setIsDragging(true)}
                onToggleSwap={() => hasProjectFiles ? setProjectFilesOnLeft(left => !left) : toggleSplitReversed()}
                onHideProjectFiles={() => setShowProjectFiles(false)}
            />

            <ChatContextMenus
                msgMenu={msgMenu}
                globalMenu={globalMenu}
                readOnly={readOnly}
                streamingHere={streamingHere}
                messages={messages}
                isBoundChat={isBoundChat}
                activeSessionId={activeSessionId}
                isArchived={Boolean(activeSession?.archived)}
                privateNow={privateNow}
                projectChat={projectChat}
                onCloseMsgMenu={() => setMsgMenu(null)}
                onMessageAction={handleMessageAction}
                onMessageReact={handleMessageReact}
                onCloseGlobalMenu={() => setGlobalMenu(null)}
                onGlobalAction={handleGlobalAction}
            />
        </div>
        </>
    );
}
