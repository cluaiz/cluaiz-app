import { create } from 'zustand';
import { currentChatPrefs } from './useChatPrefsStore';
import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { SessionIndexItem, SessionsIndex } from '../../services/storage/types';
import { inferChatTopicAndEmoji } from '../../utils/topicProber';
import { parseCurrentRoute, pushChatRoute } from '../../core/router';
import { createSessionDeleter } from './deletion';
import { toast } from '../../components/ui/toast';
import { errorMessage } from '../../api/client/errors';

import type { ChatMessage, ChatPermissionRequest, ChatSession, ChatStore, CreateChatSessionOptions } from './types';
export type { ChatMessage, ChatSession } from './types';

export const generateChatId = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const randPart = Math.random().toString(36).substring(2, 6);
    return `chat_${datePart}_${randPart}`;
};

const generateMessageId = () => crypto.randomUUID();
const MESSAGE_PAGE_SIZE = 50;

// Monotonic generation counter to prevent race conditions during rapid session switching
let sessionSwitchGeneration = 0;

const syncIndexToStorage = (sessions: Record<string, ChatSession>, activeId: string | null) => {
    const sessionList: SessionIndexItem[] = Object.values(sessions)
        .filter(s => !s.isIncognito)
        .map(s => {
        const lastMsg = s.messages && s.messages.length > 0 ? s.messages[s.messages.length - 1] : undefined;
        let preview = s.lastMessagePreview || '';
        if (lastMsg) {
            preview = lastMsg.text ? lastMsg.text.slice(0, 60) : (lastMsg.thinking ? lastMsg.thinking.slice(0, 40) : '');
        }
        return {
            id: s.id,
            extensionId: s.extensionId,
            projectId: s.projectId,
            engineProjectId: s.engineProjectId,
            projectFileIds: s.projectFileIds,
            title: s.title || 'New Chat',
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
            messageCount: s.hasOlderMessages || !s.messages.length ? s.messageCount ?? s.messages.length : s.messages.length,
            lastMessagePreview: preview || undefined,
            tags: s.tags || [],
            pinned: Boolean(s.pinned),
            pinnedAt: s.pinnedAt,
            favourite: Boolean(s.favourite),
            archived: Boolean(s.archived),
            archivedAt: s.archivedAt,
            muted: Boolean(s.muted)
        };
    });

    const indexData: SessionsIndex = {
        version: 1,
        lastActiveSessionId: activeId,
        sessions: sessionList
    };

    chatStorageManager.saveSessionsIndex(indexData).catch(err => console.warn("[ChatStore] Failed to save session index:", err));
};

const syncSessionMeta = (session: ChatSession) => {
    // Private chats are never written to storage
    if (session.isIncognito) return;
    chatStorageManager.saveSessionMetadata(session.id, {
        id: session.id,
        extensionId: session.extensionId,
        projectId: session.projectId,
        engineProjectId: session.engineProjectId,
        projectFileIds: session.projectFileIds,
        title: session.title || 'New Chat',
        createdAt: session.createdAt,
        updatedAt: session.updatedAt
    }).catch(err => console.warn("[ChatStore] Failed to save session metadata:", err));
};

const loadingOlder = new Set<string>();
const reportMessageSaveError = (error: unknown) => toast.error(errorMessage(error));

