import type { ModelLoadEvent } from '../../api/engine/models/models.types';
import type { EngineLoadReport } from '../../core/engine';

export interface CreateChatSessionOptions { incognito?: boolean; activate?: boolean; extensionId?: string; widget?: string; section?: string; projectId?: string; engineProjectId?: string;
    projectFileIds?: string[]; orgId?: string; }

/** A tool call that asked for the user's yes or no, and how it was answered */
export interface ChatPermissionRequest {
    requestId: string;
    toolName: string;
    category?: string;
    parameters?: any;
    status: 'pending' | 'approved' | 'rejected' | 'timeout';
    feedback?: string;
}

export interface ChatModelLoadState {
    status: 'loading' | 'loaded' | 'failed' | 'interrupted';
    model?: string;
    loadMs?: number;
    percent?: number;
    currentMessage?: string;
    steps: ModelLoadEvent[];
    plan?: EngineLoadReport;
}

export interface ChatMessageJob {
    task_id: string;
    title: string;
    /** As the Engine logged it; `input_required`: the row is a question for an approval. */
    status: string;
    /** The technical id of the agent, its shown name, and the session with its own conversation. */
    agent?: string;
    agent_name?: string;
    session_id?: string;
    /** For the view only: the status of the job now, what it does, and when it began and ended (ms). */
    now?: string;
    step?: string;
    startedAt?: number;
    endedAt?: number;
}

export interface ChatMessage {
    id: string;
    /** `job`: the result of an agent that worked beside the chat (`job` names it). */
    sender: 'user' | 'assistant' | 'system' | 'job';
    text: string;
    job?: ChatMessageJob;
    model?: string;
    /** A spoken answer that is still being written. Its row is never saved: the logged answer takes its place. */
    live?: boolean;
    thinking?: string;
    thinkingDuration?: number | string;
    postToolThinking?: string;
    postToolThinkingDuration?: number | string;
    toolCalls?: Array<{
        id: string;
        name: string;
        category?: string;
        arguments?: string;
        result?: string;
        logs?: string[];
        latencyMs?: number;
        status: 'running' | 'completed' | 'failed';
        iconSvg?: string;
    }>;
    /** The latest call of this answer that asked for the user's yes or no */
    permissionRequest?: ChatPermissionRequest;
    /** Calls of the same answer that asked before the latest one, oldest first, kept with their outcome */
    earlierPermissionRequests?: ChatPermissionRequest[];
    time: string;
    date: number; // Stored as timestamp
    reactions?: string[];
    pinned?: boolean;
    isBookmarked?: boolean;
    telemetry?: {
        tps: string;
        elapsed: string;
        ttft: string;
        tokens: number;
    };
    attachments?: Array<{ name: string; size?: number; type?: string; previewUrl?: string; seconds?: number; note?: string }>;
    parts?: Array<{ type: string; [key: string]: any }>;
    replyTo?: {
        text: string;
        sender?: string;
    };
    finishReason?: string;
    contextReport?: any;
    modelLoad?: ChatModelLoadState;
    /** A compaction card: the model's summary replaces the messages before it in later requests */
    compaction?: {
        summary: string;
        replacedMessages: number;
        auto: boolean;
        status: 'running' | 'done' | 'failed';
        error?: string;
        /** Ids of the messages the summary was written from (an earlier card's id stands for what it covered).
         *  Every other message is sent after the summary, wherever the card sits. Cards saved before this field
         *  cover the messages above them. */
        covers?: string[];
    };
}

export interface ChatSession {
    id: string;
    /** App-owned package identity; absent on ordinary chats. Not an Engine credential. */
    extensionId?: string;
    /** The automation whose ask or agent steps keep this chat (set by the Engine); absent on other chats */
    automation?: string;
    /** The session this chat belongs to: that of the automation whose step keeps it */
    parent?: string;
    /** What this chat was started beside, on a page of its own; absent on other chats */
    widget?: string;
    /** The App section this chat was started in (`agents`); absent on other chats */
    section?: string;
    /** Chat Project folder ID when this chat belongs to a Project */
    projectId?: string;
    engineProjectId?: string;
    orgId?: string;
    projectFileIds?: string[];
    title: string;
    avatar?: string;
    tags: string[];
    model?: string;
    modelProvider?: string;
    unread: number;
    pinned: boolean;
    pinnedAt?: number;
    favourite?: boolean;
    archived: boolean;
    /** When the chat was archived; the archive delete timer counts from here */
    archivedAt?: number;
    muted: boolean;
    createdAt: number;
    updatedAt: number;
    messages: ChatMessage[];
    hasOlderMessages?: boolean;
    lastMessagePreview?: string;
    messageCount?: number;
    isIncognito?: boolean;
    privateMode?: 'personalized' | 'unpersonalized';
    lastEngineContext?: any;
    droppedBoundaryMessageId?: string;
}

