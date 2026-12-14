import React from 'react';
import { ChatApprovalPicker, type ChatApprovalMode } from './ChatApprovalPicker';
import { ChatAttachMenu, type ChatToolItem } from './ChatAttachMenu';
import { ChatComposerContent } from './ChatComposerContent';
import { ChatEffortPopover } from './ChatEffortPopover';
import { ChatComposer } from './ChatComposer';
import { getEffortConfig } from './effort';
import { useEffortSparkCanvas } from './useEffortSparkCanvas';
import { ChatSettingsDialog, type ChatSamplingSettings } from './ChatSettingsDialog';
import { ChatComposerTabs, type ChatQueuedPrompt } from './ChatComposerTabs';
import { AttachmentStagingDeck, type AttachmentPreviewAsset, type StagedAttachment } from './AttachmentStagingDeck';
import { ChatVoiceButton } from './ChatVoiceButton';
import { ChatOfflineNotice, type ChatOfflineNoticeProps } from './ChatOfflineNotice';
import type { VoicePillStopReason } from './VoicePill';
import { chatPart, resolveChatMenuItems, type ChatMenuItems } from './chatItems';
import { chatFileKind, modelAcceptList, modelAccepts, type ChatModelInputs } from './modelInputs';
import { InlinePromptInput, type InlinePromptInputHandle, type MentionItem } from './InlinePromptInput';

export interface ChatWindowComposerProps {
    placeholder?: string;
    onSend?(text: string): void;
    onStop?(): void;
    streaming?: boolean;
    disabled?: boolean;
    isPrivate?: boolean;
    /** Empty chat: wider box with the animated glow. */
    floating?: boolean;
    /** The "@" list in the field. Default: the skills, plugins and connectors of `tools`. */
    mentionItems?: MentionItem[];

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
    onUpload?(): void;
    /** Files picked with the built-in file picker (Upload row, or the + button in 'picker' mode) or dropped on the box. Upload is shown with onUpload or onFiles. */
    onFiles?(files: File[]): void;
    /** File types the built-in picker allows, as in <input accept>: 'image/*' only images, 'video/*' only videos, '.pdf,.txt'. Default: every file. */
    accept?: string;
    /** More than one file per pick. Default true. */
    multiple?: boolean;
    /** What the chosen model takes as input. Sets the picker's file types (unless accept is given), drops files the
     *  model cannot read or that pass maxFileBytes, and fills the Upload row's info (inputs, limit, docs). */
    modelInputs?: ChatModelInputs;
    /** The Upload row's info line (inputs, file limit, docs links, "Docs only"). Default true; shown with modelInputs. */
    showUploadInfo?: boolean;
    /** Files left out by modelInputs: the kind the model does not take, or over the size limit. */
    onFilesRejected?(files: File[], reason: 'type' | 'size'): void;
    /** A long paste becomes a pasted-text file in the staging deck; return true when you took it. */
    onPasteLargeText?(text: string): boolean;
    /** Text-only chat (an extension chat): the + button is disabled with this title. */
    textOnly?: boolean | string;
    /** Draws a tool's logo in the + menu and the @ list; default the section icon. */
    toolLogo?(id: string, iconSvg: string | null | undefined, fallback: React.ReactNode): React.ReactNode;
    /** What the + button does: 'menu' opens the + menu (upload, skills, plugins...), 'picker' opens the file picker straight away. Default 'menu'. */
    attachMode?: 'menu' | 'picker';
    /** Your own settings screen; without it "Chat settings" opens the App's ChatSettingsDialog. */
    onOpenSettings?(): void;
    /** The chat's run settings in ChatSettingsDialog; without them the dialog keeps its own. */
    chatSettings?: ChatSamplingSettings;
    onChatSettingsChange?(patch: Partial<ChatSamplingSettings>): void;
    /** Files waiting to be sent, drawn as the App's staging deck above the field. */
    attachments?: StagedAttachment[];
    onRemoveAttachment?(id: string): void;
    onExpandPastedText?(item: StagedAttachment): void;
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
    /** Your own voice control; without it the App's ChatVoiceButton (VoicePill with waveform) is drawn. */
    voice?: React.ReactNode;
    /** Recording: the pill opens with the waveform and the time, and the composer border glows. */
    voiceActive?: boolean;
    /** Live voice level 0..1 for the waveform. */
    voiceLevel?: number;
    onVoiceStart?(): void;
    onVoiceStop?(reason: VoicePillStopReason): void;
    showSend?: boolean;

