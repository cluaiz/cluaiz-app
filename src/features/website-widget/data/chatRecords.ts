/** Records of the Inbox as the server sends them. Times are milliseconds. */

export type ChatView = 'all' | 'unread' | 'needs_person' | 'mine' | 'ai' | 'favourites' | 'archived' | 'blocked';
export type Sender = 'visitor' | 'ai' | 'operator' | 'system';
export type Delivery = 'sent' | 'delivered' | 'read';
export type MessageKind = 'text' | 'file' | 'voice' | 'form' | 'note' | 'system';

/** One answer of a form. `label` and `kind` are copied when the form is sent, so it keeps its meaning after the field changes. */
export interface Answer { field_id: string; label: string; kind: string; value: string | boolean | string[] | null }

export interface LastMessage {
    id: string;
    sender: Sender;
    sender_user_id?: string;
    sender_name?: string;
    kind: MessageKind;
    text: string;
    created_at: number;
    /** Only for messages of the AI and the team */
    delivery?: Delivery;
}

export interface ChatRow {
    session_id: string;
    org_id: string;
    widget_id: string;
    visitor_id: string;
    /** The server raises it with every change; an answer with a lower one is late */
    version: number;
    mode: 'ai' | 'handoff' | 'human';
    status: 'open' | 'waiting' | 'closed';
    assignee_user_id: string | null;
    assignee_name: string | null;
    visitor_name: string | null;
    visitor_phone: string | null;
    visitor_email: string | null;
    last_message: LastMessage | null;
    last_activity_at: number;
    unread_operator_count: number;
    waiting_since: number | null;
    last_seen_at: number | null;
    page_url: string | null;
    pinned_at: number | null;
    favourite: boolean;
    archived_at: number | null;
    blocked_at: number | null;
    muted_until: number | null;
    tags: string[];
    lead_id: string | null;
    lead_stage: string | null;
    /** Only in the answer to a search */
    match_count?: number;
    match?: { field: string; text: string; ranges: [start: number, end: number][] };
}

export interface ChatMessage extends LastMessage {
    reply_to?: { id: string; sender_name: string; text: string };
    /** Emoji to the ids of the people who chose it */
    reactions?: Record<string, string[]>;
    attachments?: { id: string; name: string; type: string; size: number; url: string; seconds?: number }[];
    form?: { form_id: string; title: string; answers: Answer[] };
    /** kind `system`: what happened, and who did it */
    event?: 'claimed' | 'released' | 'assigned' | 'closed' | 'opened' | 'handoff_requested' | 'handoff_timeout';
    deleted?: boolean;
}

export interface MessagePage { messages: ChatMessage[]; older_cursor: string | null; newer_cursor: string | null }

export interface ChatChange {
    pinned?: boolean;
    favourite?: boolean;
    archived?: boolean;
    blocked?: boolean;
    muted_until?: number | null;
    read?: boolean;
    assignee_user_id?: string | null;
    add_tags?: string[];
    remove_tags?: string[];
}

/** Two browsers of one person: a reference, so it can be split again. No message is moved. */
export interface PersonLink {
    id: string;
    person_id: string;
    visitor_id: string;
    matched_on: 'email' | 'phone' | 'by_hand';
    /** The visitor proved the address with a code. Until then only the team sees both histories */
    verified: boolean;
    created_at: number;
    split_at: number | null;
}

/** Everything known about a visitor. A field that was never stored is left out by the server. */
export interface Person {
    person_id: string;
    visitor_ids: string[];
    links?: PersonLink[];
    name?: string; phone?: string; email?: string; company?: string;
    city?: string; country?: string; approximate?: boolean;
    device?: string; os?: string; browser?: string; language?: string; time_zone?: string;
    first_seen_at?: number; last_seen_at?: number; visit_count?: number;
    referrer?: string;
    pages?: { url: string; title?: string; at: number }[];
    lead_id?: string; lead_stage?: string; tags?: string[]; notes?: string;
    earlier_chats?: { session_id: string; started_at: number; last_message: string; status: string }[];
    summary?: { text: string; made_at: number };
    consent?: { tracking: boolean; at: number; text_version: string };
}
