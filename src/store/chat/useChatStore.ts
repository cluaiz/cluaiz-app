import { isTemporaryRow } from './temporaryRow';
import { create } from 'zustand';
import { currentChatPrefs } from './useChatPrefsStore';
import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { parseCurrentRoute, pushChatRoute } from '../../core/router';
import { createSessionDeleter } from './deletion';
import { toast } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import { chatRecordsApi } from '../../api/engine/chat/chatHistory.api';
import { historyWithOlderSaved, loadOlderPage, savedPage, sessionFromIndexItem, sessionFromRecoveredPage, syncIndexToStorage, syncSessionMeta, withMemory, withSaveError, withoutSaveError } from './sessionStorageSync';

import { forgetWrites, hasFailedWrites, markDeleted, markDeleteFailed, markDeleting, markSaved, markUnsaved, retryWrites, track, unsavedMessages, withoutDeleted } from './pendingWrites';
import { keepUntilSaved, restoreTyped } from './typedMessages';
import type { ChatMessage, ChatPermissionRequest, ChatSession, ChatStore, CreateChatSessionOptions } from './types';
export type { ChatMessage, ChatSession } from './types';

const generateMessageId = () => crypto.randomUUID();
const MESSAGE_PAGE_SIZE = 50;

// Monotonic generation counter to prevent race conditions during rapid session switching
let sessionSwitchGeneration = 0;
/** Chats that began private: the Engine never had a session of them. */
const privateIds = new Set<string>();