    /** Cards on top of the box: calls waiting for approval (your own node). */
    approvals?: React.ReactNode;
    /** Your last message being edited: an Edit card on top. */
    editing?: { messageIndex: number; text: string } | null;
    onCancelEdit?(): void;
    /** The message or selection being answered: a Reply card on top. */
    replyingTo?: { text: string; messageIndex: number; type?: 'message' | 'selection' } | null;
    onCancelReply?(): void;
    onJumpToReplyTarget?(messageIndex: number, text?: string): void;
    /** Prompts typed while an answer streams: Steer, edit and remove on each card. */
    queue?: ChatQueuedPrompt[];
    onSteer?(item: ChatQueuedPrompt): void;
    onEditQueued?(item: ChatQueuedPrompt): void;
    onRemoveQueued?(id: string): void;
    /** The Engine is offline: the status line with Retry over the field (ChatOfflineNotice). */
    offline?: ChatOfflineNoticeProps | null;
    /** Files dropped on the box (the accent border shows while dragging). */
    onDropFiles?(files: File[]): void;
}

/**
 * The composer a ChatWindow draws when no `composer` is passed: ComposerFrame + ChatComposerContent with the
 * App's + menu, approval picker, effort popover, voice and Send. Approval and effort keep their own value when
 * the owner does not control them.
 */
