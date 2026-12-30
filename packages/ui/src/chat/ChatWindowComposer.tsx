import React from 'react';
import { Loader2, Square } from '../icon/lucide';
import { ChatApprovalPicker, type ChatApprovalMode } from './ChatApprovalPicker';
import { ChatApprovalCards, type ChatApprovalDecision, type ChatPendingApproval } from './ChatApprovalCards';
import { ChatAttachMenu, type ChatToolItem } from './ChatAttachMenu';
import { ChatComposerContent } from './ChatComposerContent';
import { ToolIcon } from '../icon/ToolIcon';
import { ChatEffortPopover } from './ChatEffortPopover';
import { ChatComposer } from './ChatComposer';
import { getEffortConfig } from './effort';
import { useEffortSparkCanvas } from './useEffortSparkCanvas';
import { ChatSettingsDialog, type ChatSamplingSettings } from './ChatSettingsDialog';
import { ChatComposerTabs, type ChatQueuedPrompt } from './ChatComposerTabs';
import { AttachmentStagingDeck, type AttachmentPreviewAsset, type StagedAttachment } from './AttachmentStagingDeck';
import { ChatVoiceButton } from './ChatVoiceButton';
import { ChatJobCards, agentName, type ChatJob } from './ChatJobCards';
import { ChatCallTop, isCallLive, type ChatCall } from './ChatCallView';
import { ChatContextRing, type ChatContextMeterProps } from './ChatContextMeter';
import { ChatAgentsMenu, type ChatAgentsMenuProps } from './ChatAgentsMenu';
import { ChatCallButtons } from './ChatCallControls';
import { ChatCallStage, useCallPanel } from './ChatCallStage';
import { useReducedMotion } from '../motion/useReducedMotion';
import { ChatOfflineNotice, type ChatOfflineNoticeProps } from './ChatOfflineNotice';
import type { VoicePillStopReason } from './VoicePill';
import { chatPart, resolveChatMenuItems, type ChatMenuItems } from './chatItems';
import { modelAcceptList, modelAccepts, type ChatModelInputs } from './modelInputs';
import { fieldParts, withoutSent, type FieldContent } from './fieldText';
import { useComposerFiles, type ChatFileRejectReason } from './useComposerFiles';
import { jumpToChatMessage } from './textRange';
import { InlinePromptInput, type InlineRefChipData, type InlinePromptInputHandle, type MentionItem } from './InlinePromptInput';

/** A tool's own icon: its SVG, else its logo URL, else its first letter */
const defaultToolLogo = (tool: ChatToolItem) => <ToolIcon name={tool.name} svg={tool.icon_svg} url={tool.icon_url} />;

/** What a send carries besides the text: the staged files, the picked skills (chips and @) and the project paths in the text. */

export interface ChatSendExtra {
    attachments: StagedAttachment[];
    skills: string[];
    files: { path: string; lineRange?: string; name: string }[];
    /** The quote chips; the text has them as "quote". */
    quotes?: { quote: string; messageIndex?: number }[];
    /** Set on a prompt that waited in the queue: the chat it was written for (`queueFor`, or null). It is never the answer to `editing`. */
    queuedFor?: string | null;
}

/** The composer from outside (ChatWindow's composerRef): voice turns, "insert into chat" from other screens. */
export interface ChatWindowComposerHandle {
    focus(): void;
    clear(): void;
    getText(): string;
    /** Replaces the field's text. */
    setText(text: string): void;
    insertText(text: string): void;
    /** Text from a message as a quote chip at the caret; clicking the chip jumps back to that message. */
    insertQuote(text: string, messageIndex?: number): void;
    /** A project file or folder as a chip in the text. */
    insertPath(path: string, isFolder?: boolean, name?: string, lineRange?: string): void;
    /** Text as a pasted-text card in the deck; false when files are off. */
    stageText(text: string, name?: string): boolean;
    /** `seconds` marks a screen recording of that length: its card plays in a loop. `sound`: somebody can be heard in it. */
    stageFiles(files: File[], extra?: { seconds?: number; sound?: boolean }): void;
    /** Puts a message that was not sent back in, below what is written now: text with its chips, files and skills. */
    restore(text: string, extra: ChatSendExtra): void;
    /** Sends the field, or this text in place of it. */
    send(text?: string): void;
    /** The field as it would be sent: text, project paths and skills. */
    getContent(): { text: string; files: { path: string; lineRange?: string; name: string }[]; skills: string[] };
}

