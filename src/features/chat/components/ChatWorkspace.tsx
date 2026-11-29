import { useLegacyChatEvents } from '../hooks/useLegacyChatEvents';
import { useExtensionChat } from '../hooks/useExtensionChat';
import type { ExtensionChatBinding } from '../../extensions/ExtensionChatWorkspace';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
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
const { ChevronDown, Copy, Trash2, X, WifiOff, ArrowLeftRight, Reply } = AnimatedIcons;
import { toast } from '../../../components/ui/toast';
import { MessageContextMenu } from '../../../components/ui/context-menu/MessageContextMenu';
import { GlobalChatContextMenu } from '../../../components/ui/context-menu/GlobalChatContextMenu';
import { DynamicGreeting } from './DynamicGreeting';
import { ChatInput } from './ChatInput';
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
import { useChatProjectsStore, PROJECTS_ENABLED } from '../../../store/chat/useChatProjectsStore';
import { ProjectWorkspacePane } from '../../projects/ProjectWorkspacePane';
import { ProjectIcon } from '../../projects/ProjectIcons';
import { CreateProjectDialog } from '../../projects/CreateProjectDialog';
import { ChatTopBar } from './ChatTopBar';

/**
 * Empty-chat heading in private mode, in place of the normal greeting, so the mode is clear before the first
 * message (Claude, Gemini and Qwen show a "temporary chat" heading the same way). It only states what the App
 * does: a private chat is not written to the chat list or history.
 */
const PrivateGreeting: React.FC = () => (
    <div className="flex flex-col items-center text-center gap-2 mb-6 @lg/chat:mb-8 px-4 select-none">
        <div className="w-11 h-11 rounded-full border border-dashed border-[var(--text-muted)] flex items-center justify-center text-[var(--text-primary)]">
            <AnimatedIcons.Ghost className="w-5 h-5" size={20} />
        </div>
        <h2 className="text-xl @lg/chat:text-2xl font-semibold text-[var(--text-primary)]">Private chat</h2>
        <p className="max-w-md text-xs @lg/chat:text-sm text-[var(--text-muted)]">
            This chat is not saved to disk and does not appear in your chat list or history.
        </p>
    </div>
);

