import type { Answer } from './chatRecords.ts';

/** Records of Leads and Reports as the server sends them. Times are milliseconds, days are `YYYY-MM-DD`. */

export type LeadView = 'all' | 'new_today' | 'follow_up_due' | 'mine' | 'no_answer' | 'won' | 'lost';

export interface Lead {
    id: string;
    version: number;
    org_id: string;
    widget_id: string;
    visitor_id: string;
    person_id: string | null;
    session_id: string | null;
    name: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    /** null: it came from the chat */
    form_id: string | null;
    answers: Answer[];
    /** A stage id of the form */
    stage: string;
    stage_reason: string | null;
    won_by: 'ai' | 'person' | 'form' | null;
    owner_user_id: string | null;
    next_follow_up: string | null;
    tags: string[];
    source: 'chat' | 'form';
    score: number | null;
    score_reason: string | null;
    created_at: number;
    updated_at: number;
    last_activity_at: number;
    first_answered_at: number | null;
}

export interface FormField { id: string; kind: string; label: string; options?: string[] }
export interface Stage { id: string; label: string; outcome?: 'won' | 'lost' }

export interface LeadForm {
    id: string;
    name: string;
    fields: FormField[];
    /** Fields that were taken out of the form and still have answers */
    earlier_fields?: FormField[];
    stages?: Stage[];
    name_field_id?: string;
    removed: boolean;
}

export interface LeadNote { id: string; lead_id: string; text: string; author_user_id: string; created_at: number }

export type LeadEventKind = 'came_from' | 'page_seen' | 'question' | 'form_opened' | 'form_started' | 'form_sent' | 'handed_over'
    | 'stage_changed' | 'owner_changed' | 'follow_up_changed' | 'won' | 'lost';

export interface LeadEvent {
    id: string;
    visitor_id: string;
    lead_id: string | null;
    at: number;
    kind: LeadEventKind;
    /** `visitor`, `ai`, `system` or a user id */
    by: string;
    text?: string;
    form_id?: string;
    field_label?: string;
    from_stage?: string;
    to_stage?: string;
    reason?: string;
    page_url?: string;
}

/** A form that was opened and not sent. It never holds what was typed. */
export interface FormAttempt {
    id: string;
    version: number;
    visitor_id: string;
    session_id: string | null;
    form_id: string;
    state: 'opened' | 'started';
    last_field_id: string | null;
    last_field_label: string | null;
    opened_at: number;
    updated_at: number;
}

export interface LeadChange {
    stage?: string;
    stage_reason?: string | null;
    owner_user_id?: string | null;
    next_follow_up?: string | null;
    add_tags?: string[];
    remove_tags?: string[];
}

export interface ReportRequest { from: string; to: string; time_zone: string; page_url?: string; form_id?: string }
export interface ReportNumber { value: number; before: number | null }

/** A part the server cannot count is left out, so no number is shown without a source. */
export interface Report {
    numbers?: { visitors: ReportNumber; chats: ReportNumber; leads: ReportNumber; won: ReportNumber };
    steps?: { id: 'visited' | 'chat_opened' | 'form_started' | 'form_sent' | 'won'; count: number }[];
    chats_per_day?: { day: string; count: number }[];
    busy_hours?: { hour: number; count: number }[];
    team?: { solved_by_ai: number; handed_over: number; first_answer_ms: number | null; waiting_now: number };
    /** The most frequent ones; `unanswered_total` is how often it happened with all of them */
    unanswered?: { question: string; count: number; last_at: number }[];
    unanswered_total?: number;
    forms?: { form_id: string; name: string; opened: number; sent: number; left_at: { field_id: string; label: string; count: number }[] }[];
    pages?: { page_url: string; leads: number }[];
    places?: { place: string; leads: number }[];
}
