import type { Analytics, AnalyticsLive, AnalyticsRequest, AnalyticsSettings } from './analyticsRecords.ts';
import type { ChatChange, ChatMessage, ChatRow, ChatView, MessagePage, Person } from './chatRecords.ts';
import type { FormAttempt, Lead, LeadChange, LeadEvent, LeadForm, LeadNote, LeadView, Report, ReportRequest } from './leadRecords.ts';
import type { ChangeResult, DeleteResult, ListQuery, PageAnswer, PageRequest, Target } from './page.ts';

export type CountQuery<View extends string> = Omit<ListQuery<View>, 'sort'>;
export type Counts<By extends string> = Partial<Record<By, Record<string, number>>>;

export interface WidgetEvent { seq: number; kind: string; at_ms: number; session_id: string | null; lead_id?: string; form_id?: string; version?: number }

/** Where Inbox, Leads and Reports read from and write to. A page never knows which source it has, except `sample`. */
export interface WidgetSource {
    /** Made-up records. A page must say so on the screen. */
    readonly sample: boolean;
    /** The member the sample records call "me" */
    readonly sampleUser?: string;

    chats(request: PageRequest<ChatView>, signal?: AbortSignal): Promise<PageAnswer<ChatRow>>;
    chatCounts(query: CountQuery<ChatView>, by: ('view' | 'tag')[], signal?: AbortSignal): Promise<Counts<'view' | 'tag'>>;
    chat(sessionId: string, signal?: AbortSignal): Promise<ChatRow>;
    messages(sessionId: string, page: { before?: string; after?: string; limit?: number }, signal?: AbortSignal): Promise<MessagePage>;
    person(sessionId: string, signal?: AbortSignal): Promise<Person>;
    updateChats(target: Target, change: ChatChange): Promise<ChangeResult>;
    /** Deletes chats with their messages for good; leads stay. Only for an admin. No page may show a chat as deleted before this has answered */
    deleteChats(target: Target): Promise<DeleteResult>;
    /** False when this server cannot delete chats; asked before the control is offered */
    canDeleteChats(signal?: AbortSignal): Promise<boolean>;
    /** These three give null when the server did it but sent no complete row: read the chat again */
    claim(sessionId: string): Promise<ChatRow | null>;
    release(sessionId: string): Promise<ChatRow | null>;
    /** `clientMessageId` stays the same for a second try, so a message is never sent twice */
    reply(sessionId: string, content: string, clientMessageId: string): Promise<ChatRow | null>;
    note(sessionId: string, text: string): Promise<ChatMessage>;
    /** Everything the server has about one visitor; null when it has nothing. Only for an admin */
    exportVisitor(visitorId: string): Promise<Record<string, unknown> | null>;
    /** Deletes the chat, contact, leads and notes of one visitor for good. False: there was nothing (any more). Only for an admin */
    deleteVisitor(visitorId: string): Promise<boolean>;

    leads(request: PageRequest<LeadView>, signal?: AbortSignal): Promise<PageAnswer<Lead>>;
    leadCounts(query: CountQuery<LeadView>, by: ('form' | 'view' | 'stage')[], signal?: AbortSignal): Promise<Counts<'form' | 'view' | 'stage'>>;
    leadForms(signal?: AbortSignal): Promise<LeadForm[]>;
    lead(leadId: string, signal?: AbortSignal): Promise<{ lead: Lead; notes: LeadNote[] }>;
    leadEvents(leadId: string, cursor: string | null, signal?: AbortSignal): Promise<PageAnswer<LeadEvent>>;
    /** The view "Unfinished": forms that were opened and not sent */
    formAttempts(request: PageRequest, signal?: AbortSignal): Promise<PageAnswer<FormAttempt>>;
    updateLeads(target: Target, change: LeadChange, version?: number): Promise<ChangeResult>;
    addLeadNote(leadId: string, text: string): Promise<LeadNote>;

    report(request: ReportRequest, signal?: AbortSignal): Promise<Report>;
    /** Visits, pages and sources of the website. How much there is depends on the level the widget is set to */
    analytics(request: AnalyticsRequest, signal?: AbortSignal): Promise<Analytics>;
    /** Who is on the website now; only the level "live" knows it */
    analyticsLive(signal?: AbortSignal): Promise<AnalyticsLive>;
    /** Only the sample has its own setting; the real one is part of the widget on the server */
    readonly sampleAnalytics?: { read(): AnalyticsSettings; save(settings: AnalyticsSettings): Promise<void> };
    /** `reset`: events were missed, so every list has to be read again */
    events(after: number, waitMs: number, signal?: AbortSignal): Promise<{ events: WidgetEvent[]; cursor: number; reset: boolean }>;
}

/** The event of the server for a chat that somebody deleted */
export const CHAT_DELETED = 'conversation.deleted';
/** The server knows no such chat or lead (any more). Every other error says nothing about that. */
export const isNotThere = (error: unknown): boolean => (error as { code?: unknown } | null | undefined)?.code === -32004;

/** The server lacks a method, or a parameter of it. A page turns the control off and says so; it never shows an empty list for it. */
export class NotSupported extends Error {
    readonly method: string;
    readonly parameter?: string;
    constructor(method: string, parameter?: string) {
        super(parameter ? `This server does not support "${parameter}" in ${method}.` : `This server does not support ${method}.`);
        this.name = 'NotSupported';
        this.method = method;
        this.parameter = parameter;
    }
}
