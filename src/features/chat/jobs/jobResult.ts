import type { ChatJobStatus, ChatWindowMessage } from '@cluaiz/ui/chat';
import type { WorkStatus } from '../../../api/engine/work/work.api';
import { isStartRow } from '../../../store/chat/temporaryRow';
import type { ChatMessage } from '../../../store/chat/types';
import { jobText } from './jobText';
import { useJobStore } from './jobStore';

const STATUS: Record<WorkStatus, ChatJobStatus> = { working: 'working', input_required: 'waiting', completed: 'done', failed: 'failed', cancelled: 'stopped' };

/** A state that this App does not know is not an end. */
export const jobStatus = (status: string): ChatJobStatus => STATUS[status as WorkStatus] ?? 'working';

/** The name people see; an older Engine tells the technical one only. */
export const agentNameOf = (job: { agent_name?: string; agent?: string | null; session_id?: string }): string | undefined => job.agent_name || job.agent || job.session_id?.split('/').at(-1) || undefined;

/** The card of a chat row that says what an agent does, asks, or brought back. A click opens the agent's own conversation. */
export function jobResult(message: ChatMessage): ChatWindowMessage['job'] {
    const { id, job } = message;
    if (!job) return undefined;
    const { task_id, title, status, now, step, startedAt, endedAt } = job;
    // The session of a row that was saved without it is in the list of the jobs
    const open = () => useJobStore.setState(state => ({ open: job.session_id ?? Object.values(state.jobs).flat().find(item => item.task_id === task_id)?.session_id ?? null }));
    return { title, text: jobText(message), agent: agentNameOf(job), status: jobStatus(now ?? status), step, startedAt, endedAt, part: isStartRow({ id }) ? 'start' : 'result', onOpen: open };
}
