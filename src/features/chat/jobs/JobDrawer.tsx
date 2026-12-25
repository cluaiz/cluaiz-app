import { useEffect, useState } from 'react';
import { ChatAgentProfile, type ChatCall, type ChatWindowMessage } from '@cluaiz/ui/chat';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { errorMessage } from '../../../api/client/errors';
import type { WorkJob } from '../../../api/engine/work/work.api';
import { MarkdownRenderer } from '../../../components/connected/MarkdownRenderer';
import { isWorking } from './jobStore';
import { agentMessages } from './agentMessages';
import { toChatJob, type ChatJobs } from './useChatJobs';

/** An agent's own conversation is read again this often while it works. */
const EVERY_MS = 1000;
const LAST = 200;

/** The profile of one agent, with its conversation from the Engine. */
export function JobDrawer({ job, jobs, onClose, call }: { job: WorkJob; jobs: ChatJobs; onClose(): void; call?: ChatCall }) {
    const [messages, setMessages] = useState<ChatWindowMessage[]>([]);
    const [error, setError] = useState<string | null>(null);
    const working = isWorking(job), { approval } = job;
    useEffect(() => {
        let over = false, timer: ReturnType<typeof setTimeout> | undefined;
        const read = async () => {
            try {
                const page = await chatRecordsApi.messages(job.session_id, LAST);
                if (over) return;
                setMessages(agentMessages(page.messages));
                setError(null);
            } catch (failed) { if (!over) setError(errorMessage(failed)); }
            if (!over && working) timer = setTimeout(() => void read(), EVERY_MS);
        };
        void read();
        return () => { over = true; clearTimeout(timer); };
        // Read once more when the job has ended: its answer is in the log then
    }, [job.session_id, job.task_id, working]);

    return <ChatAgentProfile job={toChatJob(job)} messages={messages} onClose={onClose} call={call}
        notice={error ? `The conversation could not be read: ${error}` : job.reason}
        renderMarkdown={text => <MarkdownRenderer content={text} />}
        approvals={approval ? [{ id: approval.approval_id, toolName: approval.tool, parameters: approval.parameters }] : undefined}
        onDecideApproval={async (card, approved, reason, remember) => { await jobs.decide(card.id, approved, reason, remember); }}
        onStop={() => void jobs.stop(job.task_id)}
        onSend={async text => {
            try { await jobs.goOn(job, text); return true; } catch (failed) { setError(errorMessage(failed)); return false; }
        }} />;
}
