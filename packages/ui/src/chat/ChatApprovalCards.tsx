import React from 'react';
import { ShieldAlert, Check, Copy, ChevronDown, MessageSquare } from '../icon/lucide';
import { Button, IconButton } from '../button';
import { Dropdown } from '../select';
import { Input } from '../input';
import { ComposerAttachment } from './ComposerAttachment';
import { askWords } from './agentTools';

/** A tool call that waits for the user's yes or no. */
export interface ChatPendingApproval {
    id: string;
    toolName: string;
    /** The call's arguments: in the sentence of the card, and in full under Details. */
    parameters?: unknown;
}

/** The user's answer: approve (optionally "allow in this chat"), or reject with an optional reason for the model. */
export type ChatApprovalDecision = (approval: ChatPendingApproval, approved: boolean, reason?: string, remember?: 'chat') => Promise<void> | void;

/** The arguments as text. Characters that nobody can see are written as codes, so they cannot hide or turn around a part of it. */
function argumentText(parameters: unknown): string {
    const text = typeof parameters === 'object' && parameters !== null ? JSON.stringify(parameters, null, 2) : String(parameters ?? '{}');
    return text.replace(/\p{Cf}/gu, char => `\\u{${char.codePointAt(0)!.toString(16)}}`);
}

export interface ChatApprovalAskProps {
    approval: ChatPendingApproval;
    onDecide: ChatApprovalDecision;
    allowInChat?: boolean;
    /** Who asks, at the start of the sentence. */
    who?: string;
}

/**
 * One waiting call: what it will do, its details, and the four answers. The sentence is made from the tool's real name and
 * arguments only (askWords), and says how many of them it leaves out; a call that has no sure sentence shows its name and arguments themselves.
 */
export function ChatApprovalAsk({ approval, onDecide, allowInChat = true, who = 'The model' }: ChatApprovalAskProps) {
    const [showDetails, setShowDetails] = React.useState(false);
    const [showReason, setShowReason] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const decide = async (approved: boolean, remember?: 'chat') => {
        setBusy(true);
        setError(null);
        try {
            await onDecide(approval, approved, approved ? undefined : reason.trim() || undefined, remember);
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        } finally {
            setBusy(false);
        }
    };

    const sentence = askWords(approval.toolName, approval.parameters), args = argumentText(approval.parameters);
    const value = 'font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap [overflow-wrap:anywhere]';
    const code = (approval.parameters as { code?: unknown } | null)?.code;
    const preview = typeof code === 'string' && Object.keys(approval.parameters as object).length === 1 ? argumentText(code) : args;
    const [copied, setCopied] = React.useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(typeof code === 'string' ? code : args);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch { setError('Clipboard unavailable. Select the text to copy it.'); }
    };
    const answer = 'min-w-0 min-h-9 !px-sm';
    return <div data-chat-approval={approval.toolName} className="min-w-0 w-full [overflow-wrap:anywhere] space-y-xs text-sm text-[var(--text-secondary)]">
        <div className="flex items-start gap-sm">
            <ShieldAlert className="size-4 mt-0.5 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
            <p className="min-w-0 flex-1">
                {sentence ? <>{who} wants to {sentence.parts.map((part, index) => <React.Fragment key={index}>{index > 0 && ' '}{'value' in part ? <span className={value}>{part.value}</span> : part.text}</React.Fragment>)}</>
                    : <>{who} wants to run <strong className="text-[var(--text-primary)]">{approval.toolName}</strong></>}
            </p>
        </div>
        {!sentence && !showDetails && <div className="relative rounded-[var(--radius-md)] bg-[var(--bg-primary)]">
            <pre className="m-0 max-h-32 overflow-auto custom-scrollbar select-text p-sm font-mono text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap [overflow-wrap:anywhere]"><IconButton
                type="button" size="xs" className="float-right ml-xs" onClick={copy}
                aria-label={copied ? 'Copied' : typeof code === 'string' ? 'Copy code' : 'Copy arguments'}>
                {copied ? <Check /> : <Copy />}
            </IconButton>{preview}</pre>
        </div>}
        {showDetails && <div className="animate-slide-down space-y-xs text-xs">
            <p>Tool: <span className={value}>{approval.toolName}</span></p>
            <pre className="p-sm rounded-[var(--radius-sm)] bg-[var(--bg-primary)] font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap [overflow-wrap:anywhere] overflow-y-auto custom-scrollbar max-h-40 select-text">{args}</pre>
        </div>}
        {showReason && <Input sizeVariant="sm" aria-label="Reason for the model" type="text" value={reason}
            onChange={e => setReason(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void decide(false); }}
            placeholder="Why not? The model reads this (Enter rejects)" />}
        {error && <p role="alert" className="text-xs text-[var(--text-primary)]">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-xs">
                <Button variant="ghost" size="sm" type="button" disabled={busy} aria-expanded={showReason} onClick={() => setShowReason(open => !open)} title="Write a reason for the model">
                    <MessageSquare size={14} /> Reason
                </Button>
                <Button variant="ghost" size="sm" type="button" aria-expanded={showDetails} onClick={() => setShowDetails(open => !open)} title={showDetails ? 'Hide the tool and its arguments' : 'Show the tool and its arguments'}>
                    Details <ChevronDown size={14} className={`transition-transform duration-normal ${showDetails ? 'rotate-180' : ''}`} />
                </Button>
                {sentence && sentence.more > 0 && <span data-more-settings={sentence.more} className="text-xs font-medium text-[var(--text-primary)] whitespace-nowrap">and {sentence.more} more {sentence.more === 1 ? 'setting' : 'settings'}</span>}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-sm pt-sm border-t border-[var(--border-color)]">
            <Button variant="outline" size="sm" type="button" className={answer} disabled={busy} onClick={() => void decide(false)} title="Reject this call">
                Reject
            </Button>
            <div className="flex min-w-0">
                <Button size="sm" type="button" className={answer + ' flex-1' + (allowInChat ? ' !rounded-r-none' : '')}
                    disabled={busy} onClick={() => void decide(true)} title="Approve this call once">Approve</Button>
                {allowInChat && <Dropdown align="end" side="bottom" disabled={busy} select="none"
                    trigger={<Button type="button" size="sm" disabled={busy} aria-label="Approval options"
                        className="min-h-9 !w-9 !px-0 !rounded-l-none border-l border-black/20"><ChevronDown size={15} /></Button>}
                    options={[
                        { value: 'once', label: 'Approve once', onSelect: () => void decide(true) },
                        { value: 'chat', label: 'Allow in this chat', description: 'This tool only, 1 hour', onSelect: () => void decide(true, 'chat') },
                    ]} />}
            </div>
        </div>
    </div>;
}

export interface ChatApprovalCardsProps {
    approvals: ChatPendingApproval[];
    onDecide: ChatApprovalDecision;
    /** The "Allow in this chat" button. Default true. */
    allowInChat?: boolean;
    /** Who asks, at the start of each sentence. Default "The model". */
    who?: string;
}

/** Every call waiting for approval, stacked on the composer like queued prompts: Reason, Reject, Allow in this chat, Approve. */
export function ChatApprovalCards({ approvals, onDecide, allowInChat = true, who }: ChatApprovalCardsProps) {
    return <>{approvals.map(approval => <ComposerAttachment key={approval.id}>
        <div className="flex-1 min-w-0 pb-0.5"><ChatApprovalAsk approval={approval} onDecide={onDecide} allowInChat={allowInChat} who={who} /></div>
    </ComposerAttachment>)}</>;
}