export interface ChatWindowComposerProps {
    placeholder?: string;
    /** The placeholder stays in the empty field while it has the focus. Default false. */
    placeholderOnFocus?: boolean;
    /**
     * Send: the text and its extras. Return false (or a promise of false) when it was not sent: the message stays in the
     * field, or comes back into it when the field was cleared or the message came from the queue. Anything else clears
     * what was sent; what was added while a promise was open stays.
     */
    onSend?(text: string, extra: ChatSendExtra): void | boolean | Promise<unknown>;
    /** A message that was not sent, when this composer is gone and cannot keep it; also each prompt of its own queue when it goes away. */
    onUnsent?(text: string, extra: ChatSendExtra): void;
    /** The open chat. When it changes, the prompts of the composer's own queue come back into the box: they were written for the other chat. */
    queueFor?: string | null;
    onStop?(): void;
    streaming?: boolean;
    disabled?: boolean;
    isPrivate?: boolean;
    /** Empty chat: wider box with the animated glow. */
    floating?: boolean;
    /** The field's text on every change. */
    onTextChange?(text: string): void;
    /** The composer handle (focus, setText, insertPath, stageText, send). */
    composerRef?: React.Ref<ChatWindowComposerHandle>;
    /** The "@" list in the field. Default: the skills, plugins and connectors of `tools`. */
    mentionItems?: MentionItem[];
    /** The "/" list in the field (none by default). The typed "/text" is removed before onSlashPick. */
    slashItems?: MentionItem[];
    onSlashPick?(item: MentionItem): void;
    /** Draws a file, folder or skill chip in the text (the App's chip has a hover preview). */
    renderChip?(chip: { id: string; data: InlineRefChipData; onRemove(): void }): React.ReactNode;

    showAttach?: boolean;
    /** Your own + menu; without it ChatAttachMenu is drawn from `tools`. */
    attachMenu?: React.ReactNode;
    /** The + menu's Skills, Plugins and Connectors; a section whose list is left out is hidden. */
    tools?: { skills?: ChatToolItem[]; plugins?: ChatToolItem[]; mcp?: ChatToolItem[] };
    /** Rows of the + menu: a list, or a function of the built-in sections (upload, skills, plugins, mcp, think_mode, settings). */
    attachMenuItems?: ChatMenuItems;
    /** "Browse Skills / Plugins / Connectors" in the + menu submenus. */
    onBrowseTools?(section: 'skills' | 'plugins' | 'mcp'): void;
    /** Thinking Mode in the + menu; shown with onThinkModeChange. */
    thinkMode?: 'auto' | 'on' | 'off';
    onThinkModeChange?(mode: 'auto' | 'on' | 'off'): void;
    /** Chat settings in the + menu and the effort popover; shown with onOpenSettings or onChatSettingsChange. */
    showSettings?: boolean;
    /** The Upload row. Default on while files can go somewhere (onUpload, onFiles, or onSend with the built-in staging). */
    showUpload?: boolean;
    onUpload?(): void;
    /** Files picked or dropped, after the model filter. Without `attachments` the composer also stages them itself and sends them in onSend's extra. */
    onFiles?(files: File[]): void;
    /** File types the built-in picker allows, as in <input accept>: 'image/*' only images, 'video/*' only videos, '.pdf,.txt'. Default: the model's inputs, else every file. */
    accept?: string;
    /** More than one file per pick. Default true. */
    multiple?: boolean;
    /** What the chosen model takes as input. Sets the picker's file types (unless accept is given), drops files the
     *  model cannot read or that pass maxFileBytes, takes images and video out of the deck when the model loses vision,
     *  and fills the Upload row's info (inputs, limit, docs). */
    modelInputs?: ChatModelInputs;
    /** One short line on the card of a screen recording in the deck: what the chosen model gets of its sound. */
    recordingNote?(sound: boolean): string;
    /** The Upload row's info line (inputs, file limit, docs links, "Docs only"). Default true; shown with modelInputs. */
    showUploadInfo?: boolean;
    /** Files left out: the model does not take the kind, over the size limit, or an archive / program ('blocked'). */
    onFilesRejected?(files: File[], reason: ChatFileRejectReason): void;
    /** Archives and programs (.zip, .exe...) pass the filter. Default false. */
    allowBlockedFiles?: boolean;
    /** A long paste; return true when you took it. Default: a pasted-text card in the deck. */
    onPasteLargeText?(text: string): boolean;
    /** Text-only chat (an extension chat): the + button is disabled with this title, drops and long pastes are refused. */
    textOnly?: boolean | string;
    /** Draws a tool's icon in the + menu, the @ list and the skill chip; default ToolIcon (its SVG, logo URL or first letter). */
    toolLogo?(tool: ChatToolItem): React.ReactNode;
    /** What the + button does: 'menu' opens the + menu (upload, skills, plugins...), 'picker' opens the file picker straight away. Default 'menu'. */
    attachMode?: 'menu' | 'picker';
    /** Your own settings screen; without it "Chat settings" opens ChatSettingsDialog. */
    onOpenSettings?(): void;
    /** The settings dialog's open state, when the host keeps it (another screen opens it). */
    settingsOpen?: boolean;
    onSettingsOpenChange?(open: boolean): void;
    /** The chat's run settings in ChatSettingsDialog; without them the dialog keeps its own. */
    chatSettings?: ChatSamplingSettings;
    onChatSettingsChange?(patch: Partial<ChatSamplingSettings>): void;
    /** Reset in the settings dialog; default every field back to Auto through onChatSettingsChange. */
    onResetChatSettings?(): void;
    /** "For this chat." (true, default) or "For new chats." (false) in the dialog. */
    chatSettingsForThisChat?: boolean;
    /** The text written when the thinking budget runs out (settings dialog, Thinking). Saved with onBudgetMessageChange. */
    budgetMessage?: string;
    onBudgetMessageChange?(text: string): void;
    /** Files waiting to be sent, when the host keeps them; without it the composer stages files itself. */
    attachments?: StagedAttachment[];
    onRemoveAttachment?(id: string): void;
    onExpandPastedText?(item: StagedAttachment): void;
    onUpdateAttachmentContent?(id: string, content: string): void;
    onPreviewAttachment?(asset: AttachmentPreviewAsset): void;
    /** The model selector when the window puts it in the composer. */
    modelSelector?: React.ReactNode;
    showApproval?: boolean;
    approval?: ChatApprovalMode;
    onApprovalChange?(mode: ChatApprovalMode): void;
    showEffort?: boolean;
    effort?: string | number;
    onEffortChange?(level: string): void;
    showVoice?: boolean;
    /** Your own voice control; without it ChatVoiceButton (VoicePill with waveform) is drawn. */
    voice?: React.ReactNode;
    /** Recording: the pill opens with the waveform and the time, and the composer border glows. */
    voiceActive?: boolean;
    voiceProcessing?: boolean;
    /** Live voice level 0..1 for the waveform. */
    voiceLevel?: number;
    /** What has been heard since the microphone started: the field shows its text from before plus this. */
    voiceText?: string;
    onVoiceStart?(): void;
    onVoiceStop?(reason: VoicePillStopReason): void;
    /** The user typed or pasted while recording: stop and drop what is not typed yet. */
    onVoiceCancel?(): void;
    showSend?: boolean;
    /** Voice calls: the round button is Call while there is nothing to send, and a running call is the top part of the box. */
    call?: ChatCall;
    /** Agents that work beside this chat, and those that are done: an item of the tool row with a list of what each one does. A question of an agent stands on the box. */
    jobs?: ChatJob[];
    onOpenJob?(id: string): void;
    onStopJob?(id: string): void;
    /** What an agent did until now, for its row in the list. */
    loadJobSteps?: ChatAgentsMenuProps['loadSteps'];
    /** How full the context is: a ring in the tool row, with its details. */
    context?: ChatContextMeterProps;

