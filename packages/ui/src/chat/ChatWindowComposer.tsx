import React from 'react';
import { Mic } from '../icon';
import { Button } from '../button';
import { ChatApprovalPicker, type ChatApprovalMode } from './ChatApprovalPicker';
import { ChatAttachMenu, type ChatToolItem } from './ChatAttachMenu';
import { ChatComposerContent } from './ChatComposerContent';
import { ChatEffortPopover } from './ChatEffortPopover';
import { ComposerFrame } from './ComposerFrame';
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
    mentionItems?: MentionItem[];

    showAttach?: boolean;
    /** Your own + menu; without it ChatAttachMenu is drawn from `tools`. */
    attachMenu?: React.ReactNode;
    tools?: { skills: ChatToolItem[]; plugins: ChatToolItem[]; mcp: ChatToolItem[] };
    onUpload?(): void;
    onOpenSettings?(): void;
    /** The model selector when the window puts it in the composer. */
    modelSelector?: React.ReactNode;
    showApproval?: boolean;
    approval?: ChatApprovalMode;
    onApprovalChange?(mode: ChatApprovalMode): void;
    showEffort?: boolean;
    effort?: string | number;
    onEffortChange?(level: string): void;
    showVoice?: boolean;
    /** Your own voice control; without it a mic button calls onVoiceToggle. */
    voice?: React.ReactNode;
    voiceActive?: boolean;
    onVoiceToggle?(): void;
    showSend?: boolean;
}

/**
 * The composer a ChatWindow draws when no `composer` is passed: ComposerFrame + ChatComposerContent with the
 * App's + menu, approval picker, effort popover, voice and Send. Approval and effort keep their own value when
 * the owner does not control them.
 */
export function ChatWindowComposer({ placeholder = 'Ask AI...', onSend, onStop, streaming = false, disabled = false, isPrivate, floating,
    mentionItems, showAttach = true, attachMenu, tools, onUpload, onOpenSettings, modelSelector,
    showApproval = true, approval, onApprovalChange, showEffort = true, effort, onEffortChange,
    showVoice = true, voice, voiceActive = false, onVoiceToggle, showSend = true }: ChatWindowComposerProps) {
    const input = React.useRef<InlinePromptInputHandle>(null);
    const attachRef = React.useRef<HTMLDivElement>(null), attachButton = React.useRef<HTMLButtonElement>(null), effortRef = React.useRef<HTMLDivElement>(null);
    const [text, setText] = React.useState('');
    const [attachOpen, setAttachOpen] = React.useState(false), [effortOpen, setEffortOpen] = React.useState(false);
    const [ownApproval, setOwnApproval] = React.useState<ChatApprovalMode>('');
    const [ownEffort, setOwnEffort] = React.useState<string | number>('medium');
    const [thinkMode, setThinkMode] = React.useState('auto');
    const [skills, setSkills] = React.useState<string[]>([]);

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
        if (!value.trim() || streaming || disabled) return;
        onSend?.(value.trim());
        input.current?.clear();
        setText('');
    };
    const toggleSkill = (name: string) => {
        input.current?.insertChip({ type: 'skill', name });
        setSkills(s => s.includes(name) ? s.filter(x => x !== name) : [...s, name]);
        setAttachOpen(false);
    };
    const chooseEffort = (level: string) => { setOwnEffort(level); onEffortChange?.(level); };

    return <ComposerFrame isPrivate={isPrivate} floating={floating} voiceActive={voiceActive}>
        <ChatComposerContent
            input={<InlinePromptInput ref={input} placeholder={placeholder} mentionItems={mentionItems}
                onMentionPick={item => toggleSkill(item.name)} onTextChange={setText} onSubmit={send}
                disabled={disabled} minHeight="22px" maxHeight="160px" />}
            showAttach={showAttach}
            attachButtonRef={attachButton}
            attachOpen={attachOpen}
            onToggleAttach={() => { setAttachOpen(o => !o); setEffortOpen(false); }}
            attachMenu={attachMenu ?? <ChatAttachMenu attachMenuRef={attachRef} onUpload={() => { setAttachOpen(false); onUpload?.(); }}
                onClose={() => setAttachOpen(false)} onOpenSettings={onOpenSettings} showUpload={Boolean(onUpload)}
                backendTools={tools ?? { skills: [], plugins: [], mcp: [] }} selectedSkills={skills} onToggleSkill={toggleSkill}
                isWebSearchInstalled={false} isDeepResearchInstalled={false} thinkMode={thinkMode} onChangeThinkMode={setThinkMode} />}
            modelSelector={modelSelector}
            approval={showApproval && <ChatApprovalPicker value={approval ?? ownApproval}
                onChange={mode => { setOwnApproval(mode); onApprovalChange?.(mode); }} />}
            effort={showEffort && <ChatEffortPopover effortRef={effortRef} effort={effort ?? ownEffort} isOpen={effortOpen}
                onToggle={() => { setEffortOpen(o => !o); setAttachOpen(false); }} onClose={() => setEffortOpen(false)}
                onChooseEffort={chooseEffort} onOpenSettings={onOpenSettings} />}
            voice={showVoice && (voice ?? <Button variant="ghost" size="icon" type="button" onClick={onVoiceToggle} aria-pressed={voiceActive}
                title={voiceActive ? 'Stop voice input' : 'Voice input'} aria-label="Voice input"
                className={voiceActive ? 'text-[var(--accent-color)]' : undefined}><Mic size={18} /></Button>)}
            showSend={showSend}
            streaming={streaming}
            canSend={Boolean(text.trim())}
            sendDisabled={disabled}
            onSend={() => send(input.current?.getSerializedContent().text ?? text)}
            onStop={onStop}
        />
    </ComposerFrame>;
}