export const useChatStore = create<ChatStore>()(
    (set, get) => {
        const recordSaveError = (sessionId: string, error: unknown) => {
            // A write refused because the chat was deleted meanwhile leaves no banner behind
            if (!get().sessions[sessionId]) return;
            const detail = errorMessage(error);
            toast.error(`Chat could not be saved: ${detail}`);
            set(state => { const next = withSaveError(state.saveErrors, sessionId, detail); return next ? { saveErrors: next } : state; });
        };
        // The banner stays while a failed write waits for a retry, also after an unrelated write succeeds
        const clearSaveFailure = (sessionId: string, dismiss = false) => (dismiss || !hasFailedWrites(sessionId)) &&
            set(state => { const next = withoutSaveError(state.saveErrors, sessionId); return next ? { saveErrors: next } : state; });
        /** Saves one message (new or changed); a failure is remembered for Retry save. True when saved. */
        const saveMessage = (sessionId: string, message: ChatMessage) => track(sessionId, chatStorageManager.appendMessage(sessionId, message)
            .then(() => { markSaved(sessionId, message.id); clearSaveFailure(sessionId); return true; })
            .catch(err => { markUnsaved(sessionId, message); recordSaveError(sessionId, err); return false; }));
        /** The first save of this chat leaves the Engine's copies of its own questions out (`ChatStorageManager.begins`). */
        const beginSaving = (sessionId: string) => chatStorageManager.begins(sessionId, known => {
            const rows = withMemory(withMemory(known, unsavedMessages(sessionId)), get().sessions[sessionId]?.messages ?? []);
            return withoutDeleted(sessionId, rows).filter(row => !isTemporaryRow(row) && (row.sender !== 'assistant' || row.text || row.thinking || row.toolCalls?.length));
        });
        /** Changes one answer. It is found by its id: the last message can be another one, and a deleted answer changes nothing. */
        const changeAnswer = (sessionId: string, messageId: string, change: (message: ChatMessage) => Partial<ChatMessage>) => set(state => {
            const session = state.sessions[sessionId], at = session?.messages.findIndex(message => message.id === messageId) ?? -1;
            if (!session || at < 0 || session.messages[at].sender !== 'assistant') return state;
            const messages = [...session.messages];
            messages[at] = { ...messages[at], ...change(messages[at]) };
            return { sessions: { ...state.sessions, [sessionId]: { ...session, updatedAt: Date.now(), messages } } };
        });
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
        streamingMessageId: null,
        setStreamingSession: (sessionId, messageId) => set({ streamingSessionId: sessionId, streamingMessageId: messageId ?? null }),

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

                const restored = await restoreTyped().catch(error => { console.warn('[ChatStore] Messages from before could not be saved yet:', error); return new Map<string, string>(); });
                const index = await chatStorageManager.loadSessionsIndex();
                const sessionsMap: Record<string, ChatSession> = {};
                if (index && index.sessions && index.sessions.length > 0) {
                    for (const s of index.sessions) {
                        sessionsMap[s.id] = sessionFromIndexItem(restored.has(s.id) ? { ...s, lastMessagePreview: restored.get(s.id)!.slice(0, 60) } : s);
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
                            savedPage(routeChatId, MESSAGE_PAGE_SIZE),
                        ]);
                        const msgs = page.messages;
                        if (meta || msgs.length > 0) {
                            sessionsMap[routeChatId] = sessionFromRecoveredPage(routeChatId, meta, msgs, page.total);
                        }
                    } catch {}
                }

                // An answer that is written goes on in the chat as it is here: the saved one has not its last words
                const writing = get().streamingSessionId, written = writing ? get().sessions[writing] : undefined;
                if (written) sessionsMap[written.id] = written;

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
                widget: options?.widget,
                section: options?.section,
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

            if (newSession.isIncognito) privateIds.add(id);
            else {
                beginSaving(id);
                if (activate) pushChatRoute(id);
                syncSessionMeta(newSession);
                syncIndexToStorage(updatedSessions, get().activeSessionId);
            }
            return id;
        },

        loadMessages: async (sessionId) => {
            const session = get().sessions[sessionId];
            if (!session || session.messages.length) return;
            const { messages, total } = await savedPage(sessionId, MESSAGE_PAGE_SIZE);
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

        loadOlderMessages: sessionId => loadOlderPage(sessionId, MESSAGE_PAGE_SIZE, get, set),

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
            localOnly: id => privateIds.has(id),
            failed: (id, error) => {
                toast.error(`Chat deletion incomplete: ${errorMessage(error)}. The entry remains; retry when ready.`);
            },
            removed: sessionId => set((state) => {
                forgetWrites(sessionId);
                privateIds.delete(sessionId);
                const { [sessionId]: _gone, ...saveErrors } = state.saveErrors;
                const newSessions = { ...state.sessions };
                delete newSessions[sessionId];
                const newActive = state.activeSessionId === sessionId
                    ? null
                    : state.activeSessionId;
                if (state.activeSessionId === sessionId) pushChatRoute(null);
                return {
                    sessions: newSessions,
                    activeSessionId: newActive,
                    saveErrors,
                };
            }),
        }),

        addMessage: (sessionId, message) => {
            const newMessage: ChatMessage = {
                ...message,
                id: generateMessageId(),
            };
            // Only the Engine wrote what is loaded of this chat, in a call, or nothing is loaded or saved yet: this can be the App's first message in it
            const before = get().sessions[sessionId];
            if (before && !before.isIncognito && !chatStorageManager.isFresh(sessionId)
                && before.messages.every(row => isTemporaryRow(row) || row.id.startsWith('engine-message:'))) beginSaving(sessionId);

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
                const chat = get().sessions[sessionId];
                if (chat) keepUntilSaved(chat, newMessage);
                void saveMessage(sessionId, newMessage).then(saved => saved && syncIndexToStorage(get().sessions, get().activeSessionId));
            }
        },

        finalizeAssistantMessage: async (sessionId, messageId) => {
            const session = get().sessions[sessionId];
            if (!session || session.isIncognito) return;
            const answer = session.messages.find(message => message.id === messageId);
            if (!answer || answer.sender !== 'assistant') return;

            // Do not persist empty placeholders
            if (!answer.text && !answer.thinking && (!answer.toolCalls || answer.toolCalls.length === 0)) {
                return;
            }

            // Atomic append of completed assistant turn
            if (!(await saveMessage(sessionId, answer))) return;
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

        appendAnswerText: (sessionId, messageId, token) =>
            changeAnswer(sessionId, messageId, message => ({ text: message.text + token })),

        appendAnswerThinking: (sessionId, messageId, token) =>
            changeAnswer(sessionId, messageId, message => message.toolCalls?.length
                ? { postToolThinking: (message.postToolThinking || '') + token }
                : { thinking: (message.thinking || '') + token }),

        putAnswerTool: (sessionId, messageId, toolCall) => changeAnswer(sessionId, messageId, message => {
            const tools = message.toolCalls || [];
            return {
                toolCalls: tools.some(tool => tool.id === toolCall.id)
                    ? tools.map(tool => tool.id === toolCall.id ? { ...tool, ...toolCall } : tool)
                    : [...tools, { ...toolCall, status: toolCall.status || 'running' }]
            };
        }),

        putAnswerToolResult: (sessionId, messageId, toolResult) => changeAnswer(sessionId, messageId, message => {
            const tools = message.toolCalls || [];
            const status = (toolResult.status || 'completed') as 'completed' | 'failed';
            const latencyMs = toolResult.latency_ms !== undefined ? Math.round(toolResult.latency_ms) : undefined;
            if (tools.length === 0) return {
                toolCalls: [{
                    id: toolResult.id,
                    name: toolResult.name || 'execute_tool',
                    category: toolResult.category || 'skill',
                    status,
                    result: toolResult.result,
                    logs: toolResult.logs,
                    latencyMs,
                    iconSvg: toolResult.iconSvg
                }]
            };
            const found = tools.findIndex(tool => tool.id === toolResult.id || tool.id.includes(toolResult.id) || toolResult.id.includes(tool.id));
            // A result with an unknown id belongs to the last call
            const at = found >= 0 ? found : tools.length - 1;
            return {
                toolCalls: tools.map((tool, index) => index !== at ? tool : {
                    ...tool,
                    status,
                    result: toolResult.result,
                    logs: toolResult.logs || tool.logs,
                    latencyMs: latencyMs ?? tool.latencyMs,
                    iconSvg: toolResult.iconSvg || tool.iconSvg
                })
            };
        }),

        setAnswerPermission: (sessionId, messageId, req) => changeAnswer(sessionId, messageId, message => {
            // A second call in the same answer must not hide the first one's outcome
            const previous = message.permissionRequest;
            const earlier = previous && previous.requestId !== req.requestId
                ? [...(message.earlierPermissionRequests ?? []), previous]
                : message.earlierPermissionRequests;
            return { permissionRequest: req, ...(earlier && { earlierPermissionRequests: earlier }) };
        }),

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

        setAnswerTelemetry: (sessionId, messageId, telemetry) => {
            const now = new Date();
            const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
            changeAnswer(sessionId, messageId, message => ({ time: message.time || timeStr, telemetry }));
        },

        updateMessage: (sessionId, messageIndex, updater) => {
            let updatedMessage: ChatMessage | undefined;
            set((state) => {
                const session = state.sessions[sessionId];
                // A mark on a temporary row would save a spoken answer a second time, beside the logged one
                if (!session?.messages[messageIndex] || isTemporaryRow(session.messages[messageIndex])) return state;
                const messages = [...session.messages], changed = updater(messages[messageIndex]);
                // The same message back: nothing is drawn and nothing is saved
                if (changed === messages[messageIndex]) return state;
                messages[messageIndex] = changed;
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
                void track(sessionId, chatStorageManager.deleteMessages(sessionId, deletedIds)
                    .then(() => { markDeleted(sessionId, deletedIds); clearSaveFailure(sessionId); })
                    .catch(err => { markDeleteFailed(sessionId, deletedIds); recordSaveError(sessionId, err); }));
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
                // A write that failed meanwhile keeps the banner
                return !hasFailedWrites(sessionId);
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

        setAnswerFinishReason: (sessionId, messageId, finishReason) => changeAnswer(sessionId, messageId, () => ({ finishReason }))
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
        // The first read of an Engine with login on fails until the user gives a key.
        window.addEventListener('engine-credential-changed', () => {
            if (useChatStore.getState().historyError) void useChatStore.getState().hydrateFromStorage();
        });
    }
    historyStartup ??= useChatStore.getState().hydrateFromStorage()
            .then(() => import('../../services/storage/chatRetentionRunner'))
            .then(({ startChatRetention }) => startChatRetention())
            .catch(err => console.warn('[ChatStore] Chat history cleanup could not start:', err));
}