export const useChatStore = create<ChatStore>()(
    (set, get) => ({
        sessions: {},
        activeSessionId: typeof window !== 'undefined' ? (parseCurrentRoute().activeChatId ?? null) : null,
        isHydrated: false,
        historyError: null,
        isLoadingMessages: false,
        streamingSessionId: null,
        setStreamingSession: (sessionId) => set({ streamingSessionId: sessionId }),

        hydrateFromStorage: async () => {
            try {
                // Capture the initial URL route BEFORE awaiting async storage I/O so any early
                // React mount effect cannot strip ?c= while storage is loading.
                const initialRoute = parseCurrentRoute();
                // Purge legacy localStorage backup cache to prevent stale ghost sessions from resurrection
                try {
                    if (typeof localStorage !== 'undefined') {
                        localStorage.removeItem('cluaiz_sessions_catalog_backup');
                    }
                } catch {}

                const index = await chatStorageManager.loadSessionsIndex();
                const sessionsMap: Record<string, ChatSession> = {};
                if (index && index.sessions && index.sessions.length > 0) {
                    for (const s of index.sessions) {
                        sessionsMap[s.id] = {
                            id: s.id,
                            extensionId: s.extensionId,
                            projectId: s.projectId,
                            engineProjectId: s.engineProjectId,
                            projectFileIds: s.projectFileIds,
                            title: s.title || 'New Chat',
                            tags: Array.isArray(s.tags) ? s.tags : [],
                            unread: 0,
                            pinned: Boolean(s.pinned),
                            pinnedAt: s.pinnedAt,
                            favourite: Boolean(s.favourite),
                            archived: Boolean(s.archived),
                            archivedAt: s.archivedAt,
                            muted: Boolean(s.muted),
                            createdAt: s.createdAt || Date.now(),
                            updatedAt: s.updatedAt || Date.now(),
                            lastMessagePreview: s.lastMessagePreview,
                            messageCount: s.messageCount || 0,
                            messages: [] // Loaded lazily on switchSession
                        };
                    }
                }

                // Priority: URL (?c=...) is the single source of truth.
                // If URL has ?c= for a session whose index write was still in-flight or only in per-session storage,
                // recover it from metadata/messages before falling back to New Chat.
                const currentRoute = parseCurrentRoute();
                const routeChatId = currentRoute.activeChatId ?? initialRoute.activeChatId;
                if (routeChatId && !sessionsMap[routeChatId]) {
                    try {
                        const [meta, page] = await Promise.all([
                            chatStorageManager.loadSessionMetadata(routeChatId),
                            chatStorageManager.loadSessionPage(routeChatId, MESSAGE_PAGE_SIZE),
                        ]);
                        const msgs = page.messages;
                        if (meta || msgs.length > 0) {
                            sessionsMap[routeChatId] = {
                                id: routeChatId,
                                extensionId: meta?.extensionId,
                                projectId: meta?.projectId,
                                engineProjectId: meta?.engineProjectId,
                                projectFileIds: meta?.projectFileIds,
                                title: meta?.title || 'New Chat',
                                tags: [],
                                unread: 0,
                                pinned: false,
                                favourite: false,
                                archived: false,
                                muted: false,
                                createdAt: meta?.createdAt || Date.now(),
                                updatedAt: meta?.updatedAt || Date.now(),
                                messageCount: page.total,
                                messages: msgs,
                                hasOlderMessages: page.total > msgs.length,
                            };
                        }
                    } catch {}
                }

                const targetActiveId: string | null = (routeChatId && sessionsMap[routeChatId])
                    ? routeChatId
                    : null;

                set({
                    sessions: sessionsMap,
                    activeSessionId: targetActiveId,
                    isHydrated: true,
                    historyError: null
                });

                // Sync active chat to URL and load messages ONLY if user is currently on the chat view and settings is closed!
                const shouldSyncUrl = !currentRoute.isSettingsOpen && currentRoute.view === 'chat';
                if (targetActiveId) {
                    if (shouldSyncUrl) {
                        pushChatRoute(targetActiveId, true);
                    }
                    get().switchSession(targetActiveId, shouldSyncUrl);
                } else if (shouldSyncUrl) {
                    pushChatRoute(null, true);
                }
            } catch (err) {
                console.error("[ChatStore] Storage hydration error:", err);
                set({ isHydrated: true, historyError: err instanceof Error ? err.message : String(err) });
            }
        },

        createNewSession: (initialTitle?: string, options?: CreateChatSessionOptions) => {
            const id = generateChatId();
            const newSession: ChatSession = {
                id,
                extensionId: options?.extensionId,
                projectId: options?.projectId,
                engineProjectId: options?.engineProjectId,
                projectFileIds: options?.projectFileIds,
                title: initialTitle || 'New Chat',
                tags: [],
                unread: 0,
                pinned: false,
                favourite: false,
                archived: false,
                muted: false,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                messages: [],
                isIncognito: options?.incognito || undefined,
            };

            const updatedSessions = { ...get().sessions, [id]: newSession };
            set({
                sessions: updatedSessions,
                activeSessionId: options?.activate === false ? get().activeSessionId : id,
            });

            if (!newSession.isIncognito) {
                if (options?.activate !== false) pushChatRoute(id);
                syncSessionMeta(newSession);
                syncIndexToStorage(updatedSessions, get().activeSessionId);
            }
            return id;
        },

        loadMessages: async (sessionId) => {
            const session = get().sessions[sessionId];
            if (!session || session.messages.length) return;
            const { messages, total } = await chatStorageManager.loadSessionPage(sessionId, MESSAGE_PAGE_SIZE);
            if ((session.messageCount || 0) > 0 && !messages.length
                && get().sessions[sessionId]?.messages === session.messages) {
                throw new Error('Saved chat messages could not be loaded; retry before sending another message.');
            }
            set(state => {
                const target = state.sessions[sessionId];
                // Never resurrect a deleted session or replace messages added during I/O.
                if (!target || target.messages !== session.messages) return state;
                return { sessions: { ...state.sessions, [sessionId]: { ...target, messages, messageCount: total, hasOlderMessages: total > messages.length } } };
            });
        },

        loadOlderMessages: async (sessionId) => {
            const session = get().sessions[sessionId];
            if (!session?.hasOlderMessages || loadingOlder.has(sessionId)) return;
            loadingOlder.add(sessionId);
            try {
                const { messages, total } = await chatStorageManager.loadSessionPage(sessionId, MESSAGE_PAGE_SIZE, session.messages.length);
                set((state) => {
                    const current = state.sessions[sessionId];
                    if (!current || current.messages !== session.messages) return state;
                    const seen = new Set(current.messages.map((message) => message.id));
                    const combined = [...messages.filter((message) => !seen.has(message.id)), ...current.messages];
                    return { sessions: { ...state.sessions, [sessionId]: {
                        ...current, messages: combined, hasOlderMessages: messages.length > 0 && total > combined.length,
                    } } };
                });
            } finally { loadingOlder.delete(sessionId); }
        },

        switchSession: async (sessionId: string | null, syncUrl: boolean = true) => {
            const currentGen = ++sessionSwitchGeneration;
            // A normal chat keeps answering in the background; leaving a private chat stops its answer
            const streaming = get().streamingSessionId;
            if (get().activeSessionId !== sessionId && streaming === get().activeSessionId
                && streaming && get().sessions[streaming]?.isIncognito) {
                try {
                    const { cluaizEngine } = await import('../../core/engine');
                    await cluaizEngine.stop();
                } catch { }
            }
            set({ activeSessionId: sessionId });
            if (syncUrl) {
                pushChatRoute(sessionId);
            }

            if (!sessionId) {
                syncIndexToStorage(get().sessions, null);
                return;
            }

            syncIndexToStorage(get().sessions, sessionId);

            const session = get().sessions[sessionId];
            // If messages are not yet in memory, lazily load from disk/storage
            if (session && session.messages.length === 0) {
                set({ isLoadingMessages: true });
                try {
                    await get().loadMessages(sessionId);
                } catch (err) {
                    console.warn(`[ChatStore] Failed to load messages for ${sessionId}:`, err);
                } finally {
                    if (sessionSwitchGeneration === currentGen) set({ isLoadingMessages: false });
                }
            }
        },

        deleteSession: createSessionDeleter({
            session: id => get().sessions[id],
            streaming: id => get().streamingSessionId === id,
            failed: (id, error) => {
                toast.error(`Chat deletion incomplete: ${errorMessage(error)}. The entry remains; retry when ready.`);
            },
            removed: sessionId => set((state) => {
                const newSessions = { ...state.sessions };
                delete newSessions[sessionId];
                const newActive = state.activeSessionId === sessionId
                    ? null
                    : state.activeSessionId;
                if (state.activeSessionId === sessionId) pushChatRoute(null);
                return {
                    sessions: newSessions,
                    activeSessionId: newActive
                };
            }),
        }),

        addMessage: (sessionId, message) => {
            const newMessage: ChatMessage = {
                ...message,
                id: generateMessageId(),
            };

            set((state) => {
                const session = state.sessions[sessionId];
                if (!session) return state;

                // Auto-generate smart title from first user message
                let title = session.title;
                let metaChanged = false;
                if (session.messages.length === 0 && message.sender === 'user' && message.text) {
                    const inference = inferChatTopicAndEmoji(message.text);
                    title = inference.title || 'New Chat';
                    metaChanged = true;
                }

                // A new message in an archived chat follows the history preference
                let archived = session.archived;
                let archivedAt = session.archivedAt;
                if (session.archived && message.sender === 'user') {
                    const activity = currentChatPrefs().archivedActivity;
                    if (activity === 'unarchive') {
                        archived = false;
                        archivedAt = undefined;
                        metaChanged = true;
                    } else if (activity === 'reset') {
                        archivedAt = Date.now();
                        metaChanged = true;
                    }
                }

                const updatedSession: ChatSession = {
                    ...session,
                    title,
                    archived,
                    archivedAt,
                    updatedAt: Date.now(),
                    messages: [...session.messages, newMessage]
                };

                const updatedSessions = {
                    ...state.sessions,
                    [sessionId]: updatedSession
                };

                if (metaChanged) {
                    syncSessionMeta(updatedSession);
                    syncIndexToStorage(updatedSessions, state.activeSessionId);
                }

                return {
                    sessions: updatedSessions
                };
            });

            // Reviewer Option A: Persist user message immediately on dispatch (never for private chats)
            if (!get().sessions[sessionId]?.isIncognito && message.sender === 'user' && (message.text || message.attachments?.length || message.parts?.length)) {
                chatStorageManager.appendMessage(sessionId, newMessage)
                    .then(() => {
                        syncIndexToStorage(get().sessions, get().activeSessionId);
                    })
                    .catch(err => {
                        console.error(`[ChatStore] Failed to append user message in session ${sessionId}:`, err);
                    });
            }
        },

        finalizeAssistantMessage: async (sessionId: string) => {
            const session = get().sessions[sessionId];
            if (!session || session.messages.length === 0) return;

            if (session.isIncognito) return;
            const lastMsg = session.messages[session.messages.length - 1];
            if (!lastMsg || lastMsg.sender !== 'assistant') return;

            // Do not persist empty placeholders
            if (!lastMsg.text && !lastMsg.thinking && (!lastMsg.toolCalls || lastMsg.toolCalls.length === 0)) {
                return;
            }

            try {
                // Atomic append of completed assistant turn
                await chatStorageManager.appendMessage(sessionId, lastMsg);
                syncIndexToStorage(get().sessions, get().activeSessionId);
            } catch (err) {
                console.error(`[ChatStore] Failed finalizing assistant message for ${sessionId}:`, err);
            }
        },

        appendTokenToLastMessage: (sessionId, token) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];

                // Only append to assistant messages
                if (lastMessage.sender !== 'assistant') return state;

                messages[lastIndex] = {
                    ...lastMessage,
                    text: lastMessage.text + token
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        appendThinkingToLastMessage: (sessionId, token) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];

                if (lastMessage.sender !== 'assistant') return state;

                const hasTools = Boolean(lastMessage.toolCalls && lastMessage.toolCalls.length > 0);

                messages[lastIndex] = {
                    ...lastMessage,
                    ...(hasTools ? {
                        postToolThinking: (lastMessage.postToolThinking || '') + token
                    } : {
                        thinking: (lastMessage.thinking || '') + token
                    })
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        appendToolCallToLastMessage: (sessionId, toolCall) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];

                if (lastMessage.sender !== 'assistant') return state;

                const existingTools = lastMessage.toolCalls || [];
                const exists = existingTools.some(t => t.id === toolCall.id);
                const updatedTools = exists
                    ? existingTools.map(t => t.id === toolCall.id ? { ...t, ...toolCall } : t)
                    : [...existingTools, { ...toolCall, status: toolCall.status || 'running' }];

                messages[lastIndex] = {
                    ...lastMessage,
                    toolCalls: updatedTools
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        updateToolResultOnLastMessage: (sessionId, toolResult) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];

                if (lastMessage.sender !== 'assistant') return state;

                const existingTools = lastMessage.toolCalls || [];
                const targetIndex = existingTools.findIndex(t => t.id === toolResult.id || t.id.includes(toolResult.id) || toolResult.id.includes(t.id));

                let updatedTools: typeof existingTools;
                if (targetIndex >= 0) {
                    updatedTools = existingTools.map((t, idx) => {
                        if (idx !== targetIndex) return t;
                        return {
                            ...t,
                            status: (toolResult.status || 'completed') as 'completed' | 'failed',
                            result: toolResult.result,
                            logs: toolResult.logs || t.logs,
                            latencyMs: toolResult.latency_ms !== undefined ? Math.round(toolResult.latency_ms) : t.latencyMs,
                            iconSvg: toolResult.iconSvg || t.iconSvg
                        };
                    });
                } else if (existingTools.length > 0) {
                    const lastToolIdx = existingTools.length - 1;
                    updatedTools = existingTools.map((t, idx) => {
                        if (idx !== lastToolIdx) return t;
                        return {
                            ...t,
                            status: (toolResult.status || 'completed') as 'completed' | 'failed',
                            result: toolResult.result,
                            logs: toolResult.logs || t.logs,
                            latencyMs: toolResult.latency_ms !== undefined ? Math.round(toolResult.latency_ms) : t.latencyMs,
                            iconSvg: toolResult.iconSvg || t.iconSvg
                        };
                    });
                } else {
                    updatedTools = [{
                        id: toolResult.id,
                        name: toolResult.name || 'execute_tool',
                        category: toolResult.category || 'skill',
                        status: (toolResult.status || 'completed') as 'completed' | 'failed',
                        result: toolResult.result,
                        logs: toolResult.logs,
                        latencyMs: toolResult.latency_ms !== undefined ? Math.round(toolResult.latency_ms) : undefined,
                        iconSvg: toolResult.iconSvg
                    }];
                }

                messages[lastIndex] = {
                    ...lastMessage,
                    toolCalls: updatedTools
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        setPermissionRequestOnLastMessage: (sessionId, req) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];
                if (lastMessage.sender !== 'assistant') return state;

                // A second call in the same answer must not hide the first one's outcome
                const previous = lastMessage.permissionRequest;
                const earlier = previous && previous.requestId !== req.requestId
                    ? [...(lastMessage.earlierPermissionRequests ?? []), previous]
                    : lastMessage.earlierPermissionRequests;
                messages[lastIndex] = {
                    ...lastMessage,
                    permissionRequest: req,
                    ...(earlier && { earlierPermissionRequests: earlier })
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        resolvePermissionRequest: (sessionId, requestId, decision, feedback) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const resolve = (request: ChatPermissionRequest) =>
                    request.requestId === requestId ? { ...request, status: decision, feedback } : request;
                const messages = session.messages.map(msg => {
                    if (msg.permissionRequest?.requestId === requestId) {
                        return { ...msg, permissionRequest: resolve(msg.permissionRequest) };
                    }
                    if (msg.earlierPermissionRequests?.some(request => request.requestId === requestId)) {
                        return { ...msg, earlierPermissionRequests: msg.earlierPermissionRequests.map(resolve) };
                    }
                    return msg;
                });

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        attachTelemetryToLastMessage: (sessionId, telemetry) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;

                const messages = [...session.messages];
                const lastIndex = messages.length - 1;
                const lastMessage = messages[lastIndex];

                if (lastMessage.sender !== 'assistant') return state;

                const now = new Date();
                const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

                messages[lastIndex] = {
                    ...lastMessage,
                    time: lastMessage.time || timeStr,
                    telemetry
                };

                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            updatedAt: Date.now(),
                            messages
                        }
                    }
                };
            });
        },

        updateMessage: (sessionId, messageIndex, updater) => {
            let updatedMessage: ChatMessage | undefined;
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || !session.messages[messageIndex]) return state;
                const messages = [...session.messages];
                messages[messageIndex] = updater(messages[messageIndex]);
                if (!session.isIncognito) updatedMessage = messages[messageIndex];
                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: { ...session, updatedAt: Date.now(), messages }
                    }
                };
            });

            if (updatedMessage) void chatStorageManager.appendMessage(sessionId, updatedMessage).catch(reportMessageSaveError);
        },

        deleteMessage: (sessionId, messageIndex) => {
            let deletedId: string | undefined;
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session?.messages[messageIndex]) return state;
                if (!session.isIncognito) deletedId = session.messages[messageIndex].id;
                const messages = session.messages.filter((_, i) => i !== messageIndex);
                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: { ...session, updatedAt: Date.now(), messages }
                    }
                };
            });

            if (deletedId) void chatStorageManager.deleteMessage(sessionId, deletedId).catch(reportMessageSaveError);
        },

        updateSession: (sessionId, updater) => {
            let updatedSession: ChatSession | null = null;
            let updatedSessionsMap: Record<string, ChatSession> | null = null;

            set((state) => {
                const session = state.sessions[sessionId];
                if (!session) return state;
                updatedSession = updater(session);
                // Archive time: set when a chat is archived, cleared when it comes back
                if (updatedSession.archived !== session.archived) {
                    updatedSession = {
                        ...updatedSession,
                        archivedAt: updatedSession.archived ? Date.now() : undefined
                    };
                }
                updatedSessionsMap = {
                    ...state.sessions,
                    [sessionId]: updatedSession
                };
                return {
                    sessions: updatedSessionsMap
                };
            });

            if (updatedSession) {
                syncSessionMeta(updatedSession);
                syncIndexToStorage(updatedSessionsMap || get().sessions, get().activeSessionId);
            }
        },

        setSessionEngineContext: (sessionId, context, boundaryId) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session) return state;
                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            lastEngineContext: context,
                            droppedBoundaryMessageId: boundaryId !== undefined ? boundaryId : session.droppedBoundaryMessageId
                        }
                    }
                };
            });
        },

        setLastMessageFinishReason: (sessionId, finishReason) => {
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session || session.messages.length === 0) return state;
                const lastIdx = session.messages.length - 1;
                const updatedMessages = [...session.messages];
                updatedMessages[lastIdx] = {
                    ...updatedMessages[lastIdx],
                    finishReason
                };
                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: {
                            ...session,
                            messages: updatedMessages
                        }
                    }
                };
            });
        }
    })
);

let historyStartup: Promise<void> | undefined;

/** Start after the App has selected its Engine connection. */
export function startChatHistory() {
    if (!historyStartup) {
        // The first read can run before the desktop App has connected its Engine ("Native Engine
        // is not connected"). Read again once the Engine boot finishes, instead of leaving the
        // error on screen until the user presses "Try again".
        void import('../engine/useEngineStore').then(({ useEngineStore }) => {
            useEngineStore.subscribe((next, previous) => {
                if (previous.status === 'booting' && next.status === 'idle' && useChatStore.getState().historyError) {
                    void useChatStore.getState().hydrateFromStorage();
                }
            });
        });
    }
    historyStartup ??= useChatStore.getState().hydrateFromStorage()
            .then(() => import('../../services/storage/chatRetentionRunner'))
            .then(({ startChatRetention }) => startChatRetention())
            .catch(err => console.warn('[ChatStore] Chat history cleanup could not start:', err));
}
