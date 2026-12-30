import { listTools } from '../../../api/engine/tools/catalog';
import { useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import type { Dispatch, SetStateAction } from 'react';
import { useChatStore } from '../../../store/chat/useChatStore';
import { isProfileViewer, useProfileAccess } from '../../profile/ProfileAccessState';
import type { ChatMessage } from '../../../store/chat/useChatStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { errorMessage } from '../../../api/client/errors';
import { chatStorageManager } from '../../../services/storage/ChatStorageManager';
import { buildChatHistory, chatControlOptions, chatHistoryOptions, finalizeChatModelLoad, hasNonTextPayload, processingLabel, reduceChatModelLoading, selectChatContext, type PrivateChatMode } from '../utils/chatRequest';
import type { useChatTelemetry } from './useChatTelemetry';
import { soundManager } from '../../../services/sound/soundManager';
import { expireApproval, messageApprovals, receiveChatApproval, withdrawApproval } from '../approvals';
import { chatRequestModel, isProviderModel, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useSystemEventsStore } from '../../../store/engine/useSystemEventsStore';
import { appendChatLoadActivity } from '../utils/chatLoadActivity';
import { soundOptions } from '../utils/modelSound';
import { createDraftChat } from '../utils/draftChat';
import { maybeGenerateChatTitle } from '../utils/chatTitleGenerator';
import { endedTools } from '../utils/endedTools';
import { answerEnded, openWhileAsking } from '../../../store/chat/answerEnd';
import { notifyWorkToolFinished } from '../../../core/workFileChanges';
import { keepBeforeChat } from '../../../store/chat/typedMessages';
import { useProjectStore, waitForWorkspaceWrites } from '../../../store/workspace/useProjectStore';
import { waitForProject } from '../utils/codeWait';
import { projectsApi } from '../../../api/engine/projects/projects.api';
import { activeChatControls } from '../../../store/chat/activeChatControls';
import { codeRequest, codeTool, type CodeTool } from '../utils/codeRequest';
import { withSubject, type ChatSubject } from '../utils/chatSubject';

type Reply = { text: string; messageIndex: number; type?: 'message' } | null;
interface SendState {
    inputValue: string;
    setInputValue: Dispatch<SetStateAction<string>>;
    replyingTo: Reply;
    setReplyingTo: Dispatch<SetStateAction<Reply>>;
    isIncognito: boolean;
    privateMode?: PrivateChatMode;
    messages: ChatMessage[];
    telemetry: ReturnType<typeof useChatTelemetry>;
    subject?: ChatSubject;
    codeRoot?: string;
}

let creatingChat = false;

/** An answer is drawn this often at most: a fast model writes more pieces than a screen shows pictures (as in a call, `spokenTurns.ts`). */
const DRAW_MS = 80;
/** New words are saved at most this much later, and no more often, so an App that ends meanwhile loses little of a half-written answer. */
const SAVE_MS = 2000;

/** Owns one chat request's progress, error recovery and conversation updates. */
export function useChatSend({ inputValue, setInputValue, replyingTo, setReplyingTo, isIncognito, privateMode = 'personalized', messages, telemetry, subject, codeRoot }: SendState) {
    const { startStreaming, endStreaming, recordToken, recordToolExecution, setBreakdown, syncSessionTokens } = telemetry;
    const [processing, setProcessing] = useState<{ sessionId: string; label: string; loadingModel?: string } | null>(null);
    // Check before a retry/edit can remove messages, and before opening a new chat.
    const canSendCode = () => {
        if (codeRoot === undefined) return true;
        const editor = useProjectStore.getState();
        const { activeSessionId, sessions, draftProjectId, draftOrgId } = useChatStore.getState();
        const session = activeSessionId ? sessions[activeSessionId] : undefined;
        const id = activeSessionId ? session?.engineProjectId : draftProjectId;
        if (codeRoot && id && !isIncognito && !session?.isIncognito && !session?.archived &&
            (activeSessionId || !draftOrgId) && editor.activeProjectId === id && editor.getActiveProject()?.rootPath === codeRoot) return true;
        toast.error('The Code project changed. Reopen the project chat and try again.');
        return false;
    };
    const checkCodeHistory = async (sessionId: string, rows: ChatMessage[]) => {
        const session = useChatStore.getState().sessions[sessionId];
        if (!codeRoot || !session?.engineProjectId || session.messages !== rows) return false;
        try {
            await waitForWorkspaceWrites(codeRoot);
            const record = await projectsApi.get(session.engineProjectId);
            if (record.id === session.engineProjectId && record.work_dir === codeRoot) return true;
            toast.error('The Code project changed. Reopen the project chat and try again.');
        } catch (error) {
            toast.error(errorMessage(error));
        }
        return false;
    };
    // Two checks may finish together. Re-read the rows synchronously before changing them.
    const historyStillCurrent = (sessionId: string, rows: ChatMessage[]) => {
        const latest = useChatStore.getState();
        const live = latest.sessions[sessionId];
        return latest.activeSessionId === sessionId && !latest.streamingSessionId && !creatingChat &&
            live?.messages === rows && !isProfileViewer(useProfileAccess.getState().identity, live.orgId) && canSendCode();
    };
    const handleSendMessage = async (customText?: string, options?: import('../../../core/engine').SendChatOptions, onAccepted?: () => void, edit?: { rows: ChatMessage[]; apply: () => void }) => {
        if (!canSendCode()) return;
        // Snapshot the open file before any async chat creation or model boot.
        const workspace = codeRoot ? useProjectStore.getState() : undefined;
        const project = workspace?.getActiveProject();
        const profile = codeRoot ? useProfileAccess.getState() : undefined;
        const code = project && project.rootPath === codeRoot && workspace?.activeProjectId
            ? { id: workspace.activeProjectId, file: project.activeFilePath || null } : null;
        const textToSend = typeof customText === 'string' ? customText : inputValue;
        const hasAttachments = Boolean((options?.attachments && options.attachments.length > 0) || (options?.parts && options.parts.length > 0));
        if (creatingChat || (!textToSend.trim() && !replyingTo && !hasAttachments)) return;
        const messageText = textToSend || (replyingTo ? 'Replying to context...' : '');

        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

        const store = useChatStore.getState();
        let sessionId = store.activeSessionId;
        if (isProfileViewer(useProfileAccess.getState().identity, (sessionId ? store.sessions[sessionId]?.orgId : undefined) ?? store.draftOrgId)) return;

        // The engine answers one chat at a time: another chat's answer must finish (or be stopped) first
        const busy = store.streamingSessionId;
        if (busy && busy !== sessionId) {
            const title = store.sessions[busy]?.title || 'another chat';
            toast.info(`"${title}" is still answering. Wait for it to finish, or open it and stop it.`);
            return;
        }

        if (edit) {
            if (!sessionId || !await checkCodeHistory(sessionId, edit.rows) || !historyStillCurrent(sessionId, edit.rows)) return;
            edit.apply();
        }

        if (!sessionId) {
            creatingChat = true;
            const inBox = isIncognito ? undefined : keepBeforeChat(messageText);
            try {
                sessionId = await createDraftChat(isIncognito);
                if (isIncognito) store.updateSession(sessionId, s => ({ ...s, privateMode }));
            } catch (error) {
                toast.error(`Could not start the chat. ${errorMessage(error)}`);
                inBox?.();
                return;
            } finally {
                creatingChat = false;
            }
            // The user may have opened another chat while sessions.create was pending.
            // Keep that chat's composer and do not send an invisible request.
            if (useChatStore.getState().activeSessionId !== sessionId) { inBox?.(); return; }
            // The chat keeps it from its first message on, a moment from now in the same step
            inBox?.();
        } else if (isIncognito) {
            store.updateSession(sessionId, s => ({ ...s, isIncognito: true, privateMode }));
        }

        if (codeRoot && (!code || isIncognito || useChatStore.getState().sessions[sessionId]?.engineProjectId !== code.id)) {
            toast.error('The Code project changed. Reopen the project chat and try again.');
            return;
        }

        const replyContext = replyingTo ? {
            text: replyingTo.text,
            sender: (replyingTo.messageIndex !== undefined && messages[replyingTo.messageIndex]?.sender) || 'assistant'
        } : undefined;

        store.addMessage(sessionId, {
            sender: 'user',
            text: messageText,
            replyTo: replyContext,
            attachments: options?.attachments,
            parts: options?.parts,
            time: timeStr,
            date: now.getTime()
        });
        const userId = useChatStore.getState().sessions[sessionId]?.messages.slice(-1)[0]?.id;
        const askedFrom = openWhileAsking(sessionId);

        // The model this request runs on, the same one the composer sends: a provider's model or the Engine's chat model.
        const currentModelName = options?.model || chatRequestModel(useEngineStore.getState().permissions?.chat_models?.text);
        const modelProvider = isProviderModel(currentModelName, useProvidersStore.getState().providers) ? 'cloud' : 'local';

        // Create the assistant row before waiting for the engine.
        store.addMessage(sessionId, {
            sender: 'assistant',
            text: '',
            thinking: '',
            model: currentModelName,
            time: '',
            date: now.getTime()
        });
        store.updateSession(sessionId, s => ({
            ...s,
            model: currentModelName,
            modelProvider,
        }));
        const assistantId = useChatStore.getState().sessions[sessionId]?.messages.slice(-1)[0]?.id ?? '';
        /** The answer as it is now; undefined once it is deleted. It need not be the last message */
        const answerNow = () => useChatStore.getState().sessions[sessionId]?.messages.find(message => message.id === assistantId);
        const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
            const current = useChatStore.getState();
            const items = current.sessions[sessionId]?.messages || [];
            const idx = items.findIndex(message => message.id === assistantId);
            if (idx >= 0) current.updateMessage(sessionId, idx, updater);
        };
        // Pieces of the answer that are not in the chat yet
        let words = '', thoughts = '', drewAt = 0, due: ReturnType<typeof setTimeout> | undefined;
        // What is in the chat and not saved. The end of the answer saves it whole, so then `over` stops these saves
        let unsaved = false, over = false, saveDue: ReturnType<typeof setTimeout> | undefined;
        const saveSoon = () => { if (over) return; unsaved = true; saveDue ??= setTimeout(saveNow, SAVE_MS); };
        const draw = () => {
            clearTimeout(due);
            due = undefined;
            if (!words && !thoughts) return;
            const current = useChatStore.getState();
            drewAt = performance.now();
            if (thoughts) current.appendAnswerThinking(sessionId, assistantId, thoughts);
            if (words) current.appendAnswerText(sessionId, assistantId, words);
            words = thoughts = '';
            saveSoon();
        };
        const saveNow = () => {
            draw();
            clearTimeout(saveDue);
            saveDue = undefined;
            if (!unsaved || over) return;
            unsaved = false;
            // A new object of the same message is saved
            updateAssistant(message => ({ ...message }));
        };
        /** The page closes: the queue of the saves ends with it, so this one goes beside the queue. */
        const saveLeaving = () => {
            draw();
            const message = answerNow();
            if (message && !useChatStore.getState().sessions[sessionId].isIncognito && (message.text || message.thinking || message.toolCalls?.length)) void chatStorageManager.appendLeaving(sessionId, message).catch(() => { });
        };
        const stopSaves = () => { over = true; clearTimeout(saveDue); globalThis.window?.removeEventListener?.('pagehide', saveLeaving); };
        const drawSoon = () => {
            const left = drewAt + DRAW_MS - performance.now();
            if (left <= 0) draw(); else due ??= setTimeout(draw, left);
        };
        let terminalSeen = false;
        /** The questions for a yes or no; a deleted answer has them no more */
        const asked: string[] = [];
        let thinkingStartTime: number | null = null;
        let thinkingDurationSec: string | undefined = undefined;
        let numbers: ReturnType<typeof endStreaming> | undefined;
        /** The numbers of this answer, counted to its first end */
        const endNumbers = () => numbers ??= endStreaming(assistantId);
        /** What the chat waits for. It is drawn at its newest answer, so an earlier one does not change it */
        const showProcessing: typeof setProcessing = next => { if (useChatStore.getState().streamingMessageId === assistantId) setProcessing(next); };
        const failRequest = (detail: string) => {
            if (terminalSeen) return;
            terminalSeen = true;
            draw();
            stopSaves();
            const finalStats = endNumbers();
            showProcessing(null);
            // Deleted meanwhile: there is no answer that could have failed
            if (!answerNow()) return;
            if (thinkingStartTime !== null && thinkingDurationSec === undefined) {
                thinkingDurationSec = ((performance.now() - thinkingStartTime) / 1000).toFixed(1);
            }
            const current = useChatStore.getState();
            if (finalStats && finalStats.tokens > 0) {
                current.setAnswerTelemetry(sessionId, assistantId, finalStats);
            }
            const items = current.sessions[sessionId]?.messages || [];
            const userIndex = items.findIndex(message => message.id === userId);
            if (userIndex >= 0) {
                current.updateMessage(sessionId, userIndex, message =>
                    hasNonTextPayload(message) ? { ...message, finishReason: 'error' } : message);
            }
            updateAssistant(message => ({
                ...message, finishReason: 'error', time: timeStr,
                ...(thinkingDurationSec && !message.thinkingDuration ? { thinkingDuration: thinkingDurationSec } : {}),
                ...(message.modelLoad?.status === 'loading' ? { modelLoad: { ...message.modelLoad, status: 'interrupted' } } : {}),
                text: `${message.text ? `${message.text}\n\n` : ''}Request failed: ${detail}`
            }));
            current.finalizeAssistantMessage(sessionId, assistantId);
            soundManager.playError();
        };

        setInputValue('');
        setReplyingTo(null);
        onAccepted?.();
        soundManager.playSend();

        const unsubscribeLoad = modelProvider === 'local' && currentModelName
            ? useSystemEventsStore.subscribe((state, previous) => {
                if (state.loadEvents === previous.loadEvents || !state.loadEvents.some(event => event.data.model === currentModelName)) return;
                updateAssistant(message => {
                    const modelLoad = appendChatLoadActivity(message.modelLoad, currentModelName, state.loadEvents);
                    return modelLoad === message.modelLoad ? message : { ...message, modelLoad };
                });
            })
            : undefined;
        globalThis.window?.addEventListener?.('pagehide', saveLeaving);
        let waiting: ReturnType<typeof setInterval> | undefined;
        let lastActivity = Date.now();
        let engine: typeof import('../../../core/engine').cluaizEngine | undefined, request: { signal: AbortSignal; end: () => void } | undefined;
        try {
            const { cluaizEngine } = await import('../../../core/engine');
            engine = cluaizEngine;
            const { signal } = request = cluaizEngine.begin(assistantId);
            const stopped = new Promise<'stopped'>(done => signal.addEventListener('abort', () => done('stopped'), { once: true }));
            startStreaming(assistantId);
            useChatStore.getState().setStreamingSession(sessionId, assistantId);
            const loadingModel = modelProvider === 'local' ? currentModelName : undefined;
            showProcessing({ sessionId, label: 'Waiting for engine', loadingModel });
            if (useEngineStore.getState().permissions?.lazy_load_model) {
                // The start can take long; Stop ends the turn meanwhile
                await Promise.race([cluaizEngine.boot(), stopped]);
                if (signal.aborted) return;
            }
            // Build conversation history from the active session for context memory
            const currentSession = useChatStore.getState().sessions[sessionId];
            // The whole chat, also the saved messages older than the loaded page (Engine positions)
            const sessionMessages = await Promise.race([useChatStore.getState().historyMessages(sessionId), stopped]);
            if (sessionMessages === 'stopped') return;
            const sound = await Promise.race([soundOptions(sessionMessages, currentModelName, userId), stopped]);
            if (sound === 'stopped') return;
            const contextOptions = { preservePlainUserErrors: true, ...sound };
            const contextMessages = selectChatContext(sessionMessages, contextOptions);
            const conversationMessages = buildChatHistory(sessionMessages, contextOptions);

            const isPrivateSession = Boolean(currentSession?.isIncognito);
            const effectivePrivateMode: PrivateChatMode = currentSession?.privateMode ?? privateMode;
            const unpersonalized = isPrivateSession && effectivePrivateMode === 'unpersonalized';
            const requestOptions = withSubject(options, subject);
            let projectTools: CodeTool | undefined;
            if (code) {
                // A removed project can fall back to the open workspace in older Engines.
                // Retry a read only. A failed send may already have run tools.
                const checkScope = () => {
                    const now = useProfileAccess.getState();
                    if (now.identityPending || now.credentialEpoch !== profile?.credentialEpoch ||
                        now.identity?.user?.id !== profile?.identity?.user?.id ||
                        now.identity?.working_org !== profile?.identity?.working_org ||
                        useChatStore.getState().activeSessionId !== sessionId ||
                        useProjectStore.getState().activeProjectId !== code.id) {
                        throw new Error('The Code session changed. Reopen the project chat and try again.');
                    }
                };
                const record = await Promise.race([waitForProject(code.id, signal, label => {
                    showProcessing({ sessionId, label });
                }, checkScope), stopped]);
                if (record === 'stopped' || signal.aborted) return;
                checkScope();
                const catalog = await Promise.race([listTools('skill', signal).catch(() => null), stopped]);
                if (signal.aborted || catalog === 'stopped') return;
                checkScope();
                projectTools = catalog ? codeTool(catalog) : undefined;
                // The project lookup may have taken several retries. Include edits made while waiting.
                await Promise.race([waitForWorkspaceWrites(codeRoot!), stopped]);
                if (signal.aborted) return;
                checkScope();
                const live = useChatStore.getState().sessions[sessionId];
                const active = useProjectStore.getState();
                if (isPrivateSession || isProfileViewer(useProfileAccess.getState().identity, live?.orgId) || live?.archived || live?.isIncognito || live?.engineProjectId !== code.id ||
                    currentSession?.engineProjectId !== code.id || active.activeProjectId !== code.id ||
                    active.getActiveProject()?.rootPath !== codeRoot || record.id !== code.id || record.work_dir !== codeRoot) {
                    throw new Error('The Code project changed. Reopen the project chat and try again.');
                }
            }
            const chatOptions = {
                ...requestOptions,
                ...(code ? codeRequest(code.file, requestOptions, projectTools) : {}),
                ...(unpersonalized ? { system_prompt: undefined } : {}),
                model: currentModelName,
                session_id: isPrivateSession ? undefined : sessionId,
                project_id: isPrivateSession ? undefined : currentSession?.engineProjectId,
                ...chatHistoryOptions(options, isPrivateSession, effectivePrivateMode),
                messages: conversationMessages
            };

            const promptToSend = replyContext ? `[In reply to: "${replyContext.text}"]\n\n${messageText}` : messageText;

            // Deleted or stopped before the request went out
            if (!answerNow() || signal.aborted) return;
            // The Engine writes the request into its own log too; the first save of the chat leaves the copies out. Instructions of the user go first and move each message by one
            if (!isPrivateSession) chatStorageManager.asks(sessionId, sessionMessages, conversationMessages.length - (chatOptions.system_prompt && conversationMessages[0]?.role !== 'system' ? 0 : 1), conversationMessages[conversationMessages.length - 1]?.content);
            if (code) {
                lastActivity = Date.now();
                showProcessing({ sessionId, label: 'Waiting for engine', loadingModel });
                waiting = setInterval(() => {
                    const seconds = Math.floor((Date.now() - lastActivity) / 1000);
                    if (!terminalSeen && !signal.aborted && seconds >= 10) {
                        showProcessing({ sessionId, label: 'Waiting for response · ' + seconds + 's' });
                    }
                }, 1000);
            }
            await cluaizEngine.send(promptToSend, chatOptions, (chunk) => {
                if (code && Date.now() - lastActivity >= 10000) {
                    showProcessing(previous => previous?.label?.startsWith('Waiting for response · ') ? null : previous);
                }
                lastActivity = Date.now();
                // Everything but more text comes after the text before it
                if (chunk === '[DONE]' || (typeof chunk === 'object' && !chunk.reasoning && !chunk.content)) draw();
                const liveStore = useChatStore.getState();
                if (chunk === '[DONE]') {
                    if (terminalSeen) return;
                    terminalSeen = true;
                    stopSaves();
                    showProcessing(null);
                    const finalStats = endNumbers();
                    if (!answerNow()) return;
                    const now = new Date();
                    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

                    if (thinkingStartTime !== null && thinkingDurationSec === undefined) {
                        thinkingDurationSec = ((performance.now() - thinkingStartTime) / 1000).toFixed(1);
                    }

                    if (finalStats && finalStats.tokens > 0) {
                        liveStore.setAnswerTelemetry(sessionId, assistantId, finalStats);
                    }
                    updateAssistant(m => ({
                        ...m,
                        time: m.time || timeStr,
                        ...(thinkingDurationSec ? { thinkingDuration: thinkingDurationSec } : {})
                    }));
                    syncSessionTokens(useChatStore.getState().sessions[sessionId].messages);
                    liveStore.finalizeAssistantMessage(sessionId, assistantId);
                    void maybeGenerateChatTitle({ sessionId, model: currentModelName });
                    soundManager.playComplete();
                    const finalAnswer = answerNow()?.text || '';
                    soundManager.notifyBackground('Cluaiz Assistant', {
                        body: finalAnswer.slice(0, 100).trim() || 'Response completed.'
                    });
                    return;
                }
                if (terminalSeen) return;
                if (typeof chunk === 'object' && chunk.error) {
                    failRequest(chunk.error.message);
                    return;
                }
                if (typeof chunk === 'object' && chunk.processing) {
                    const p = chunk.processing;
                    if (p.stage === 'model_loading') {
                        updateAssistant(message => ({
                            ...message,
                            modelLoad: reduceChatModelLoading(message.modelLoad, p, currentModelName),
                        }));
                        if (p.load && p.load.kind !== 'unloaded') {
                            showProcessing(p.state === 'completed' || p.load.kind === 'loaded' ? null : {
                                sessionId, label: processingLabel(p, contextMessages), loadingModel
                            });
                        } else if (p.state === 'completed' || p.state === 'failed' || p.state === 'reused') {
                            showProcessing(prev => prev?.label === 'Loading model' ? null : prev);
                        } else {
                            showProcessing({ sessionId, label: processingLabel(p, contextMessages), loadingModel });
                        }
                        return;
                    }
                    if (p.stage === 'request') {
                        showProcessing(previous => previous?.loadingModel ? previous : null);
                    } else {
                        showProcessing({
                            sessionId, label: processingLabel(p, contextMessages),
                            loadingModel: p.stage === 'queued' ? loadingModel : undefined,
                        });
                    }
                    return;
                }
                if (typeof chunk === 'object' && (chunk.engine || chunk.finishReason)) {
                    updateAssistant(message => {
                        const nextModelLoad = chunk.engine?.load
                            ? finalizeChatModelLoad(message.modelLoad, chunk.engine.load, currentModelName)
                            : message.modelLoad;
                        return {
                            ...message,
                            ...(chunk.engine?.context ? { contextReport: chunk.engine.context } : {}),
                            ...(chunk.engine?.load ? { modelLoad: nextModelLoad } : {}),
                            ...(chunk.finishReason ? { finishReason: chunk.finishReason } : {})
                        };
                    });
                    return;
                }

                // If chunk has contextTelemetry from SSE
                if (typeof chunk === 'object' && chunk.contextTelemetry) {
                    const telemetry = chunk.contextTelemetry.context_breakdown || chunk.contextTelemetry;
                    setBreakdown(telemetry);
                    return;
                }

                // If chunk has permissionRequest
                if (typeof chunk === 'object' && chunk.permissionRequest) {
                    asked.push(chunk.permissionRequest.requestId);
                    receiveChatApproval(sessionId, assistantId, chunk.permissionRequest);
                    return;
                }

                // If chunk has toolCall
                if (typeof chunk === 'object' && chunk.toolCall) {
                    // A tool can take minutes, and nothing is written meanwhile
                    saveNow();
                    liveStore.putAnswerTool(sessionId, assistantId, chunk.toolCall);
                    recordToolExecution(chunk.toolCall.name, undefined, 'running', chunk.toolCall.category, assistantId);
                    return;
                }

                // If chunk has toolResult
                if (typeof chunk === 'object' && chunk.toolResult) {
                    liveStore.putAnswerToolResult(sessionId, assistantId, chunk.toolResult);
                    saveSoon();
                    notifyWorkToolFinished(chatOptions.project_id);
                    recordToolExecution(chunk.toolResult.name || 'tool', chunk.toolResult.latency_ms, chunk.toolResult.status, chunk.toolResult.category, assistantId);
                    return;
                }

                const reasoning = typeof chunk === 'object' ? chunk.reasoning : undefined;
                const content = typeof chunk === 'object' ? chunk.content : chunk;
                if (!reasoning && !content) return;
                recordToken(`${reasoning || ''}${content || ''}`, assistantId);
                showProcessing(null);
                // Ensure any in-progress load card closes immediately once tokens/thinking begin
                updateAssistant(message => {
                    if (!message.modelLoad || message.modelLoad.status !== 'loading') return message;
                    if (message.modelLoad.steps.length === 0) return { ...message, modelLoad: undefined };
                    return {
                        ...message,
                        modelLoad: { ...message.modelLoad, status: 'loaded', percent: undefined }
                    };
                });

                if (reasoning) {
                    if (thinkingStartTime === null) {
                        thinkingStartTime = performance.now();
                    }
                    thoughts += reasoning;
                }
                if (content) {
                    if (thinkingStartTime !== null && thinkingDurationSec === undefined) {
                        thinkingDurationSec = ((performance.now() - thinkingStartTime) / 1000).toFixed(1);
                        updateAssistant(m => ({ ...m, thinkingDuration: thinkingDurationSec }));
                    }
                    words += content;
                }
                drawSoon();
            }, assistantId);
        } catch (error) {
            failRequest(errorMessage(error));
        } finally {
            request?.end();
            clearInterval(waiting);
            unsubscribeLoad?.();
            draw();
            stopSaves();
            const finalStats = endNumbers();
            if (thinkingStartTime !== null && thinkingDurationSec === undefined) {
                thinkingDurationSec = ((performance.now() - thinkingStartTime) / 1000).toFixed(1);
            }
            // The Engine waits for a yes or no only while this answer runs; another answer of the chat may go on. Before the
            // answer counts as over: `startApprovalExpiry` then marks what is still open, and nothing would be withdrawn
            const written = answerNow(), open = written ? messageApprovals(written).flatMap(({ requestId, status }) => status === 'pending' ? [requestId] : []) : asked;
            for (const requestId of open) (request?.signal.aborted ? withdrawApproval : expireApproval)(sessionId, requestId);
            const { streamingSessionId, streamingMessageId } = useChatStore.getState();
            if (streamingSessionId === sessionId && streamingMessageId === assistantId) {
                // An earlier question of this chat may still be answered
                const left = useChatStore.getState().sessions[sessionId]?.messages.filter(message => engine?.isAnswering(message.id)).pop()?.id;
                useChatStore.getState().setStreamingSession(left ? sessionId : null, left);
                setProcessing(null);
            }
            // Finalize partial thinking duration / telemetry or remove an empty assistant row after cancellation.
            const currentStore = useChatStore.getState();
            if (finalStats && finalStats.tokens > 0) {
                currentStore.setAnswerTelemetry(sessionId, assistantId, finalStats);
            }
            // A length stop can contain only reasoning. Keep the turn visible without
            // replaying tool calls or treating a partial answer as a completed edit.
            if (code && !request?.signal.aborted && answerNow()?.finishReason === 'length') {
                updateAssistant(m => ({
                    ...m,
                    text: [m.text, 'Response limit reached. Check the project files before continuing.']
                        .filter(Boolean).join('\n\n'),
                }));
            }
            const stopped = answerNow();
            if (code && !request?.signal.aborted && stopped?.finishReason === 'stop' &&
                !stopped.text?.trim() && stopped.toolCalls?.length) {
                updateAssistant(m => ({ ...m, text: 'The model stopped after a tool call without a final answer. Check the output before continuing.' }));
            }
            const answer = answerNow();
            if (answer && !answer.text && !answer.thinking && !answer.toolCalls?.length) {
                currentStore.deleteMessage(sessionId, currentStore.sessions[sessionId].messages.findIndex(message => message.id === assistantId));
            } else if (answer) {
                updateAssistant(m => ({
                    ...m,
                    ...(!m.time ? { time: timeStr } : {}),
                    ...(thinkingDurationSec && !m.thinkingDuration ? { thinkingDuration: thinkingDurationSec } : {}),
                    // Its result can no longer come
                    ...(m.toolCalls?.some(call => call.status === 'running') ? { toolCalls: endedTools(m.toolCalls) } : {}),
                    ...(m.modelLoad && m.modelLoad.status === 'loading'
                        ? { modelLoad: m.modelLoad.steps.length > 0 ? { ...m.modelLoad, status: 'interrupted', percent: undefined } : undefined }
                        : {}),
                }));
                currentStore.finalizeAssistantMessage(sessionId, assistantId);
                answerEnded(sessionId, assistantId, askedFrom);
            }
            void maybeGenerateChatTitle({ sessionId, model: currentModelName });
        }
    };

    const handleRetryMessage = async (assistantMsgIndex: number) => {
        const store = useChatStore.getState();
        const sessionId = store.activeSessionId;
        if (!sessionId) return;
        const session = store.sessions[sessionId];
        if (!session || !session.messages) return;
        if (isProfileViewer(useProfileAccess.getState().identity, session.orgId)) return;

        const targetAssistantMsg = session.messages[assistantMsgIndex];
        if (!targetAssistantMsg || !canSendCode()) return;
        // Before the failed turn is removed: the send below would be refused
        if (creatingChat || store.streamingSessionId) { toast.info('An answer is still being written. Wait for it to finish, then try again.'); return; }

        if (codeRoot && (!await checkCodeHistory(sessionId, session.messages) || !historyStillCurrent(sessionId, session.messages))) return;
        const retryControls = codeRoot ? chatControlOptions(activeChatControls()) : undefined;

        // Find the preceding user message
        let userPrompt = '';
        let userAttachments: any[] | undefined = undefined;
        let userParts: any[] | undefined = undefined;
        for (let i = assistantMsgIndex - 1; i >= 0; i--) {
            if (session.messages[i]?.sender === 'user') {
                userPrompt = session.messages[i].text || '';
                userAttachments = session.messages[i].attachments;
                userParts = session.messages[i].parts;
                break;
            }
        }

        // Check if there was partial text before the error marker
        let partialText = '';
        if (targetAssistantMsg.text) {
            const marker = 'Request failed:';
            const idx = targetAssistantMsg.text.indexOf(marker);
            if (idx > 0) {
                partialText = targetAssistantMsg.text.slice(0, idx).trim();
            }
        }

        if (partialText) {
            // RESUME FLOW:
            // 1. Keep the generated partial text and clear the error flag
            store.updateMessage(sessionId, assistantMsgIndex, m => ({
                ...m,
                finishReason: undefined,
                text: partialText
            }));

            // 2. Prompt model to continue from the exact cutoff point
            const continuationPrompt = `Please continue your response directly from where you stopped. Do not repeat previous text. Last sentence was: "${partialText.slice(-100)}"`;
            await handleSendMessage(continuationPrompt, retryControls);
        } else {
            // CLEAN RETRY FLOW:
            // 1. Remove the failed assistant message row and its user message turn
            // so re-sending it produces a clean, fresh turn without duplicating the user prompt.
            const userIdx = assistantMsgIndex - 1;
            const toDelete = userIdx >= 0 && session.messages[userIdx]?.sender === 'user'
                ? [userIdx, assistantMsgIndex]
                : [assistantMsgIndex];
            store.deleteMessages(sessionId, toDelete);

            // 2. Re-send original user prompt cleanly
            if (userPrompt || userAttachments || userParts) {
                await handleSendMessage(userPrompt, { ...retryControls, attachments: userAttachments, parts: userParts });
            }
        }
    };

    return { handleSendMessage, handleRetryMessage, processing };
}
