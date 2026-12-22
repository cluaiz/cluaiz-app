import { create } from 'zustand';
import { currentChatPrefs } from './useChatPrefsStore';
import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { parseCurrentRoute, pushChatRoute } from '../../core/router';
import { createSessionDeleter } from './deletion';
import { toast } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import { chatRecordsApi } from '../../api/engine/chat/chatHistory.api';
import { historyWithOlderSaved, sessionFromIndexItem, sessionFromRecoveredPage, syncIndexToStorage, syncSessionMeta, withSaveError, withoutSaveError } from './sessionStorageSync';

import { forgetWrites, hasFailedWrites, markDeleted, markDeleteFailed, markDeleting, markSaved, markUnsaved, retryWrites, withoutDeleted } from './pendingWrites';
import type { ChatMessage, ChatPermissionRequest, ChatSession, ChatStore, CreateChatSessionOptions } from './types';
export type { ChatMessage, ChatSession } from './types';

const generateMessageId = () => crypto.randomUUID();
const MESSAGE_PAGE_SIZE = 50;

// Monotonic generation counter to prevent race conditions during rapid session switching
let sessionSwitchGeneration = 0;

const loadingOlder = new Set<string>();

export const useChatStore = create<ChatStore>()(
    (set, get) => {
        const recordSaveError = (sessionId: string, error: unknown) => {
            const detail = errorMessage(error);
            toast.error(`Chat could not be saved: ${detail}`);
            set(state => { const next = withSaveError(state.saveErrors, sessionId, detail); return next ? { saveErrors: next } : state; });
        };
        // The banner stays while a failed write waits for a retry, also after an unrelated write succeeds
        const clearSaveFailure = (sessionId: string, dismiss = false) => (dismiss || !hasFailedWrites(sessionId)) &&
            set(state => { const next = withoutSaveError(state.saveErrors, sessionId); return next ? { saveErrors: next } : state; });
        /** Saves one message (new or changed); a failure is remembered for Retry save. True when saved. */
        const saveMessage = (sessionId: string, message: ChatMessage) => chatStorageManager.appendMessage(sessionId, message)
            .then(() => { markSaved(sessionId, message.id); clearSaveFailure(sessionId); return true; })
            .catch(err => { markUnsaved(sessionId, message); recordSaveError(sessionId, err); return false; });
        return {
        sessions: {},
        activeSessionId: typeof window !== 'undefined' ? (parseCurrentRoute().activeChatId ?? null) : null,
        draftProjectId: undefined,
        draftOrgId: undefined,
        isHydrated: false,
        historyError: null,
        saveErrors: {},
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
                        sessionsMap[s.id] = sessionFromIndexItem(s);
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
                            sessionsMap[routeChatId] = sessionFromRecoveredPage(routeChatId, meta, msgs, page.total);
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

        createNewSession: async (initialTitle?: string, options?: CreateChatSessionOptions) => {
            const selection = sessionSwitchGeneration;
            const driver = chatStorageManager.getDriver();
            const header = options?.incognito ? null : await chatRecordsApi.create(options?.engineProjectId, initialTitle, options?.orgId);
            if (driver !== chatStorageManager.getDriver()) throw new Error('The Engine connection changed while creating the chat.');
            if (!options?.incognito && (typeof header?.id !== 'string' || !header.id)) {
                throw new Error('The Engine did not return a chat session ID.');
            }
            // A private conversation uses a temporary in-memory React key only.
            const id = header ? header.id : crypto.randomUUID();
            const newSession: ChatSession = {
                id,
                extensionId: options?.extensionId,
                projectId: options?.projectId,
                engineProjectId: header?.project_id ?? undefined,
                orgId: header?.org_id ?? undefined,
                projectFileIds: options?.projectFileIds,
                title: header?.title ?? (options?.incognito ? initialTitle ?? '' : ''),
                tags: [],
                unread: 0,
                pinned: false,
                favourite: false,
                archived: false,
                muted: false,
                createdAt: Date.parse(header?.created ?? '') || Date.now(),
                updatedAt: Date.parse(header?.updated ?? '') || Date.now(),
                messageCount: 0,
                messages: [],
                hasOlderMessages: false,
                isIncognito: options?.incognito || undefined,
            };

            const updatedSessions = { ...get().sessions, [id]: newSession };
            const activate = options?.activate !== false && selection === sessionSwitchGeneration;
            if (activate) ++sessionSwitchGeneration;
            set({
                sessions: updatedSessions,
                ...(activate ? { activeSessionId: id, draftProjectId: undefined, draftOrgId: undefined, isLoadingMessages: false } : {}),
            });

            if (!newSession.isIncognito) {
                if (activate) pushChatRoute(id);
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
                return { sessions: { ...state.sessions, [sessionId]: { ...target, messages: withoutDeleted(sessionId, messages), messageCount: total, hasOlderMessages: total > messages.length } } };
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
                    const combined = [...withoutDeleted(sessionId, messages).filter((message) => !seen.has(message.id)), ...current.messages];
                    return { sessions: { ...state.sessions, [sessionId]: {
                        ...current, messages: combined, hasOlderMessages: messages.length > 0 && total > combined.length,
                    } } };
                });
            } finally { loadingOlder.delete(sessionId); }
        },

        historyMessages: sessionId => historyWithOlderSaved(sessionId, () => get().sessions[sessionId]),

        openSavedSession: async (sessionId) => {
            const selection = sessionSwitchGeneration;
            const driver = chatStorageManager.getDriver();
            const metadata = await chatStorageManager.loadSessionMetadata(sessionId);
            if (!metadata || driver !== chatStorageManager.getDriver()) {
                throw new Error('This chat is no longer available on the connected Engine.');
            }
            if (selection !== sessionSwitchGeneration) return;
            set(state => state.sessions[sessionId] ? state : {
                sessions: { ...state.sessions, [sessionId]: {
                    ...metadata, id: sessionId, title: metadata.title ?? '', tags: [], unread: 0,
                    pinned: false, favourite: false, archived: false, muted: false, messages: [],
                } },
            });
            await get().switchSession(sessionId, false);
        },

        switchSession: async (sessionId: string | null, syncUrl: boolean = true, draftProjectId?: string, draftOrgId?: string) => {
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
            if (currentGen !== sessionSwitchGeneration) return;
            set({
                activeSessionId: sessionId,
                draftProjectId: sessionId ? undefined : draftProjectId,
                draftOrgId: sessionId ? undefined : draftOrgId,
                isLoadingMessages: false,
            });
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
                forgetWrites(sessionId);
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

                let metaChanged = false;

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

            // Persist user message immediately on dispatch (never for private chats)
            if (!get().sessions[sessionId]?.isIncognito && message.sender === 'user' && (message.text || message.attachments?.length || message.parts?.length)) {
                void saveMessage(sessionId, newMessage).then(saved => saved && syncIndexToStorage(get().sessions, get().activeSessionId));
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

            // Atomic append of completed assistant turn
            if (!(await saveMessage(sessionId, lastMsg))) return;
            if (!session.title) {
                const metadata = await chatStorageManager.loadSessionMetadata(sessionId).catch(() => null);
                const title = metadata?.title;
                if (title) set(state => {
                    const current = state.sessions[sessionId];
                    if (!current || current.title) return state;
                    return { sessions: { ...state.sessions, [sessionId]: { ...current, title } } };
                });
            }
            syncIndexToStorage(get().sessions, get().activeSessionId);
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

            if (updatedMessage) void saveMessage(sessionId, updatedMessage);
        },

        deleteMessage: (sessionId, messageIndex) => {
            get().deleteMessages(sessionId, [messageIndex]);
        },

        deleteMessages: (sessionId, messageIndices) => {
            const targets = new Set(messageIndices.filter(index => Number.isInteger(index) && index >= 0));
            if (targets.size === 0) return;
            const deletedIds: string[] = [];
            set((state) => {
                const session = state.sessions[sessionId];
                if (!session) return state;
                const messages = session.messages.filter((message, index) => {
                    if (!targets.has(index)) return true;
                    if (!session.isIncognito && message.id) deletedIds.push(message.id);
                    return false;
                });
                if (messages.length === session.messages.length) return state;
                return {
                    sessions: {
                        ...state.sessions,
                        [sessionId]: { ...session, updatedAt: Date.now(), messages }
                    }
                };
            });

            if (deletedIds.length > 0) {
                markDeleting(sessionId, deletedIds);
                void chatStorageManager.deleteMessages(sessionId, deletedIds)
                    .then(() => { markDeleted(sessionId, deletedIds); clearSaveFailure(sessionId); })
                    .catch(err => { markDeleteFailed(sessionId, deletedIds); recordSaveError(sessionId, err); });
            }
        },

        clearSaveError: (sessionId) => clearSaveFailure(sessionId, true),

        retrySaveMessages: async (sessionId) => {
            const session = get().sessions[sessionId];
            if (!session || session.isIncognito) {
                clearSaveFailure(sessionId);
                return true;
            }
            try {
                // Redo only the failed writes; never replace the saved chat with a list from memory
                await retryWrites(sessionId, () => get().sessions[sessionId]?.messages ?? []);
                clearSaveFailure(sessionId);
                syncIndexToStorage(get().sessions, get().activeSessionId);
                return true;
            } catch (err) {
                recordSaveError(sessionId, err);
                return false;
            }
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
    };
    }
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