export interface ChatStore {
    sessions: Record<string, ChatSession>;
    activeSessionId: string | null;
    draftProjectId: string | undefined;
    draftOrgId: string | undefined;
    isHydrated: boolean;
    /** Why the Engine chat history could not be read; null when it loaded. */
    historyError: string | null;
    /** Per-session Engine message write failure shown in chat until cleared or retried. */
    saveErrors: Record<string, string>;
    isLoadingMessages: boolean;
    /** Chat whose answer is being generated now (it keeps streaming while another chat is open) */
    streamingSessionId: string | null;
    /** The message that is being written in that chat */
    streamingMessageId: string | null;
    setStreamingSession: (sessionId: string | null, messageId?: string) => void;

    // Actions
    hydrateFromStorage: () => Promise<void>;
    /** `incognito` = a private chat that is never written to storage */
    createNewSession: (initialTitle?: string, options?: CreateChatSessionOptions) => Promise<string>;
    switchSession: (sessionId: string | null, syncUrl?: boolean, draftProjectId?: string, draftOrgId?: string) => Promise<void>;
    openSavedSession: (sessionId: string) => Promise<void>;
    loadMessages: (sessionId: string) => Promise<void>;
    loadOlderMessages: (sessionId: string) => Promise<void>;
    /** Every message of the chat for a request: the loaded ones, after the saved ones not loaded yet. */
    historyMessages: (sessionId: string) => Promise<ChatMessage[]>;
    /** True only after acknowledged Engine and App storage cleanup; errors stay visible. */
    deleteSession: (sessionId: string, eligible?: () => boolean) => Promise<boolean>;
    finalizeAssistantMessage: (sessionId: string, messageId: string) => Promise<void>;

    addMessage: (sessionId: string, message: Omit<ChatMessage, 'id'>) => void;
    // What an answer being written brings. Each goes to that message by its id, and nowhere when the message is gone
    appendAnswerText: (sessionId: string, messageId: string, token: string) => void;
    appendAnswerThinking: (sessionId: string, messageId: string, token: string) => void;
    putAnswerTool: (sessionId: string, messageId: string, toolCall: {
        id: string;
        name: string;
        category?: string;
        arguments?: string;
        status: 'running' | 'completed' | 'failed';
        iconSvg?: string;
    }) => void;
    putAnswerToolResult: (sessionId: string, messageId: string, toolResult: {
        id: string;
        name?: string;
        category?: string;
        status?: 'completed' | 'failed';
        latency_ms?: number;
        result?: string;
        logs?: string[];
        output_result?: any;
        iconSvg?: string;
    }) => void;
    setAnswerTelemetry: (sessionId: string, messageId: string, telemetry: { tps: string; elapsed: string; ttft: string; tokens: number }) => void;
    setAnswerPermission: (sessionId: string, messageId: string, req: ChatPermissionRequest) => void;
    resolvePermissionRequest: (sessionId: string, requestId: string, decision: 'approved' | 'rejected' | 'timeout', feedback?: string) => void;
    updateMessage: (sessionId: string, messageIndex: number, updater: (msg: ChatMessage) => ChatMessage) => void;
    deleteMessage: (sessionId: string, messageIndex: number) => void;
    deleteMessages: (sessionId: string, messageIndices: number[]) => void;
    clearSaveError: (sessionId: string) => void;
    retrySaveMessages: (sessionId: string) => Promise<boolean>;
    updateSession: (sessionId: string, updater: (session: ChatSession) => ChatSession) => void;
    setSessionEngineContext: (sessionId: string, context: any, boundaryId?: string) => void;
    setAnswerFinishReason: (sessionId: string, messageId: string, finishReason: string) => void;
}