    /** Cards on top of the box: your own node for calls waiting for approval. */
    approvals?: React.ReactNode;
    /** Calls waiting for approval as cards on the box (Reason, Reject, Allow in this chat, Approve). */
    pendingApprovals?: ChatPendingApproval[];
    onDecideApproval?: ChatApprovalDecision;
    /** "Allow in this chat" on the approval cards. Default true. */
    allowApprovalInChat?: boolean;
    /** Who asks in the approval cards. Default "The model". */
    approvalFrom?: string;
    /** Your last message being edited: its text goes into the field and an Edit card sits on top. */
    editing?: { messageIndex: number; text: string } | null;
    onCancelEdit?(): void;
    /** The message or selection being answered: a Reply card on top. */
    replyingTo?: { text: string; messageIndex: number; type?: 'message' } | null;
    onCancelReply?(): void;
    /** A click on the Reply card; default scrolls to the message and flashes the quoted text. */
    onJumpToReplyTarget?(messageIndex: number, text?: string): void;
    /** A send while an answer streams waits in a queue (Steer, edit, remove on each card) and goes out when it ends. Default true. */
    queueWhileStreaming?: boolean;
    /** The queue, when the host keeps it; without it the composer keeps its own. */
    queue?: ChatQueuedPrompt[];
    /** Accept a prompt into a controlled queue. Return false to retain the draft. */
    onEnqueue?(item: ChatQueuedPrompt & { extra: ChatSendExtra }): boolean | void;
    onSteer?(item: ChatQueuedPrompt): void;
    onEditQueued?(item: ChatQueuedPrompt): void;
    onRemoveQueued?(id: string): void;
    /** The Engine is offline: the status line with Retry over the field; the field and Send are off. */
    offline?: ChatOfflineNoticeProps | null;
    /** Files dropped on the box, in place of the built-in staging. */
    onDropFiles?(files: File[]): void;
}

type Queued = ChatQueuedPrompt & { extra: ChatSendExtra };

/**
 * The composer a ChatWindow draws when no `composer` is passed: ComposerFrame + ChatComposerContent with the
 * App's + menu, approval picker, effort popover, voice and Send, and the App's behaviour: file staging with the
 * model filter, project-path chips, the queue while an answer streams, edit back into the field, dictation into
 * the field, approval cards. Every value the host does not control is kept here.
 */