export function ChatWindowComposer({ placeholder = 'Ask AI...', onSend, onStop, streaming = false, disabled = false, isPrivate, floating,
    mentionItems, showAttach, attachMenu, tools, attachMenuItems, onBrowseTools, thinkMode: thinkValue, onThinkModeChange, showSettings, onUpload, onFiles, accept, multiple = true, attachMode = 'menu', modelInputs, showUploadInfo = true, onFilesRejected, onPasteLargeText, textOnly, toolLogo, chatSettings, onChatSettingsChange, attachments = [], onRemoveAttachment, onExpandPastedText, onPreviewAttachment, onOpenSettings, modelSelector,
    showApproval, approval, onApprovalChange, showEffort, effort, onEffortChange,
    showVoice, voice, voiceActive = false, voiceLevel = 0, onVoiceStart, onVoiceStop, showSend,
    approvals, editing = null, onCancelEdit, replyingTo = null, onCancelReply, onJumpToReplyTarget, queue = [], onSteer, onEditQueued, onRemoveQueued, onDropFiles, offline }: ChatWindowComposerProps) {
    const input = React.useRef<InlinePromptInputHandle>(null);
    const fileInput = React.useRef<HTMLInputElement>(null);
    // "@" in the field lists the tools of the + menu (as the App does) unless the owner passes its own mentionItems
    const mentions = React.useMemo<MentionItem[]>(() => mentionItems ?? [
        ...(tools?.skills ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Skill', icon: toolLogo?.(t.id, t.icon_svg, null) || undefined })),
        ...(tools?.plugins ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Plugin', icon: toolLogo?.(t.id, t.icon_svg, null) || undefined })),
        ...(tools?.mcp ?? []).map(t => ({ id: t.id, name: t.name, kind: 'Connector', icon: toolLogo?.(t.id, t.icon_svg, null) || undefined })),
    ], [mentionItems, tools, toolLogo]); // eslint-disable-line react-hooks/exhaustive-deps
    // Upload: the owner's own picker (onUpload) or the built-in one that reports to onFiles
    const upload = onUpload ?? (onFiles && (() => fileInput.current?.click()));
    // Files the model cannot take, or over the limit, never reach the owner's handler
    const takeFiles = (picked: File[]) => {
        if (!modelInputs) return picked;
        const wrongType = picked.filter(f => !modelAccepts(modelInputs, chatFileKind(f.name, f.type)));
        const tooBig = picked.filter(f => !wrongType.includes(f) && modelInputs.maxFileBytes && f.size > modelInputs.maxFileBytes);
        if (wrongType.length) onFilesRejected?.(wrongType, 'type');
        if (tooBig.length) onFilesRejected?.(tooBig, 'size');
        return picked.filter(f => !wrongType.includes(f) && !tooBig.includes(f));
    };
    const giveFiles = (handler: ((files: File[]) => void) | undefined) => handler && ((files: File[]) => { const ok = takeFiles(files); if (ok.length) handler(ok); });
    const onDrop = giveFiles(onDropFiles ?? onFiles);
    const pickAccept = accept ?? (modelInputs ? modelAcceptList(modelInputs) : undefined);
    const tool = (name: string) => [...(tools?.skills ?? []), ...(tools?.plugins ?? []), ...(tools?.mcp ?? [])].find(t => t.name === name || t.id === name);
    const attachRef = React.useRef<HTMLDivElement>(null), attachButton = React.useRef<HTMLButtonElement>(null), effortRef = React.useRef<HTMLDivElement>(null);
    const [text, setText] = React.useState('');
    const [attachOpen, setAttachOpen] = React.useState(false), [effortOpen, setEffortOpen] = React.useState(false);
    const [ownApproval, setOwnApproval] = React.useState<ChatApprovalMode>('');
    const [ownEffort, setOwnEffort] = React.useState<string | number>('medium');
    const [thinkMode, setThinkMode] = React.useState('auto');
    const [skills, setSkills] = React.useState<string[]>([]);
    const [dragging, setDragging] = React.useState(false);
    const [settingsOpen, setSettingsOpen] = React.useState(false);
    const [ownSettings, setOwnSettings] = React.useState<ChatSamplingSettings>({});
    const [budgetMessage, setBudgetMessage] = React.useState('');
    const openSettings = onOpenSettings ?? (() => setSettingsOpen(true));
    // The show rule (chatPart): a part that only reports to a callback is drawn only when that callback is given
    const settingsOn = chatPart(showSettings, onOpenSettings ?? onChatSettingsChange);
    const thinkOn = Boolean(onThinkModeChange);
    const attachOn = chatPart(showAttach, attachMenu ?? (upload || tools?.skills || tools?.plugins || tools?.mcp || thinkOn || settingsOn || attachMenuItems));
    // The App's effort sparks behind the box: a burst on send and on a new effort, energy while typing
    const sparkCanvas = React.useRef<HTMLCanvasElement>(null), burstUntil = React.useRef(0), typing = React.useRef({ energy: 0, strokes: 0 });
    const effortNorm = String(effort ?? ownEffort).toLowerCase();
    const effortConfig = React.useMemo(() => getEffortConfig(effortNorm), [effortNorm]);
    useEffortSparkCanvas(sparkCanvas, burstUntil, typing, effortConfig, effortNorm);
    const burst = (ms: number) => { burstUntil.current = performance.now() + ms; };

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

    const send = (value: string) => {
        if ((!value.trim() && attachments.length === 0) || streaming || disabled) return;
        burst(2200);
        onSend?.(value.trim());
        input.current?.clear();
        setText('');
    };
    const toggleSkill = (name: string) => {
        { const t = tool(name); input.current?.insertChip({ type: 'skill', name, icon: t && toolLogo ? toolLogo(t.id, t.icon_svg, undefined) : undefined }); }
        setSkills(s => s.includes(name) ? s.filter(x => x !== name) : [...s, name]);
        setAttachOpen(false);
    };
    const chooseEffort = (level: string | number) => { setOwnEffort(level); burst(2000); onEffortChange?.(String(level)); };

    const drop = onDrop && {
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); setDragging(true); },
        onDragLeave: () => setDragging(false),
        onDrop: (e: React.DragEvent<HTMLDivElement>) => { e.preventDefault(); setDragging(false); onDrop(Array.from(e.dataTransfer.files)); },
    };

    return <ChatComposer isPrivate={isPrivate} floating={floating} voiceActive={voiceActive} voiceFrequency={voiceLevel} draggingOver={dragging} {...drop}
        tabs={<ChatComposerTabs approvals={approvals} editing={editing} replyingTo={replyingTo} pendingQueue={queue}
            onCancelEdit={() => onCancelEdit?.()} onCancelReply={() => onCancelReply?.()} onJumpToReplyTarget={(i, t) => onJumpToReplyTarget?.(i, t)}
            onSteer={item => onSteer?.(item)} onEditQueued={item => onEditQueued?.(item)} onRemoveQueued={id => onRemoveQueued?.(id)} />}>
        <ChatComposerContent
            sparkCanvasRef={sparkCanvas}
            notice={offline && <ChatOfflineNotice {...offline} />}
            staging={attachments.length > 0 && <AttachmentStagingDeck attachments={attachments} onRemove={onRemoveAttachment}
                onExpandPastedText={onExpandPastedText} onPreview={onPreviewAttachment} />}
            input={<InlinePromptInput ref={input} placeholder={placeholder} mentionItems={mentions}
                onMentionPick={item => toggleSkill(item.name)}
                onTextChange={value => { setText(value); typing.current.energy = Math.min(1.6, typing.current.energy + 0.25); typing.current.strokes = Math.min(4, typing.current.strokes + 1); }} onSubmit={send}
                onDropFiles={onDrop && (files => onDrop(Array.from(files as FileList)))} onPasteLargeText={onPasteLargeText}
                disabled={disabled} minHeight="22px" maxHeight="160px" />}
            showAttach={attachOn}
            attachDisabled={Boolean(textOnly)}
            attachTitle={typeof textOnly === 'string' ? textOnly : textOnly ? 'Files and tools are off in this chat' : undefined}
            attachButtonRef={attachButton}
            attachOpen={attachOpen}
            onToggleAttach={() => { if (attachMode === 'picker' && upload) { upload(); return; } setAttachOpen(o => !o); setEffortOpen(false); }}
            attachMenu={attachMenu ?? <ChatAttachMenu attachMenuRef={attachRef} onUpload={() => { setAttachOpen(false); upload?.(); }}
                onClose={() => setAttachOpen(false)} onOpenSettings={openSettings} showUpload={Boolean(upload)} onBrowse={onBrowseTools}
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
            voice={chatPart(showVoice, voice ?? onVoiceStart) && (voice ?? <ChatVoiceButton active={voiceActive} audioLevel={voiceLevel} disabled={disabled}
                onStart={onVoiceStart} onStop={onVoiceStop} />)}
            showSend={showSend !== false}
            streaming={streaming}
            canSend={Boolean(text.trim()) || attachments.length > 0}
            sendDisabled={disabled || !onSend}
            onSend={() => send(input.current?.getSerializedContent().text ?? text)}
            onStop={onStop}
        />
        {onFiles && <input ref={fileInput} type="file" hidden accept={pickAccept} multiple={multiple}
            onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ''; giveFiles(onFiles)?.(files); }} />}
        {settingsOn && !onOpenSettings && <ChatSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen}
            controls={chatSettings ?? ownSettings}
            onChange={patch => { setOwnSettings(c => ({ ...c, ...patch })); onChatSettingsChange?.(patch); }}
            onReset={() => { setOwnSettings({}); onChatSettingsChange?.(Object.fromEntries(Object.keys(chatSettings ?? ownSettings).map(k => [k, undefined]))); }}
            thinking={{ effort: effort ?? ownEffort, chooseEffort, budgetMessage, setBudgetMessage, saveBudgetMessage: () => {} }} />}
    </ChatComposer>;
}
