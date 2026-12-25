import { chatBelongs } from './chatChanges.ts';
import type { ChatRow, ChatView } from './chatRecords.ts';
import type { Lead, LeadView } from './leadRecords.ts';
import { stageOf } from './leadStages.ts';
import { DAY, ME, SAMPLE_FORMS, SAMPLE_NOW } from './sampleRows.ts';

/** What the views and changes of the sample mean; the real server decides this for real chats */
export const CHAT_VIEWS: Record<ChatView, (row: ChatRow) => boolean> = {
    all: () => true, unread: row => row.unread_operator_count > 0, needs_person: row => row.mode === 'handoff', mine: row => row.assignee_user_id === ME,
    ai: row => row.mode === 'ai', favourites: row => row.favourite, archived: row => row.archived_at !== null, blocked: row => row.blocked_at !== null,
};
export const chatInView = (row: ChatRow, view: string): boolean => CHAT_VIEWS[view as ChatView](row) && chatBelongs(row, view);

const today = new Date(SAMPLE_NOW).toISOString().slice(0, 10);
const outcome = (row: Lead) => stageOf(row.stage, SAMPLE_FORMS.find(form => form.id === row.form_id)).outcome;
export const LEAD_VIEWS: Record<LeadView, (row: Lead) => boolean> = {
    all: () => true, new_today: row => row.created_at >= SAMPLE_NOW - (SAMPLE_NOW % DAY), follow_up_due: row => row.next_follow_up !== null && row.next_follow_up <= today,
    mine: row => row.owner_user_id === ME, no_answer: row => row.first_answered_at === null, won: row => outcome(row) === 'won', lost: row => outcome(row) === 'lost',
};