export function ChatWindowComposer({ placeholder = 'Ask AI...', placeholderOnFocus, onSend, onUnsent, queueFor, onStop, streaming = false, disabled = false, isPrivate, floating, onTextChange, composerRef,
    mentionItems, slashItems, onSlashPick, renderChip, showAttach, attachMenu, tools, attachMenuItems, onBrowseTools, thinkMode: thinkValue, onThinkModeChange, showSettings, showUpload, onUpload, onFiles, accept, multiple = true,
    attachMode = 'menu', modelInputs, recordingNote, showUploadInfo = true, onFilesRejected, allowBlockedFiles, onPasteLargeText, textOnly,
    toolLogo = defaultToolLogo,
    onOpenSettings, settingsOpen, onSettingsOpenChange, chatSettings, onChatSettingsChange, onResetChatSettings, chatSettingsForThisChat, budgetMessage, onBudgetMessageChange,
    attachments, onRemoveAttachment, onExpandPastedText, onUpdateAttachmentContent, onPreviewAttachment, modelSelector,
    showApproval, approval, onApprovalChange, showEffort, effort, onEffortChange,
    showVoice, voice, voiceActive = false, voiceProcessing = false, voiceLevel = 0, voiceText, onVoiceStart, onVoiceStop, onVoiceCancel, showSend, call, jobs, onOpenJob, onStopJob, loadJobSteps, context,
    approvals, pendingApprovals, onDecideApproval, allowApprovalInChat, approvalFrom, editing = null, onCancelEdit, replyingTo = null, onCancelReply, onJumpToReplyTarget,
    queueWhileStreaming = true, queue, onEnqueue, onSteer, onEditQueued, onRemoveQueued, onDropFiles, offline }: ChatWindowComposerProps) {
    const input = React.useRef<InlinePromptInputHandle>(null);
    const fileInput = React.useRef<HTMLInputElement>(null);
    const filesOff = Boolean(textOnly);
    const files = useComposerFiles({ input, controlled: attachments, modelInputs, allowBlocked: allowBlockedFiles, off: filesOff,
        onRejected: onFilesRejected, onFiles, onPasteLargeText });
    // "@" in the field lists the tools of the + menu (as the App does) unless the owner passes its own mentionItems
    const mentions = React.useMemo<MentionItem[]>(() => mentionItems ?? [
        ...(tools?.skills ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Skill', icon: toolLogo(t) })),
        ...(tools?.plugins ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Plugin', icon: toolLogo(t) })),
        ...(tools?.mcp ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Connector', icon: toolLogo(t) })),
    ], [mentionItems, tools, toolLogo]); // eslint-disable-line react-hooks/exhaustive-deps
    // Files can go somewhere: the owner's picker, the owner's handler, or the built-in staging that onSend carries
    const canStage = !filesOff && Boolean(onFiles || (onSend && !attachments));
    const upload = chatPart(showUpload, onUpload ?? (canStage || undefined)) ? (onUpload ?? (() => fileInput.current?.click())) : undefined;
    const pickAccept = accept ?? (modelInputs ? modelAcceptList(modelInputs) : undefined);
    const tool = (name: string) => [...(tools?.skills ?? []), ...(tools?.plugins ?? []), ...(tools?.mcp ?? [])].find(t => t.name === name || t.id === name);
    const attachRef = React.useRef<HTMLDivElement>(null), attachButton = React.useRef<HTMLButtonElement>(null), effortRef = React.useRef<HTMLDivElement>(null);
    const [text, setTextState] = React.useState('');
    const [attachOpen, setAttachOpen] = React.useState(false), [effortOpen, setEffortOpen] = React.useState(false);
    const [ownApproval, setOwnApproval] = React.useState<ChatApprovalMode>('');
    const [ownEffort, setOwnEffort] = React.useState<string | number>('medium');
    const [thinkMode, setThinkMode] = React.useState('auto');
    /** The check marks of the + menu. What is sent is the chips in the field. */
    const [skills, setSkills] = React.useState<string[]>([]);
    const [dragging, setDragging] = React.useState(false);
    const [ownSettingsOpen, setOwnSettingsOpen] = React.useState(false);
    const [ownSettings, setOwnSettings] = React.useState<ChatSamplingSettings>({});
    const [budget, setBudget] = React.useState(budgetMessage ?? '');
    React.useEffect(() => { setBudget(budgetMessage ?? ''); }, [budgetMessage]);
    const [ownQueue, setOwnQueue] = React.useState<Queued[]>([]);
    /** The queue as it is now; the state draws it. */
    const queueRef = React.useRef(ownQueue);
    const changeQueue = (change: (now: Queued[]) => Queued[]) => { queueRef.current = change(queueRef.current); setOwnQueue(queueRef.current); };
    const isSettingsOpen = settingsOpen ?? ownSettingsOpen;
    const setSettingsOpen = (open: boolean) => { setOwnSettingsOpen(open); onSettingsOpenChange?.(open); };
    const openSettings = onOpenSettings ?? (() => setSettingsOpen(true));
    // The show rule (chatPart): a part that only reports to a callback is drawn only when that callback is given
    const settingsOn = chatPart(showSettings, onOpenSettings ?? onChatSettingsChange ?? onSettingsOpenChange);
    const thinkOn = Boolean(onThinkModeChange);
    const attachOn = chatPart(showAttach, attachMenu ?? (upload || tools?.skills || tools?.plugins || tools?.mcp || thinkOn || settingsOn || attachMenuItems));
    const isOffline = Boolean(offline);
    // The App's effort sparks behind the box: a burst on send and on a new effort, energy while typing
    const sparkCanvas = React.useRef<HTMLCanvasElement>(null), burstUntil = React.useRef(0), typing = React.useRef({ energy: 0, strokes: 0 });
    const effortNorm = String(effort ?? ownEffort).toLowerCase();
    const effortConfig = React.useMemo(() => getEffortConfig(effortNorm), [effortNorm]);
    useEffortSparkCanvas(sparkCanvas, burstUntil, typing, effortConfig, effortNorm);
    const burst = (ms: number) => { burstUntil.current = performance.now() + ms; };

    /** How often the field was emptied or got another text. A message that is refused after that comes back into it. */
    const replaced = React.useRef(0);
    const setText = (value: string, dictated = false) => {
        // Dictation writes behind what is there, and corrects its own words
        const now = input.current?.getSerializedContent();
        if (!dictated && !value.startsWith((now?.text ?? '').trim())) replaced.current++;
        input.current?.clear();
        setSkills([]);
        // A chip whose tag is still in the text stays a chip
        if (now) write({ ...now, text: value });
        else { setTextState(value); onTextChange?.(value); }
    };
    const clearAll = () => { replaced.current++; input.current?.clear(); setTextState(''); onTextChange?.(''); files.clear(); setSkills([]); };
    const report = () => { const now = input.current?.getSerializedContent().text ?? ''; setTextState(now); onTextChange?.(now); };
    const write = (content: FieldContent) => {
        for (const part of fieldParts(content)) {
            if (typeof part === 'string') { input.current?.insertText(part, true); continue; }
            const known = part.type === 'skill' ? tool(part.name!) : undefined;
            input.current?.insertChip({ ...part, icon: known ? toolLogo(known) : undefined });
            if (part.type === 'skill') setSkills(own => [...new Set([...own, part.name!])]);
        }
        report();
    };
    const restore = (message: string, extra: ChatSendExtra) => {
        if (!input.current) { onUnsent?.(message, extra); return; }
        const now = input.current.getSerializedContent();
        if (message) {
            if (now.text) input.current.insertText('\n', true);
            write({ text: message, files: extra.files, skills: extra.skills, quotes: extra.quotes });
        }
        files.restage(extra.attachments);
    };
    /** The message has gone out. Only it leaves the box: the user may have gone on writing meanwhile. */
    const clearSent = (message: string, extra: ChatSendExtra, before: number) => {
        files.drain(extra.attachments);
        setSkills(own => own.filter(name => !extra.skills.includes(name)));
        if (!input.current || replaced.current !== before) return;
        const now = input.current.getSerializedContent(), rest = withoutSent(now.text, message);
        if (rest === now.text) { report(); return; }
        input.current.clear();
        write({ ...now, text: rest });
    };

    React.useEffect(() => {
        if (!attachOpen && !effortOpen) return;
        const away = (event: MouseEvent) => {
            const target = event.target as Node;
            if (attachOpen && !attachRef.current?.contains(target) && !attachButton.current?.contains(target)) setAttachOpen(false);
            if (effortOpen && !effortRef.current?.contains(target)) setEffortOpen(false);
        };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [attachOpen, effortOpen]);

    // Edit from a message's menu: the field takes that message's text, ready to change and send
    React.useEffect(() => {
        if (!editing) return;
        setText(editing.text);
        input.current?.focus();
    }, [editing?.messageIndex, editing?.text]); // eslint-disable-line react-hooks/exhaustive-deps

    // Dictation: the field shows what was typed before the microphone started plus what has been heard
    const voiceBase = React.useRef('');
    React.useEffect(() => { voiceBase.current = voiceActive ? (input.current?.getSerializedContent().text ?? '') : ''; }, [voiceActive]);
    React.useEffect(() => {
        if (!voiceActive || voiceText === undefined) return;
        setText([voiceBase.current.trim(), voiceText.trim()].filter(Boolean).join(' '), true);
    }, [voiceText]); // eslint-disable-line react-hooks/exhaustive-deps

    const dispatch = (value: string, extra: ChatSendExtra, clear: boolean) => {
        burst(2200);
        const before = replaced.current;
        const settle = (ok: unknown) => {
            if (ok === false) { if (!clear || !input.current || replaced.current !== before) restore(value, extra); }
            else if (clear) clearSent(value, extra, before);
        };
        const result = onSend?.(value, extra);
        if (result instanceof Promise) void result.then(settle);
        else settle(result);
    };
    const send = (override?: string) => {
        if (voiceProcessing || disabled || isOffline || !onSend) return;
        const content = input.current?.getSerializedContent() ?? { text: override ?? text, files: [], skills };
        const value = content.text.trim();
        const extra: ChatSendExtra = { attachments: files.staged, skills: content.skills, files: content.files, ...(content.quotes?.length ? { quotes: content.quotes } : {}) };
        if (!value && !extra.attachments.length && !extra.files.length && !extra.skills.length) return;
        if (streaming) {
            if (!queueWhileStreaming) return;
            const item = { id: `queue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: value, extra: { ...extra, queuedFor: queueFor ?? null } };
            if (queue) {
                if (!onEnqueue || onEnqueue(item) === false) return;
            } else changeQueue(own => [...own, item]);
            // It waits as a message of its own, so the edit is over
            if (editing) onCancelEdit?.();
            clearAll();
            return;
        }
        dispatch(value, extra, true);
    };
    const wasStreaming = React.useRef(streaming), queuedFor = React.useRef(queueFor);
    const latest = React.useRef({ dispatch, streaming, queueFor, onUnsent });
    latest.current = { dispatch, streaming, queueFor, onUnsent };
    /** A prompt leaves the queue here, when it goes out, and nowhere earlier: until then it can wait on or come back. */
    const sendQueued = (id: string | undefined) => {
        const item = queueRef.current.find(waiting => waiting.id === id);
        if (!item || latest.current.queueFor !== queuedFor.current) return;
        changeQueue(own => own.filter(waiting => waiting !== item));
        latest.current.dispatch(item.text, item.extra, false);
    };
    // Before the effect below, which would send the next one into the chat that is open now
    React.useEffect(() => {
        if (queuedFor.current === queueFor) return;
        queuedFor.current = queueFor;
        const waiting = queueRef.current;
        changeQueue(() => []);
        for (const item of waiting) restore(item.text, item.extra);
    }, [queueFor]); // eslint-disable-line react-hooks/exhaustive-deps
    // The first one goes out when the answer ends. When a new answer starts before that, it waits for that one too
    React.useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        if (wasStreaming.current && !streaming && !queue && queueRef.current.length) timer = setTimeout(() => sendQueued(queueRef.current[0]?.id), 120);
        wasStreaming.current = streaming;
        return () => { if (timer) clearTimeout(timer); };
    }, [streaming]); // eslint-disable-line react-hooks/exhaustive-deps
    // The box goes away: its queue is handed to the host
    React.useEffect(() => () => {
        const left = queueRef.current;
        queueRef.current = [];
        for (const item of left) latest.current.onUnsent?.(item.text, item.extra);
    }, []);
    const steer = (item: ChatQueuedPrompt) => {
        if (queue) { onSteer?.(item); return; }
        changeQueue(own => [...own.filter(waiting => waiting.id === item.id), ...own.filter(waiting => waiting.id !== item.id)]);
        onStop?.();
        // While the answer is still stopping it stays first in the queue, and goes out when that is done
        setTimeout(() => { if (!latest.current.streaming || !onStop) sendQueued(item.id); }, 150);
    };
    const editQueued = (item: ChatQueuedPrompt) => {
        if (queue) { onEditQueued?.(item); return; }
        const own = queueRef.current.find(waiting => waiting.id === item.id);
        if (!own) return;
        changeQueue(all => all.filter(waiting => waiting !== own));
        restore(own.text, own.extra);
        input.current?.focus();
    };
    const removeQueued = (id: string) => { if (queue) onRemoveQueued?.(id); else changeQueue(own => own.filter(x => x.id !== id)); };

    const currentSend = React.useRef(send);
    currentSend.current = send;
    React.useImperativeHandle(composerRef, () => ({
        focus: () => input.current?.focus(),
        clear: clearAll,
        getText: () => input.current?.getSerializedContent().text ?? text,
        setText: value => setText(value),
        insertText: value => input.current?.insertText(value),
        insertQuote: (value, messageIndex) => input.current?.insertChip({ type: 'quote', quote: value.replace(/\s+/g, ' ').trim(), messageIndex }),
        insertPath: files.insertPath,
        stageText: files.stageText,
        stageFiles: files.stageFiles,
        restore,
        send: value => { if (value !== undefined) setText(value); setTimeout(() => currentSend.current(value), 0); },
        getContent: () => input.current?.getSerializedContent() ?? { text, files: [], skills },
    }));

    const toggleSkill = (name: string) => {
        { const t = tool(name); input.current?.insertChip({ type: 'skill', name, icon: t ? toolLogo(t) : undefined }); }
        setSkills(s => s.includes(name) ? s : [...s, name]);
        setAttachOpen(false);
    };
    const chooseEffort = (level: string | number) => { setOwnEffort(level); burst(2000); onEffortChange?.(String(level)); };

    React.useEffect(() => {
        if (!dragging) return;
        const clear = () => setDragging(false);
        window.addEventListener('dragend', clear);
        window.addEventListener('drop', clear);
        return () => {
            window.removeEventListener('dragend', clear);
            window.removeEventListener('drop', clear);
        };
    }, [dragging]);

    const drop = !filesOff && {
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
            setDragging(true);
        },
        onDragLeave: (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setDragging(false); },
        onDrop: (e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault(); e.stopPropagation(); setDragging(false);
            if (onDropFiles && e.dataTransfer.files?.length) { onDropFiles(Array.from(e.dataTransfer.files)); return; }
            files.drop(e);
        },
    };
    const removeStaged = (id: string) => { if (attachments) onRemoveAttachment?.(id); else files.remove(id); };
    const expandStaged = (item: StagedAttachment) => { if (attachments) onExpandPastedText?.(item); else files.expand(item); };
    const updateStagedContent = (id: string, next: string) => {
        if (attachments) onUpdateAttachmentContent?.(id, next);
        else files.updateText(id, next);
    };
    const queueShown = queue ?? ownQueue;
    const canSend = Boolean(text.trim()) || files.staged.length > 0;
    const panel = useCallPanel(call, !!floating), calling = isCallLive(call?.phase), asks = jobs?.find(job => job.status === 'waiting');
    const sendDisabled = voiceProcessing || disabled || isOffline || !onSend || (streaming && (!queueWhileStreaming || Boolean(queue && !onEnqueue)));
    // An agent's question stands in the agent's own tile
    const asked = pendingApprovals?.filter(approval => !jobs?.some(job => job.approval?.id === approval.id));
    const approvalCards = approvals ?? (asked?.length && onDecideApproval
        ? <ChatApprovalCards approvals={asked} onDecide={onDecideApproval} allowInChat={allowApprovalInChat} who={approvalFrom} /> : null);

    return <ChatComposer isPrivate={isPrivate} floating={floating} voiceActive={voiceActive && !voiceProcessing} voiceFrequency={voiceLevel} voiceLight={panel.light} voiceHalo={calling} draggingOver={dragging} {...(drop || {})}
        tabs={<><div className={calling ? '[&>*]:rounded-b-[var(--radius-lg)]' : undefined}>{jobs && <ChatJobCards jobs={jobs} onOpen={onOpenJob} onStop={onStopJob} onDecideApproval={onDecideApproval} allowInChat={allowApprovalInChat} />}</div>
            <div className={asks?.approval && onDecideApproval ? '[&>div>*]:rounded-t-none' : undefined}><ChatComposerTabs approvals={approvalCards} editing={editing} replyingTo={replyingTo} pendingQueue={queueShown}
            onCancelEdit={() => { onCancelEdit?.(); setText(''); }} onCancelReply={() => onCancelReply?.()} onJumpToReplyTarget={(i, t) => (onJumpToReplyTarget ?? jumpToChatMessage)(i, t)}
            onSteer={steer} onEditQueued={editQueued} onRemoveQueued={removeQueued} /></div>
            {call && <ChatCallStage call={call} panel={panel} floating={floating} alone={!(asks?.approval && onDecideApproval) && !approvalCards && !editing && !replyingTo && !queueShown.length} />}</>}>
        {call && <ChatCallTop call={call} panel={panel} />}
        <ChatComposerContent
            sparkCanvasRef={sparkCanvas}
            notice={offline && <ChatOfflineNotice {...offline} />}
            staging={files.staged.length > 0 && <AttachmentStagingDeck attachments={recordingNote ? files.staged.map(a => a.seconds === undefined ? a : { ...a, note: recordingNote(Boolean(a.sound)) }) : files.staged} onRemove={removeStaged}
                onExpandPastedText={expandStaged} onUpdateStagedContent={attachments && !onUpdateAttachmentContent ? undefined : updateStagedContent} onPreview={onPreviewAttachment} />}
            inputAreaProps={{
                'data-chat-composer': !textOnly || undefined,
                onInput: () => { if (voiceActive) onVoiceCancel?.(); },
                onPaste: () => { if (voiceActive) onVoiceCancel?.(); },
            }}
            input={<InlinePromptInput ref={input} placeholder={isOffline ? '' : placeholder} placeholderOnFocus={placeholderOnFocus} mentionItems={mentions} renderChip={renderChip}
                onMentionPick={item => toggleSkill(item.name)} slashItems={slashItems} onSlashPick={onSlashPick}
                onTextChange={value => { setTextState(value); setSkills(own => own.filter(name => value.includes(`@[${name}]`))); onTextChange?.(value); typing.current.energy = Math.min(1.6, typing.current.energy + 0.25); typing.current.strokes = Math.min(4, typing.current.strokes + 1); }}
                onSubmit={() => send()}
                onDropFiles={filesOff ? undefined : (dropped => onDropFiles ? onDropFiles(Array.from(dropped as FileList)) : files.stageFiles(Array.from(dropped as FileList)))}
                onPasteLargeText={filesOff ? undefined : (pasted => files.stageText(pasted))}
                onDropSnippet={id => { setDragging(false); removeStaged(id); }}
                disabled={disabled || isOffline} minHeight={isOffline ? '0px' : '22px'} maxHeight="160px" />}
            showAttach={attachOn}
            attachDisabled={filesOff}
            attachTitle={typeof textOnly === 'string' ? textOnly : textOnly ? 'Files and tools are off in this chat' : undefined}
            attachButtonRef={attachButton}
            attachOpen={attachOpen}
            onToggleAttach={() => { if (attachMode === 'picker' && upload) { upload(); return; } setAttachOpen(o => !o); setEffortOpen(false); }}
            attachMenu={attachMenu ?? <ChatAttachMenu attachMenuRef={attachRef} onUpload={() => { setAttachOpen(false); upload?.(); }}
                onClose={() => setAttachOpen(false)} onOpenSettings={() => { setAttachOpen(false); openSettings(); }} showUpload={Boolean(upload)} onBrowse={onBrowseTools}
                toolLogo={toolLogo}
                currentModelIsCloud={modelInputs?.isCloud} isVisionSupported={!showUploadInfo || !modelInputs || modelAccepts(modelInputs, 'image')}
                cloudMetadata={showUploadInfo && modelInputs ? { pdfLimitBytes: modelInputs.pdfLimitBytes, fileInputDocs: modelInputs.fileInputDocs, docs: modelInputs.docs } : undefined}
                activeCloudInputs={modelInputs && (modelInputs.isCloud ? modelInputs.inputs : (['text', 'pdf', 'image', 'video', 'audio'] as const).filter(k => modelAccepts(modelInputs, k)))} maxAttachmentBytes={modelInputs?.maxFileBytes}
                showSkills={Boolean(tools?.skills)} showPlugins={Boolean(tools?.plugins)} showConnectors={Boolean(tools?.mcp)} showThinkMode={thinkOn} showSettings={settingsOn}
                backendTools={{ skills: tools?.skills ?? [], plugins: tools?.plugins ?? [], mcp: tools?.mcp ?? [] }} selectedSkills={skills} onToggleSkill={toggleSkill}
                isWebSearchInstalled={Boolean(tool('web-search') || tools?.plugins?.some(p => /search/i.test(p.name)))} isDeepResearchInstalled={Boolean(tool('deep-research') || tools?.plugins?.some(p => /deep/i.test(p.name)))} thinkMode={thinkValue ?? thinkMode} onChangeThinkMode={mode => { setThinkMode(mode); onThinkModeChange?.(mode); }}
                customizeItems={attachMenuItems && (d => resolveChatMenuItems(d, attachMenuItems))} />}
            modelSelector={modelSelector}
            approval={chatPart(showApproval, onApprovalChange) && <ChatApprovalPicker value={approval ?? ownApproval}
                onChange={mode => { setOwnApproval(mode); onApprovalChange?.(mode); }} />}
            effort={chatPart(showEffort, onEffortChange) && <ChatEffortPopover effortRef={effortRef} effort={effort ?? ownEffort} effortConfig={effortConfig} isOpen={effortOpen}
                onToggle={() => { setEffortOpen(o => !o); setAttachOpen(false); }} onClose={() => setEffortOpen(false)}
                onChooseEffort={chooseEffort} onOpenSettings={settingsOn ? openSettings : undefined} />}
            agents={jobs && jobs.length > 0 && <ChatAgentsMenu jobs={jobs} onOpen={onOpenJob} onStop={onStopJob} onDecideApproval={onDecideApproval} allowInChat={allowApprovalInChat} loadSteps={loadJobSteps} />}
            context={context && <ChatContextRing {...context} />}
            voice={calling ? <ChatCallButtons call={call!} canSend={canSend} sendDisabled={sendDisabled} onSend={() => send()} /> : voiceProcessing ? (
                <button type="button" onClick={onVoiceCancel} aria-label="Stop transcription" title="Stop transcription"
                    className="group/transcribe flex items-center gap-xs h-8 px-sm rounded-full bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                    <span role="status" className="sr-only">Transcribing audio</span>
                    <Loader2 className="size-4 animate-spin group-hover/transcribe:hidden group-focus-visible/transcribe:hidden" />
                    <Square className="size-3 fill-current hidden group-hover/transcribe:block group-focus-visible/transcribe:block pointer-coarse:block" />
                </button>
            ) : chatPart(showVoice, voice ?? onVoiceStart) && (voice ?? <ChatVoiceButton active={voiceActive} audioLevel={voiceLevel} disabled={disabled || isOffline}
                onStart={onVoiceStart} onStop={onVoiceStop} />)}
            showSend={showSend !== false && !calling}
            streaming={streaming}
            canSend={canSend}
            sendDisabled={sendDisabled}
            onSend={() => send()}
            onStop={onStop}
            onCall={call?.onStart}
            callDisabled={disabled || isOffline}
        />
        {upload && !onUpload && <input ref={fileInput} type="file" hidden accept={pickAccept} multiple={multiple}
            onChange={e => { const picked = Array.from(e.target.files ?? []); e.target.value = ''; setAttachOpen(false); files.stageFiles(picked); }} />}
        {settingsOn && !onOpenSettings && <ChatSettingsDialog open={isSettingsOpen} onOpenChange={setSettingsOpen}
            controls={chatSettings ?? ownSettings} forThisChat={chatSettingsForThisChat}
            onChange={patch => { setOwnSettings(c => ({ ...c, ...patch })); onChatSettingsChange?.(patch); }}
            onReset={() => { setOwnSettings({}); if (onResetChatSettings) onResetChatSettings(); else onChatSettingsChange?.(Object.fromEntries(Object.keys(chatSettings ?? ownSettings).map(k => [k, undefined]))); }}
            thinking={{ showBudgetMessage: Boolean(onBudgetMessageChange), effort: effort ?? ownEffort, chooseEffort, budgetMessage: budget, setBudgetMessage: setBudget, saveBudgetMessage: () => onBudgetMessageChange?.(budget.trim()) }} />}
    </ChatComposer>;
}
