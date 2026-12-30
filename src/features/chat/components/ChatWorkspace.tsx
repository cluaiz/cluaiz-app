import { useLegacyChatEvents } from '../hooks/useLegacyChatEvents';
import { useExtensionChat } from '../hooks/useExtensionChat';
import type { ExtensionChatBinding } from '../../extensions/ExtensionChatWorkspace';
import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { currentChatPrefs } from '../../../store/chat/useChatPrefsStore';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useThemeStore } from '../../../store/ui/useThemeStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useChatStore } from '../../../store/chat/useChatStore';
import { useShownChats, writtenRow } from '../../../store/chat/listedChats';
import type { ChatMessage } from '../../../store/chat/types';
import { isStartRow, isTemporaryRow } from '../../../store/chat/temporaryRow';
import type { PrivateChatMode } from '../utils/chatRequest';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Dialog } from '@cluaiz/ui/overlay';
import { ChatSplitSidePane } from './ChatSplitSidePane';
import { accessAnswered, isProfileViewer, useProfileAccess } from '../../profile/ProfileAccessState';
import { isEngineOwner } from '../../../api/engine/profile/profile.api';
import { readProjectPreview } from '../../../components/connected/RichHoverCard';
import { MessageText, ThoughtText } from './GrowingMarkdown';
import { ArtifactChat, ArtifactHome } from '../../../components/connected/Artifact';
import { useArtifactStore } from '../../../store/chat/useArtifactStore';
import { useViewport } from '../../../core/viewport';
import { JobDrawer } from '../jobs/JobDrawer';
import { useCallSounds } from '../sounds/useCallSounds';
import { savedPictures, savePictures } from '../jobs/agentPictures';
import { StorageRulePanel } from '../../settings/ChatStorageSettings';
import { downloadFile } from '../../workspace/utils/zipExport';
import { deleteChatMessages } from '../utils/deleteChatMessages';
import { editedIndex, type MessageEdit } from '../utils/messageEdit';
import { chatFileName, chatToJson, chatToMarkdown } from '../utils/chatExport';
import { extractBaseName, getFileExtension } from '../../../utils/filePath';
import { toWindowMessage } from '../utils/toWindowMessage';
import { useChatComposerProps } from '../hooks/useChatComposerProps';
import { useChatPanels } from '../hooks/useChatPanels';
import { useChatHeaderProps } from '../hooks/useChatHeaderProps';
import { useChatSpeech } from '../hooks/useChatSpeech';
import { useVoiceSessionStore } from '../../../store/chat/useVoiceSessionStore';
import type { ChatWindowComposerHandle, ChatWindowMenuItem, ChatWindowMessage, MentionItem } from '@cluaiz/ui/chat';
import type { DateRange } from '@cluaiz/ui/select';
import { AUTO_COMPACT_PERCENT, MIN_AUTO_COMPACT, MIN_MANUAL_COMPACT, compactSession, messagesSinceCompaction } from '../utils/compactChat';
import { chatRequestModel, isProviderModel, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { formatTokensK, useChatTelemetry } from '../hooks/useChatTelemetry';
import { CODE_WORKSPACE_ENABLED } from '../../workspace';
import { useChatSend } from '../hooks/useChatSend';
import { cluaizEngine } from '../../../core/engine';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import { useProjectStore } from '../../../store/workspace/useProjectStore';
import { useBrowserStore } from '../../browser';
import { useSystemEventsStore } from '../../../store/engine/useSystemEventsStore';
import { chatLoadLabel } from '../utils/chatLoadLabel';
import { ChatAgentPictures, ChatWindow, isCallLive } from '@cluaiz/ui/chat';
import { withSubject, type ChatSubject } from '../utils/chatSubject';

/** The user message's Markdown: inherits the bubble's colour, compact paragraphs and lists. */
const USER_MARKDOWN = 'user-message-markdown w-full text-inherit leading-relaxed break-words [overflow-wrap:anywhere] max-w-full [&_*]:text-inherit [&_p]:text-inherit [&_p]:my-0 [&_strong]:text-inherit [&_strong]:font-bold [&_em]:text-inherit [&_ul]:text-inherit [&_ul]:my-xs [&_ul]:list-disc [&_ul]:pl-lg [&_ol]:text-inherit [&_ol]:my-xs [&_ol]:list-decimal [&_ol]:pl-lg [&_li]:text-inherit [&_blockquote]:border-l-2 [&_blockquote]:border-current [&_blockquote]:opacity-90 [&_blockquote]:my-xs [&_blockquote]:pl-sm [&_code]:bg-[var(--bg-primary)] [&_code]:text-inherit [&_code]:px-xs [&_code]:py-0.5 [&_code]:rounded-sm [&_pre]:bg-[var(--bg-primary)] [&_pre]:p-sm [&_pre]:rounded-md';
const HardDrive = Icons.Lucide.HardDrive;

/** The App's own "..." row goes before Delete chat. */
const insertBeforeDelete = (rows: ChatWindowMenuItem[], row: ChatWindowMenuItem) => {
    const at = rows.findIndex(r => !('separator' in r) && r.id === 'delete');
    return at < 0 ? [...rows, row] : [...rows.slice(0, at), row, ...rows.slice(at)];
};

/** The chat side of a split never gets narrower than this; its contents switch to their compact form below 384px */
const CHAT_MIN_PX = 300;
/** The other side (editor, flow builder) keeps at least this much */
const WORKSPACE_MIN_PX = 320;
const SPLIT_DIVIDER_PX = 8;
const EMPTY_MESSAGES: ChatMessage[] = [];

const codeDrafts = new Map<string, string>();

export function ChatWorkspace({ codeDraft, workspace, chatBinding, projectChat, projectFiles, projectRoot, slashItems, onSlashPick, subject, startCall, onCallStart, onCalling }: {
    codeDraft?: string;
    workspace?: React.ReactNode;
    chatBinding?: ExtensionChatBinding | null;
    projectChat?: boolean;
    projectFiles?: React.ReactNode;
    projectRoot?: string;
    /** The "/" list of the message box, and what a pick does */
    slashItems?: MentionItem[];
    onSlashPick?: (item: MentionItem, composer: ChatWindowComposerHandle | null) => void;
    /** What this chat is about, for a chat beside a page: it goes with each question and with a call */
    subject?: ChatSubject;
    /** Start a call as soon as the chat is open; `onCallStart` says that it was asked for */
    startCall?: boolean;
    onCallStart?: () => void;
    /** A call uses the microphone, or does no more */
    onCalling?: (calling: boolean) => void;
} = {}) {
    const isBoundChat = chatBinding !== undefined;
    const { splitPaneWidth, setSplitPaneWidth, splitReversed: defaultSplitReversed, toggleSplitReversed, workspaceMaximized, activeChatData } = useLayoutStore();
    const activeAudioDeck = useSpeechHighlightStore((s) => s.activeDeck);
    const closeAudioDeck = useSpeechHighlightStore((s) => s.closeDeck);
    const openAudioDeck = useSpeechHighlightStore((s) => s.openDeck);
    const canManageStorage = useProfileAccess(state => isEngineOwner(state.identity?.user.id));
    const [storageChatId, setStorageChatId] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [activeFilter, setActiveFilter] = useState('All');
    const [dateRange, setDateRange] = useState<DateRange | undefined>();
    // "Save chat history" off in Settings → Chats & History: new chats start in Private Mode
    const [isIncognito, setIsIncognito] = useState(() => !currentChatPrefs().saveHistory);
    const [privateMode, setPrivateMode] = useState<PrivateChatMode>('personalized');
    const previewOptionsRef = useRef<(() => import('../../../core/engine').SendChatOptions) | null>(null);
    const composerRef = useRef<ChatWindowComposerHandle>(null);
    const ideRoot = useProjectStore(state => state.projects[state.activeProjectId || '']?.rootPath);
    const memoryWorkspace = projectChat ? projectRoot : ideRoot;

    const mainSessionId = useChatStore(state => state.activeSessionId);
    const sessions = useShownChats();
    const saveErrors = useChatStore(state => state.saveErrors);
    const {
        switchSession,
        deleteSession,
        updateSession,
        updateMessage,
        deleteMessages,
        retrySaveMessages,
        clearSaveError
    } = useChatStore.getState();

    // The active session's messages
    const requestedSessionId = isBoundChat ? chatBinding?.handle.id ?? null : mainSessionId;
    const candidate = requestedSessionId ? sessions[requestedSessionId] : null;
    const activeSession = isBoundChat && candidate?.extensionId !== chatBinding?.sdk.identity.id ? null : candidate;
    /** Private chat on (new chat toggle) or the open chat was started private: drives the private look */
    const activeSessionId = isBoundChat ? activeSession?.id ?? null : mainSessionId;
    const messages = activeSession?.messages ?? EMPTY_MESSAGES;
    const draftOrg = useChatStore(state => state.draftOrgId);
    const org = activeSession?.orgId ?? draftOrg;
    const viewer = useProfileAccess(state => isProfileViewer(state.identity, org));
    // While the App asks who the user is, nothing in the chat changes. The message box stays, with its text and the cursor: Send waits for the answer
    const readOnly = useProfileAccess(state => state.identityPending) || viewer;

    // Chat Project Workspace resolution (Left Chat + Right Project Workspace, or Full-Screen on Create / Empty Project)
    const privateNow = activeSession ? Boolean(activeSession.isIncognito) : isIncognito;
    const privateModeNow: PrivateChatMode = activeSession?.isIncognito ? (activeSession.privateMode ?? 'personalized') : privateMode;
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
    const standaloneBrowserOpen = useBrowserStore(s => s.standaloneOpen && s.tabs.length > 0);
    // The code workspace sits beside the main chat only while it is open (Open Workspace, a project's IDE); a plain
    // chat is the chat alone, whatever split width was last used
    const ideOpen = useProjectStore(state => state.isWorkspaceOpen);
    const ownsSplit = hasProjectFiles || workspace !== undefined;
    // A page of an answer opens in the same pane; where that has another use, and on a phone, it opens in a dialog
    const artifactHome = useViewport() !== 'phone' && !ownsSplit && !projectChat ? activeSessionId : null;
    const artifactOpen = useArtifactStore(state => Boolean(artifactHome) && state.open?.chatId === artifactHome);
    const visibleSplitPaneWidth = hasProjectFiles
        ? projectFilesOpen && canSplitProject
            ? Math.min(100 - WORKSPACE_MIN_PX / projectSplitWidth * 100, Math.max(CHAT_MIN_PX / projectSplitWidth * 100, ownSplit))
            : 100
        : ownsSplit ? ownSplit : artifactOpen ? (splitPaneWidth >= 100 ? 50 : splitPaneWidth) : ((CODE_WORKSPACE_ENABLED && ideOpen) || standaloneBrowserOpen) && !projectChat ? (standaloneBrowserOpen && splitPaneWidth >= 100 ? 50 : splitPaneWidth) : 100;
    const setSplit = ownsSplit ? setOwnSplit : setSplitPaneWidth;
    const isSidePaneMaximized = workspaceMaximized && !ownsSplit && !projectChat && visibleSplitPaneWidth < 100;

    const [inputValue, setInputValue] = useState(() => (codeDraft ? codeDrafts.get(codeDraft) ?? '' : ''));
    useEffect(() => {
        if (!codeDraft) return;
        codeDrafts.set(codeDraft, inputValue);
    }, [codeDraft, inputValue]);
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
            composerRef.current?.clear();
            setIsIncognito(false);
            setPrivateMode('personalized');
        };
        const handleNewPrivateChat = () => {
            stopIfPrivate();
            switchSession(null);
            setIsIncognito(true);
            setPrivateMode('personalized');
        };
        document.addEventListener('start-new-chat', handleNewChat);
        document.addEventListener('start-new-private-chat', handleNewPrivateChat);
        return () => {
            document.removeEventListener('start-new-chat', handleNewChat);
            document.removeEventListener('start-new-private-chat', handleNewPrivateChat);
        };
    }, [switchSession, isBoundChat]);

    /** Your last message being edited in the input: on send it and the answer after it are replaced */
    const [editing, setEditing] = useState<MessageEdit | null>(null);
    // It belongs to its chat and ends when a newer message of yours is there
    const editingHere = editing && editedIndex(editing, activeSessionId, messages) >= 0 ? editing : null;
    useEffect(() => setEditing(null), [activeSessionId]);
    const [replyingTo, setReplyingTo] = useState<{ text: string, messageIndex: number, type?: 'message' } | null>(null);


    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedMessageIndices, setSelectedMessageIndices] = useState<number[]>([]);
    useEffect(() => {
        if (!isBoundChat) return;
        setInputValue(''); setReplyingTo(null); setSelectedMessageIndices([]); setIsSelectionMode(false);
    }, [isBoundChat, activeSessionId]);


    /** Deletes messages by their place in the list on the screen; an answer that is being written is stopped first */
    const deleteShown = (indices: number[]) => {
        if (activeSessionId && !readOnly) deleteChatMessages(activeSessionId, indices.flatMap(index => filteredMessages[index]?.id ?? []), isBoundChat ? boundChat.stop : answer => cluaizEngine.stop(answer));
    };

    /** The place in the whole chat of a message on the screen: a date filter leaves messages out */
    const placeOf = (shown: number) => messages.findIndex(message => message.id === filteredMessages[shown]?.id);

    // Copy and Select are done by the SDK ChatWindow itself; the store changes stay here
    const handleMessageAction = (action: string, shown: number) => {
        if (readOnly && action !== 'copy' && action !== 'select') return;
        const index = placeOf(shown);
        if (!activeSessionId || index < 0) return;

        if (action === 'delete') {
            deleteShown([shown]);
        } else if (action === 'pin') {
            const msg = messages[index];
            if (!msg.pinned && messages.filter(m => m.pinned).length >= 10) {
                alert('You can only pin up to 10 messages.');
            } else {
                updateMessage(activeSessionId, index, (m) => ({ ...m, pinned: !m.pinned }));
            }
        } else if (action === 'bookmark') {
            updateMessage(activeSessionId, index, (m) => ({ ...m, isBookmarked: !m.isBookmarked }));
        } else if (action === 'reply') {
            setReplyingTo({ text: messages[index].text, messageIndex: index, type: 'message' });
        } else if (action === 'edit') {
            // The last message of yours goes back into the input; the chat stays as it is until the edit is sent
            setReplyingTo(null);
            setEditing({ chatId: activeSessionId, messageId: messages[index].id, text: messages[index].text, messageIndex: index });
        }
    };

    const handleMessageReact = (emoji: string, shown: number) => {
        const index = placeOf(shown);
        if (!activeSessionId || readOnly || index < 0) return;
        updateMessage(activeSessionId, index, (m) => {
            const currentReactions = m.reactions || [];
            // Single reaction rule: Clicking same emoji toggles off, clicking different emoji replaces it
            const newReactions = currentReactions.includes(emoji) ? [] : [emoji];
            return { ...m, reactions: newReactions };
        });
    };

    const handleGlobalAction = async (action: string) => {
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

    useLegacyChatEvents(!isBoundChat, launchOnStartup);

    // The engine may be answering another chat in the background: streaming UI only for its own chat
    const streamingSessionId = useChatStore(s => s.streamingSessionId), streamingMessageId = useChatStore(s => s.streamingMessageId);
    const boundChat = useExtensionChat(chatBinding ?? undefined, telemetry,
        () => { setInputValue(''); setReplyingTo(null); }, inputValue, replyingTo?.text);
    // Read from the store for the main chat: the view's own stream flag is lost when another view was opened meanwhile
    // (a new chat has no id yet, and no stream is null as well)
    const streamingHere = (isBoundChat ? boundChat.running : streamingSessionId !== null) && streamingSessionId === activeSessionId;
    // Not always the last message: a call can put a row behind it
    const writtenId = streamingHere ? writtenRow(activeSession ?? undefined, streamingSessionId, streamingMessageId)?.id : undefined;
    // The stream already updates the live token count. Recount the transcript outside the stream. Words of a call that
    // are still being said count when their row is saved: a recount draws the whole chat once more
    const lastRow = messages[messages.length - 1];
    const growing = Boolean(lastRow && isTemporaryRow(lastRow) && !isStartRow(lastRow));
    useEffect(() => {
        if (!streamingHere && !growing && messages.length > 0) syncSessionTokens(messages);
    }, [messages, streamingHere, growing, syncSessionTokens]);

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

    const { handleSendMessage: sendMainMessage, handleRetryMessage, processing } = useChatSend({
        inputValue, setInputValue, replyingTo, setReplyingTo, isIncognito: privateNow, privateMode: privateModeNow, messages, telemetry, subject,
        codeRoot: codeDraft ? projectRoot ?? '' : undefined,
    });
    const activeProcessingLabel = useSystemEventsStore(state => processing?.sessionId === activeSessionId && processing
        ? chatLoadLabel(processing.label, processing.loadingModel, state.activeLoad)
        : undefined);
    const activeSaveError = activeSessionId ? saveErrors[activeSessionId] : undefined;
    const sendEdited = (text: string, options: Parameters<typeof sendMainMessage>[1], onAccepted?: () => void, queued?: boolean) => {
        const { activeSessionId: chatId, streamingSessionId: answering, sessions: all } = useChatStore.getState();
        const now = chatId ? all[chatId]?.messages ?? EMPTY_MESSAGES : EMPTY_MESSAGES;
        const from = editing && !queued ? editedIndex(editing, chatId, now) : -1;
        // While a chat is answering the message is not taken, so nothing may be deleted for it
        if (chatId && from >= 0 && !answering) {
            const apply = () => {
                deleteMessages(chatId, now.slice(from).map((_, offset) => from + offset));
                setEditing(null);
            };
            if (codeDraft) return sendMainMessage(text, options, onAccepted, { rows: now, apply });
            apply();
        }
        return sendMainMessage(text, options, onAccepted);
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
    };

    const handleSkipThinking = useCallback(async (message: { id: string }) => {
        try {
            const { cluaizEngine } = await import('../../../core/engine');
            await cluaizEngine.skipThinking(message.id);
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
    // ChatWindow draws every message from these (toWindowMessage keeps unchanged messages as the same object)
    const installedModels = useEngineStore(state => state.installedModelsMap);
    const retryRef = useRef<(failed: string) => unknown>(() => {});
    const windowMessages = useMemo(() => filteredMessages.map((msg, i) => {
        const last = msg === messages[messages.length - 1];
        const loadModel = msg.modelLoad?.plan?.model_id ?? msg.modelLoad?.model ?? msg.modelLoad?.steps.find(step => step.model)?.model;
        return toWindowMessage(msg, i, {
            // An earlier question of this chat can still be answered. Its end changes its message, so this is read again then
            streaming: msg.id === writtenId || Boolean(msg.live) || (streamingHere && cluaizEngine.isAnswering(msg.id)),
            waitingLabel: msg.id === writtenId ? activeProcessingLabel : undefined,
            onRetry: readOnly || isBoundChat || !last || msg.sender === 'user' ? undefined : () => retryRef.current(msg.id),
            installed: loadModel ? installedModels[loadModel] : undefined,
        });
    }), [filteredMessages, messages, writtenId, streamingHere, activeProcessingLabel, readOnly, isBoundChat, installedModels]);

    // A project path in a message opens the file preview
    const previewReference = useCallback((path: string, isFolder: boolean) => {
        const name = extractBaseName(path);
        const absolute = /^(?:[a-z]:[\\/]|[\\/])/i.test(path);
        const diskPath = !absolute && memoryWorkspace ? `${memoryWorkspace.replace(/[\\/]+$/, '')}/${path}` : path;
        useLayoutStore.getState().setPreviewModalAsset({
            id: diskPath, name, extension: isFolder ? '' : getFileExtension(name) ?? '', category: 'files', size: 0, type: '',
            usages: [], latestTimestamp: 0, reference: { path: diskPath, isFolder },
        });
    }, [memoryWorkspace]);

    // Voice mode: the answer being written now opens its sound bar and speaks as it is written (once per answer)
    const voiceMode = useVoiceSessionStore(s => s.active);
    const autoSpoken = useRef<string | null>(null);
    // The words of an extension's chat are only here; for the others `useChatSpeech` has newer ones
    const readAloud = activeAudioDeck ? windowMessages.find(message => message.id === activeAudioDeck.messageId) : undefined;
    useEffect(() => {
        // (the call speaks its own answers)
        const answer = isBoundChat || !voiceMode || !writtenId || autoSpoken.current === writtenId ? undefined : windowMessages.find(message => message.id === writtenId);
        if (!answer) return;
        autoSpoken.current = answer.id;
        openAudioDeck({ messageId: answer.id, text: answer.text, isStreaming: true });
    }, [windowMessages, writtenId, voiceMode, isBoundChat, openAudioDeck]);

    const { composerProps, engineReady, freeToType, allowed, agentView } = useChatComposerProps({ textOnly: isBoundChat, privateChat: privateNow, streaming: streamingHere, onStop: () => void handleStopStreaming(),
        send: handleSendMessage, mayWrite: async () => { await accessAnswered(); return !isProfileViewer(useProfileAccess.getState().identity, org); }, previewOptionsRef: isBoundChat ? undefined : previewOptionsRef, composerRef, subject });
    const calling = isCallLive(composerProps.call?.phase), begin = useRef(() => {});
    begin.current = () => { if (!calling) composerProps.call?.onStart(); onCallStart?.(); };
    // Not within the mount: React mounts twice while developing, and the first unmount would end the call
    useEffect(() => {
        if (!startCall) return;
        const soon = setTimeout(() => begin.current());
        return () => clearTimeout(soon);
    }, [startCall]);
    useEffect(() => { onCalling?.(calling); return () => onCalling?.(false); }, [calling]); // eslint-disable-line react-hooks/exhaustive-deps
    useCallSounds(activeSessionId, composerProps.call, composerProps.jobs);
    // The failed message is found again after the wait: spoken words may have come behind it
    retryRef.current = async failed => {
        // The press starts an Engine that is off, as Retry in the message box does; the user may open another chat meanwhile
        if (!activeSessionId || !await engineReady() || useChatStore.getState().activeSessionId !== activeSessionId || !await freeToType()
            || !await allowed() || useChatStore.getState().activeSessionId !== activeSessionId) return;
        const now = useChatStore.getState().sessions[activeSessionId]?.messages.findIndex(message => message.id === failed) ?? -1;
        if (now >= 0) await handleRetryMessage(now);
    };
    const headerProps = useChatHeaderProps();
    const { panels, openPanel } = useChatPanels({ enabled: !isBoundChat, chatId: activeSessionId, privateChat: privateNow,
        workspacePath: memoryWorkspace, messages, draftText: inputValue, getRequestOptions: () => withSubject(previewOptionsRef.current?.(), subject) });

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
        <ChatAgentPictures id={activeSessionId ?? ''} saved={savedPictures} onSave={savePictures}>
        <ArtifactHome.Provider value={artifactHome}><ArtifactChat.Provider value={activeSessionId}>
        <div ref={containerRef} className={`flex-1 flex overflow-hidden relative ${splitReversed ? 'flex-row-reverse' : 'flex-row'} ${isDragging ? '[&_iframe]:pointer-events-none' : ''}`}>

            {/* The chat pane is @cluaiz/ui ChatWindow. The App passes data and callbacks only: the stores' messages,
                the composer's and header's data (useChatComposerProps, useChatHeaderProps), the context numbers and
                the Engine speech engine. Every part is drawn by the SDK. */}
            <div
                style={isSidePaneMaximized ? undefined : { width: `${visibleSplitPaneWidth}%`, minWidth: visibleSplitPaneWidth < 100 ? CHAT_MIN_PX : undefined }}
                className={isSidePaneMaximized ? 'hidden' : 'h-full flex flex-col min-w-0'}
            >
            {activeSaveError && activeSessionId && (
                <div role="alert" className="mx-lg mt-sm px-md py-xs rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-between gap-md text-xs text-[var(--status-error)] shrink-0">
                    <span className="truncate">Chat save failed: {activeSaveError}</span>
                    <div className="flex items-center gap-xs shrink-0">
                        <Button size="sm" variant="outline" onClick={() => void retrySaveMessages(activeSessionId)}>Retry save</Button>
                        <Button size="sm" variant="ghost" onClick={() => clearSaveError(activeSessionId)}>Dismiss</Button>
                    </div>
                </div>
            )}
            <ChatWindow
                className="flex-1 min-h-0"
                showHeader={!isBoundChat}
                {...(isBoundChat ? {} : headerProps)}
                searchShortcut={() => !useLayoutStore.getState().settingsOpen}
                showPaneToggle={hasProjectFiles}
                paneOpen={projectFilesOpen}
                paneSide={splitReversed ? 'left' : 'right'}
                onPaneToggle={hasProjectFiles ? () => setShowProjectFiles(!projectFilesOpen) : undefined}
                onExport={activeSession ? format => downloadFile(chatFileName(activeSession, format === 'markdown' ? 'md' : 'json'),
                    format === 'markdown' ? chatToMarkdown(activeSession) : chatToJson(activeSession),
                    format === 'markdown' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8') : undefined}
                archived={Boolean(activeSession?.archived)}
                onArchiveChange={!readOnly && !projectChat && activeSessionId ? archivedNow => updateSession(activeSessionId, chat => ({ ...chat, archived: archivedNow, archivedAt: archivedNow ? Date.now() : undefined })) : undefined}
                onDeleteChat={!readOnly && !projectChat && activeSessionId ? async () => { if (await deleteSession(activeSessionId)) await switchSession(null); } : undefined}
                chatTitle={activeSession?.title}
                menuItems={rows => canManageStorage && !readOnly && activeSessionId && !activeSession?.isIncognito
                    ? insertBeforeDelete(rows, { id: 'storage', label: 'Keep this chat on this computer only', icon: <HardDrive size={14} />, onSelect: () => setStorageChatId(activeSessionId) })
                    : rows}
                showPrivateToggle={!isBoundChat && !projectChat}
                isPrivate={privateNow}
                privateMode={privateModeNow}
                onPrivateModeChange={mode => {
                    setPrivateMode(mode);
                    if (activeSessionId && activeSession?.isIncognito) {
                        updateSession(activeSessionId, s => ({ ...s, privateMode: mode }));
                    }
                }}
                onPrivateChange={async () => {
                    if (isIncognito && activeSessionId) {
                        try { await cluaizEngine.stop(); }
                        catch (error) { toast.error(`Could not stop private chat: ${String(error)}`); return; }
                        if (!await deleteSession(activeSessionId)) return;
                        switchSession(null);
                    }
                    setIsIncognito(!isIncognito);
                    if (isIncognito) setPrivateMode('personalized');
                }}
                streaming={streamingHere}
                showComposer={!(isBoundChat && !activeSession)}
                showContext={!(isBoundChat && !activeSession)}
                showScrollToBottom={!(isBoundChat && !activeSession)}
                messages={isBoundChat && !activeSession ? [] : windowMessages}
                showEmptyState={(isBoundChat && !activeSession) || messages.length === 0}
                emptyState={isBoundChat && !activeSession
                    ? <div className="flex-1 flex items-center justify-center text-[var(--text-secondary)]" role="status">Open a extension chat to begin.</div>
                    : undefined}
                renderMarkdown={(text, message) => <MessageText chatId={activeSessionId} message={message} text={text} userClass={USER_MARKDOWN} onPreviewReference={previewReference} />}
                renderThought={(text, className, message) => <ThoughtText chatId={activeSessionId} message={message} text={text} className={className} />}
                onSkipThinking={isBoundChat ? undefined : handleSkipThinking}
                onPreviewAttachment={asset => useLayoutStore.getState().setPreviewModalAsset(asset)}
                onSpeak={m => activeAudioDeck?.messageId === m.id ? closeAudioDeck() : openAudioDeck({ messageId: m.id, text: m.text, isStreaming: Boolean(m.streaming) })}
                speech={activeAudioDeck && (!isBoundChat || readAloud)
                    ? { messageId: activeAudioDeck.messageId, text: readAloud?.text ?? activeAudioDeck.text, streaming: readAloud ? Boolean(readAloud.streaming) : activeAudioDeck.isStreaming } : null}
                useSpeechEngine={useChatSpeech}
                selecting={isSelectionMode} onSelectingChange={setIsSelectionMode}
                selectedIndices={selectedMessageIndices} onSelectedIndicesChange={setSelectedMessageIndices}
                onDeleteMessages={deleteShown}
                readOnly={viewer}
                readOnlyLabel="Viewer access · Read only"
                // Speed numbers say nothing to somebody who writes with the AI beside a page
                showTelemetry={!subject}
                canEditMessage={(_, i) => !streamingHere && filteredMessages[i]?.sender === 'user' && !messages.slice(placeOf(i) + 1).some(m => m.sender === 'user')}
                onMessageAction={(action, _, i) => handleMessageAction(action, i)}
                onMessageReact={(emoji, _, i) => handleMessageReact(emoji, i)}
                showChatMenu={!isBoundChat && Boolean(activeSessionId) && messages.length > 0}
                chatMenu={{ isArchived: Boolean(activeSession?.archived), isPrivateChat: privateNow, allowArchive: !readOnly && !projectChat }}
                onChatAction={action => void handleGlobalAction(action)}
                panels={panels}
                onListScroll={(event) => {
                    if (event.currentTarget.scrollTop < 80 && activeSessionId && activeSession?.hasOlderMessages) {
                        void useChatStore.getState().loadOlderMessages(activeSessionId).catch(console.error);
                    }
                }}
                minimapMessages={messages.map(m => ({ id: m.id, sender: m.sender, text: m.text, time: m.time, bookmarked: m.isBookmarked }))}
                loadPreview={readProjectPreview}
                {...composerProps}
                slashItems={slashItems}
                onSlashPick={item => onSlashPick?.(item, composerRef.current)}
                key={isBoundChat ? activeSessionId ?? 'bound' : undefined}
                editing={isBoundChat ? null : editingHere}
                onCancelEdit={() => setEditing(null)}
                replyingTo={replyingTo}
                onCancelReply={() => setReplyingTo(null)}
                onTextChange={setInputValue}
                context={{ liveStats, used: breakdown?.total_active_tokens || 0, total: breakdown?.total_context_limit || 0, formatTokens: formatTokensK }}
                contextDetails={{
                    autoCompactPercent: AUTO_COMPACT_PERCENT,
                    breakdown,
                    onInspectContext: !isBoundChat ? () => openPanel('context_diagnostics') : undefined,
                    onCompact: !readOnly && !isBoundChat && activeSessionId && !streamingHere ? () => compactSession(activeSessionId, false) : undefined,
                    model: contextModelInfo,
                    compact: {
                        canCompact: messagesSinceCompaction(messages, false).length >= MIN_MANUAL_COMPACT,
                        autoEligible: messagesSinceCompaction(messages).length >= MIN_AUTO_COMPACT,
                    },
                }}
                overlay={<>
                {canManageStorage && storageChatId && storageChatId === activeSessionId && <Dialog open onClose={() => setStorageChatId(null)} size="md" title="Chat storage rule">
                    <StorageRulePanel level="session" id={storageChatId} />
                </Dialog>}
                </>}
            />
            </div>
            {/* Directly after the chat: it stands beside it when there is room */}
            {agentView && <JobDrawer {...agentView} call={composerProps.call} />}

            <ChatSplitSidePane
                visibleSplitPaneWidth={visibleSplitPaneWidth}
                hideDivider={isSidePaneMaximized}
                hasProjectFiles={hasProjectFiles}
                projectFilesOpen={projectFilesOpen}
                overlayProjectFiles={overlayProjectFiles}
                projectFiles={projectFiles}
                resolvedWorkspace={resolvedWorkspace}
                artifactOpen={artifactOpen}
                splitReversed={splitReversed}
                onStartDrag={() => setIsDragging(true)}
                onToggleSwap={() => hasProjectFiles ? setProjectFilesOnLeft(left => !left) : toggleSplitReversed()}
                onHideProjectFiles={() => setShowProjectFiles(false)}
            />

        </div>
        </ArtifactChat.Provider></ArtifactHome.Provider>
        </ChatAgentPictures>
    );
}
