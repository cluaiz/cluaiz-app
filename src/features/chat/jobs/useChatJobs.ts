import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatJob, ToolCallData } from '@cluaiz/ui/chat';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { decideApproval } from '../../../api/engine/permission/approvals';
import { workApi, type WorkChat, type WorkJob } from '../../../api/engine/work/work.api';
import { useChatStore } from '../../../store/chat/useChatStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useProfileAccess } from '../../profile/ProfileAccessState';
import { reasonText } from '../call/callNotes';
import { isTransient, refusalOf } from '../call/openCall';
import { agentMessages } from './agentMessages';
import { agentNameOf, jobStatus } from './jobResult';
import { JobWatch, closeFinished, isWorking, useJobStore } from './jobStore';

const NONE: WorkJob[] = [];
/** So many of the last messages of an agent are read for its steps. */
const STEP_MESSAGES = 50;

/** The first words of a message. */
const titleOf = (message: string): string => { const line = message.trim().split('\n')[0]; return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line; };

/** One line for the list: what the agent does now, or why it failed. */
export function toChatJob(job: WorkJob): ChatJob {
    const status = jobStatus(job.status), step = status === 'failed' ? job.reason : status === 'working' ? job.text?.trim().split('\n').at(-1) : undefined;
    return { id: job.task_id, title: job.title, agent: agentNameOf(job), status,
        ...(job.status === 'input_required' && job.approval ? { approval: { id: job.approval.approval_id, toolName: job.approval.tool, parameters: job.approval.parameters } } : {}), step: step || undefined,
        startedAt: Date.parse(job.created_at) || undefined, endedAt: job.ended_at ? Date.parse(job.ended_at) || undefined : undefined };
}

export interface ChatJobs {
    /** Newest first; a reason is in words. */
    list: WorkJob[];
    cards: ChatJob[];
    approvals: { id: string; toolName: string; parameters?: unknown }[];
    /** Something happened to a job: read the list now. */
    poke(): void;
    /** Resolves when the results that belong before a message that is sent now are in the chat; it waits 2 s at most. */
    settled(): Promise<void>;
    stop(id: string): Promise<void>;
    /** Answers a job's waiting call; false when it is not one of a job. */
    decide(approvalId: string, approved: boolean, reason?: string, remember?: 'chat'): Promise<boolean>;
    /** Gives an agent its next message; it keeps its conversation. */
    goOn(job: WorkJob, message: string): Promise<void>;
    dismiss(): void;
    /** What an agent did for its last message. */
    steps(id: string): Promise<ToolCallData[]>;
}

/** The agents that work for the open chat. `tell` shows the user why something could not be done. */
export function useChatJobs(chatId: string | null, enabled: boolean, tell: (text: string) => void, approvalMode?: string): ChatJobs {
    const projectId = useChatStore(state => chatId ? state.sessions[chatId]?.engineProjectId : undefined);
    // Another Engine, or another sign-in: what was read before is not theirs
    const connection = useConnectionStore(state => `${state.protocol}:${state.getBaseUrl()}`), signIn = useProfileAccess(state => state.credentialEpoch);
    const source = `${connection} ${signIn}`, read = useRef(source);
    const all = useJobStore(state => chatId ? state.jobs[chatId] ?? NONE : NONE), closed = useJobStore(state => state.closed);
    const watch = useRef<JobWatch | null>(null), latest = useRef({ tell, approvalMode });
    latest.current = { tell, approvalMode };
    /** Approvals the user has answered: their cards go at once, not with the next list. */
    const [answered, setAnswered] = useState<Record<string, true>>({});
    /** The message to an agent that may have reached the Engine: sent again, it keeps its number and is one job. */
    const sent = useRef<{ key: string; request_id: string } | null>(null);
    const chat = useMemo<WorkChat>(() => ({ session_id: chatId ?? '', ...(projectId ? { project_id: projectId } : {}) }), [chatId, projectId]);
    useEffect(() => {
        if (read.current !== source) { read.current = source; useJobStore.setState({ jobs: {}, closed: {}, open: null }); }
        if (!chatId || !enabled) return;
        const mine = watch.current = new JobWatch(chat);
        return () => { mine.stop(); if (watch.current === mine) watch.current = null; };
    }, [chat, enabled, source]); // eslint-disable-line react-hooks/exhaustive-deps

    return useMemo(() => {
        const list = (enabled ? all : NONE).map(job => job.reason ? { ...job, reason: reasonText(job.reason) } : job);
        const poke = async () => { await watch.current?.poke(); };
        const now = (which: (job: WorkJob) => boolean) => (useJobStore.getState().jobs[chat.session_id] ?? NONE).find(which);
        return {
            list, poke: () => void poke(), settled: async () => { await watch.current?.settled(); },
            dismiss: () => { if (chatId) closeFinished(chatId); },
            cards: list.filter(job => isWorking(job) || !closed[job.task_id])
                .map(job => toChatJob(job.approval && answered[job.approval.approval_id] ? { ...job, status: 'working', approval: null } : job)),
            approvals: list.flatMap(job => job.status === 'input_required' && job.approval && !answered[job.approval.approval_id]
                ? [{ id: job.approval.approval_id, toolName: `${job.title}: ${job.approval.tool}`, parameters: job.approval.parameters }] : []),
            steps: async id => {
                const job = now(item => item.task_id === id);
                if (!job) return [];
                const talk = agentMessages((await chatRecordsApi.messages(job.session_id, STEP_MESSAGES)).messages);
                return talk.slice(talk.map(message => message.role).lastIndexOf('user') + 1).flatMap(message => message.toolCalls ?? []);
            },
            stop: async id => {
                let failed: unknown;
                try { await workApi.cancel(chat, id); } catch (error) { failed = error; }
                await poke();
                // It may have ended by itself, or the request was done and only its reply was lost
                const job = now(item => item.task_id === id);
                if (failed && job && isWorking(job)) latest.current.tell(`The agent could not be stopped: ${errorMessage(failed)}`);
            },
            decide: async (id, approved, feedback, remember) => {
                if (!list.some(job => job.approval?.approval_id === id)) return false;
                try { await decideApproval(approved, { request_id: id, ...(feedback ? { feedback } : {}), ...(remember ? { remember } : {}) }); }
                catch (error) {
                    await poke();
                    // The question is still open: the card stays and shows why
                    if (!(error instanceof CepError && error.code === -32004) && now(job => job.approval?.approval_id === id)) throw error;
                    latest.current.tell('That question is over: it was answered already, or nobody answered it in time.');
                }
                setAnswered(ids => ({ ...ids, [id]: true }));
                void poke();
                return true;
            },
            goOn: async (job, message) => {
                const key = JSON.stringify([job.session_id, message]), { approvalMode: approval_mode } = latest.current;
                const request_id = sent.current?.key === key ? sent.current.request_id : crypto.randomUUID();
                sent.current = { key, request_id };
                const ask = () => workApi.start({ ...chat, request_id, message, title: titleOf(message), agent: job.agent ?? job.session_id.split('/').at(-1), ...(job.model ? { model: job.model } : {}), ...(approval_mode ? { approval_mode } : {}) });
                try { await ask().catch(error => { if (isTransient(error)) return ask(); throw error; }); }
                catch (error) {
                    // An answer, also a no: the next try is a new request
                    if (!isTransient(error)) sent.current = null;
                    void poke();
                    if (refusalOf(error).type === 'agent_busy') throw new Error('This agent still works. Wait until it is done, or stop it, then send your message again.');
                    throw error;
                }
                sent.current = null;
                await poke();
            },
        };
    }, [all, closed, answered, chat, chatId, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
}