const PrivateModeToggleButton: React.FC<{
    isIncognito: boolean;
    onClick: () => void;
}> = ({ isIncognito, onClick }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <Tooltip
            title={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
            position="bottom-end"
        >
            <button
                type="button"
                aria-label={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
                onClick={onClick}
                onMouseEnter={triggerProps.onMouseEnter}
                onMouseLeave={triggerProps.onMouseLeave}
                className={`flex items-center justify-center w-8 h-8 rounded-full border transition-colors shadow-sm cursor-pointer ${
                    isIncognito
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-primary)] hover:border-[var(--text-primary)]'
                }`}
            >
                {/* Ghost = private chat (not saved), the usual sign for it; animated on hover */}
                <AnimatedIcons.Ghost ref={iconRef} className="w-4 h-4" size={16} />
            </button>
        </Tooltip>
    );
};

/** The chat side of a split never gets narrower than this; its contents switch to their compact form below 384px */
const CHAT_MIN_PX = 300;
/** The other side (editor, flow builder) keeps at least this much */
const WORKSPACE_MIN_PX = 320;
const EMPTY_MESSAGES: ChatMessage[] = [];

export function ChatWorkspace({ workspace, chatBinding }: { workspace?: React.ReactNode; chatBinding?: ExtensionChatBinding | null } = {}) {
    const isBoundChat = chatBinding !== undefined;
    const { splitPaneWidth, setSplitPaneWidth, splitReversed, toggleSplitReversed, activeChatData } = useLayoutStore();
    const {
        projects: chatProjectsMap,
        activeProjectId: activeChatProjectId,
        projectPaneOpen,
        setProjectPaneOpen,
    } = useChatProjectsStore();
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
    const memoryWorkspace = useProjectStore(state => state.projects[state.activeProjectId || '']?.rootPath);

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
    const privateNow = Boolean(activeSession?.isIncognito || isIncognito);
    const activeSessionId = isBoundChat ? activeSession?.id ?? null : mainSessionId;
    const messages = activeSession?.messages ?? EMPTY_MESSAGES;

    // Chat Project Workspace resolution (Left Chat + Right Project Workspace, or Full-Screen on Create / Empty Project)
    const activeChatProject = PROJECTS_ENABLED && !isBoundChat
        ? ((activeSession?.projectId && chatProjectsMap[activeSession.projectId])
            || (activeChatProjectId && chatProjectsMap[activeChatProjectId])
            || undefined)
        : undefined;
    const projectRightPane = !isBoundChat && workspace === undefined && activeChatProject && messages.length > 0 && projectPaneOpen
        ? <ProjectWorkspacePane mode="split" project={activeChatProject} />
        : undefined;
    const resolvedWorkspace = workspace ?? projectRightPane;
    // A view that brings its own pane (Automation) keeps its own split, so dragging there never opens the code
    // workspace in the plain chat later; the chat's code workspace and project pane use the shared split
    const [ownSplit, setOwnSplit] = useState(50);
    const ownsSplit = workspace !== undefined;
    const visibleSplitPaneWidth = ownsSplit ? ownSplit : resolvedWorkspace !== undefined
        ? (splitPaneWidth === 100 ? 50 : splitPaneWidth)
        // The code workspace is hidden for now: a saved split no longer opens it beside the chat
        : CODE_WORKSPACE_ENABLED ? splitPaneWidth : 100;
    const setSplit = ownsSplit ? setOwnSplit : setSplitPaneWidth;

    const [inputValue, setInputValue] = useState('');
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
        const handleNewChat = () => {
            stopIfPrivate();
            useChatProjectsStore.getState().closeProject();
            switchSession(null);
            setIsIncognito(false);
        };
        const handleNewPrivateChat = () => {
            stopIfPrivate();
            useChatProjectsStore.getState().closeProject();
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
        if (!activeSessionId) return;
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
            if ((activeSession?.isIncognito || isIncognito) && activeSessionId) {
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
        inputValue, setInputValue, replyingTo, setReplyingTo, isIncognito, messages, telemetry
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

    // The "New project" modal opens over whatever the main chat shows (store: isCreatingProject)
    const createProjectDialog = PROJECTS_ENABLED && !isBoundChat && workspace === undefined ? <CreateProjectDialog /> : null;

    if (!isBoundChat && workspace === undefined && activeChatProject && messages.length === 0) {
        return (
            <>
            {createProjectDialog}
            <ProjectWorkspacePane
                mode="full"
                project={activeChatProject}
                composerSlot={
                    <ChatInput
                        previewOptionsRef={previewOptionsRef}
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
                    />
                }
            />
            </>
        );
    }

    return (
        <>
        {createProjectDialog}
        <div ref={containerRef} className={`flex-1 flex overflow-hidden relative ${splitReversed ? 'flex-row-reverse' : 'flex-row'}`}>

            <div
                style={{ width: `${visibleSplitPaneWidth}%`, minWidth: visibleSplitPaneWidth < 100 ? CHAT_MIN_PX : undefined }}
                className="@container/chat h-full flex flex-col bg-[var(--bg-primary)] overflow-hidden relative"
            >
                {!isBoundChat && activeChatProject && messages.length > 0 && !projectPaneOpen && workspace === undefined && (
                    <div className="absolute top-3 right-4 z-30">
                        <button
                            type="button"
                            onClick={() => setProjectPaneOpen(true)}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-secondary)]/90 backdrop-blur-md border border-[var(--border-color)] hover:border-[var(--accent-color)]/50 text-xs font-bold text-[var(--text-primary)] shadow-md transition-colors cursor-pointer"
                            title="Open Project Workspace"
                        >
                            <ProjectIcon name={activeChatProject.iconName} className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                            <span className="truncate max-w-[160px]">{activeChatProject.name}</span>
                        </button>
                    </div>
                )}
                {!isBoundChat && messages.length === 0 && (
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
                {!isBoundChat && <ChatTopBar onSelectMessages={() => setIsSelectionMode(true)} />}
                {!isBoundChat && <AiMemoryPanel open={memoryOpen} onClose={() => setMemoryOpen(false)} chatId={activeSessionId}
                    workspacePath={memoryWorkspace} privateChat={Boolean(activeSession?.isIncognito || isIncognito)} />}
                {!isBoundChat && <ConversationMemoryPanel open={conversationMemoryOpen} onClose={() => setConversationMemoryOpen(false)}
                    chatId={activeSessionId} privateChat={Boolean(activeSession?.isIncognito || isIncognito)}
                    onOpenContextDiagnostics={() => { setConversationMemoryOpen(false); setContextDetailsOpen(true); }} />}
                {!isBoundChat && <ContextDetailsPanel open={contextDetailsOpen} onClose={() => setContextDetailsOpen(false)}
                    chatId={activeSessionId} privateChat={Boolean(activeSession?.isIncognito || isIncognito)}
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
                            <ChatInput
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
                                isFloating={true}
                                isStreaming={streamingHere}
                                onStopStreaming={handleStopStreaming}
                                isPrivate={privateNow}
                            />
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
                                onScroll={handleScroll}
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
                                                                    onRetry={isBoundChat || !isLatestMessage ? undefined : handleRetryMessage}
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
                            <AnimatePresence>
                                {showScrollButton && (
                                    <motion.button
                                        initial={{ opacity: 0, y: 10, scale: 0.8 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.8 }}
                                        onClick={() => scrollToBottom()}
                                        title={streamingHere ? 'The answer is still being written below' : 'Go to the latest message'}
                                        // Fixed 36px circle: with only padding, the animated icon's own box made it an oval
                                        className="group absolute right-6 -top-12 z-50 w-9 h-9 flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full shadow-[var(--popup-shadow)] border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                                        style={{ borderStyle: 'var(--border-style)' }}
                                    >
                                        {/* While the answer is written below, the chat's bouncing dots say so; pointing at it shows the arrow */}
                                        {streamingHere && <span className="flex h-5 w-5 items-center justify-center group-hover:hidden"><TypingDots size="w-1 h-1" className="gap-0.5" /></span>}
                                        <ChevronDown size={18} className={streamingHere ? 'hidden group-hover:block' : undefined} />
                                        {unreadCount > 0 && (
                                            <span
                                                className="absolute -top-1 -right-1 bg-[var(--accent-color)] text-white text-px-10 font-bold min-w-[1.25rem] h-5 px-1 flex items-center justify-center rounded-full shadow-md pointer-events-none select-none"
                                                style={{ color: 'var(--accent-contrast, #ffffff)' }}
                                            >
                                                {unreadCount > 99 ? '99+' : unreadCount}
                                            </span>
                                        )}
                                    </motion.button>
                                )}
                            </AnimatePresence>
                            {isSelectionMode ? (
                                <div className="flex-shrink-0 bg-[var(--bg-primary)] border border-[var(--border-color)] p-3 mx-2 mb-2 rounded-2xl flex items-center justify-between shadow-lg">
                                    <div className="flex items-center gap-3">
                                        <button
                                            onClick={() => { setIsSelectionMode(false); setSelectedMessageIndices([]); }}
                                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-md hover:bg-[var(--bg-secondary)]"
                                        >
                                            <X size={20} />
                                        </button>
                                        <span className="text-[var(--text-primary)] font-bold text-sm">{selectedMessageIndices.length} Selected</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                if (selectedMessageIndices.length === 0) return;
                                                const textToCopy = selectedMessageIndices.sort((a, b) => a - b).map(i => messages[i].text).join('\n\n');
                                                navigator.clipboard.writeText(textToCopy);
                                                setIsSelectionMode(false);
                                                setSelectedMessageIndices([]);
                                            }}
                                            disabled={selectedMessageIndices.length === 0}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors font-medium text-sm disabled:opacity-50"
                                        >
                                            <Copy size={16} /> Copy
                                        </button>
                                        <button
                                            onClick={() => {
                                                if (selectedMessageIndices.length === 0) return;
                                                if (activeSessionId) {
                                                    // Delete them from highest index to lowest so indices don't shift
                                                    [...selectedMessageIndices].sort((a, b) => b - a).forEach(i => {
                                                        deleteMessage(activeSessionId, i);
                                                    });
                                                }
                                                setIsSelectionMode(false);
                                                setSelectedMessageIndices([]);
                                            }}
                                            disabled={selectedMessageIndices.length === 0}
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors font-medium text-sm disabled:opacity-50"
                                        >
                                            <Trash2 size={16} /> Delete
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <motion.div layout layoutId="chat-input-wrapper" className="relative w-full max-w-2xl @4xl/chat:max-w-3xl @7xl/chat:max-w-4xl mx-auto z-10 px-2 @lg/chat:px-4 @2xl/chat:px-8">
                                    <ChatInput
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
                                    />
                                    <LiveTelemetryBar
                                        breakdown={breakdown}
                                        liveStats={liveStats}
                                        onCompact={!isBoundChat && activeSessionId && !streamingHere ? () => compactSession(activeSessionId, false) : undefined}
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

                {/* Menu for selected answer text. Same look as the message menu (MessageContextMenu): panel colour,
                    blur, rounded corners, and animated icons that play on hover. */}
                {selectionMenu && (
                    <div
                        className="fixed z-[100] flex items-center gap-0.5 p-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/95 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] -translate-x-1/2 -translate-y-full select-none"
                        style={{ left: selectionMenu.x, top: selectionMenu.y - 10, borderStyle: 'var(--border-style)' }}
                        onMouseDown={(e) => e.stopPropagation()} // Prevent closing immediately when clicking inside
                    >
                        {[
                            { label: 'Copy', icon: Copy, run: () => navigator.clipboard.writeText(selectionMenu.text) },
                            { label: 'Reply', icon: Reply, run: () => setReplyingTo({ text: selectionMenu.text, messageIndex: selectionMenu.messageIndex, type: 'selection' }) },
                        ].map(({ label, icon: Icon, run }) => (
                            <button
                                key={label}
                                type="button"
                                className="group flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-px-13 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    run();
                                    setSelectionMenu(null);
                                    // The action is done, so the selection goes away (owner, 2026-11-29)
                                    window.getSelection()?.removeAllRanges();
                                }}
                            >
                                <Icon size={15} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                                {label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {visibleSplitPaneWidth < 100 && (
                <>
                    <ResizableDivider
                        onMouseDown={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        centerAction={{
                            icon: <ArrowLeftRight className="w-3.5 h-3.5" />,
                            tooltip: splitReversed ? "Swap Layout (Chat on Left)" : "Swap Layout (Chat on Right)",
                            onClick: () => toggleSplitReversed()
                        }}
                    />

                    <div
                        style={{ width: `${100 - visibleSplitPaneWidth}%`, minWidth: WORKSPACE_MIN_PX }}
                        className="h-full flex flex-col bg-[var(--bg-secondary)] overflow-hidden"
                    >
                        {resolvedWorkspace ?? <WorkspaceEditorPane />}
                    </div>
                </>
            )}

            {msgMenu?.isOpen && (
                <MessageContextMenu
                    x={msgMenu.x}
                    y={msgMenu.y}
                    isOpen={msgMenu.isOpen}
                    isPinned={msgMenu.isPinned}
                    isStarred={msgMenu.isStarred}
                    canEdit={!streamingHere && messages[msgMenu.messageIndex]?.sender === 'user'
                        && !messages.slice(msgMenu.messageIndex + 1).some(message => message.sender === 'user')}
                    onClose={() => setMsgMenu(null)}
                    onAction={(act) => handleMessageAction(act, msgMenu.messageIndex)}
                    onReact={(emoji) => handleMessageReact(emoji, msgMenu.messageIndex)}
                />
            )}

            {!isBoundChat && activeSessionId && messages.length > 0 && globalMenu?.isOpen && (
                <GlobalChatContextMenu
                    x={globalMenu.x}
                    y={globalMenu.y}
                    isOpen={globalMenu.isOpen}
                    onClose={() => setGlobalMenu(null)}
                    onAction={handleGlobalAction}
                    isArchived={Boolean(activeSession?.archived)}
                    isPrivateChat={Boolean(activeSession?.isIncognito || isIncognito)}
                />
            )}
        </div>
        </>
    );
}
