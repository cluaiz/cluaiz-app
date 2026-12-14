import React from 'react';
import { ShieldAlert, CheckIcon as Check, X, ChevronDown, ChevronUp, MessageSquare } from '../icon';
import { Button } from '../button';
import { Input } from '../input';
import { ComposerAttachment } from './ComposerAttachment';

/** A tool call that waits for the user's yes or no. */
export interface ChatPendingApproval {
    id: string;
    toolName: string;
    /** The call's arguments, shown one line on the card and in full when it is opened. */
    parameters?: unknown;
}

/** The user's answer: approve (optionally "allow in this chat"), or reject with an optional reason for the model. */
export type ChatApprovalDecision = (approval: ChatPendingApproval, approved: boolean, reason?: string, remember?: 'chat') => Promise<void> | void;

function ApprovalCard({ approval, onDecide, allowInChat }: { approval: ChatPendingApproval; onDecide: ChatApprovalDecision; allowInChat: boolean }) {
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

    const args = typeof approval.parameters === 'object' && approval.parameters !== null
        ? JSON.stringify(approval.parameters, null, 2) : String(approval.parameters ?? '{}');
    const oneLine = args.replace(/\s+/g, ' ');
    // Two rows instead of one crowded line (owner, 2026-11-29): what wants to run, then the answer buttons
    const button = 'h-7 px-2.5 rounded-[var(--radius-md)] flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-disabled disabled:cursor-default';
    const quiet = `${button} border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]`;
    return (
        <ComposerAttachment
            onClick={() => setShowDetails(open => !open)}
            title={showDetails ? 'Hide the arguments' : 'Show the arguments'}
            below={
                <div className="space-y-sm">
                    {(showDetails || showReason || error) && (
                        <div className="space-y-1.5">
                            {showDetails && (
                                <pre className="p-sm bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] font-mono text-2xs text-[var(--text-primary)] overflow-x-auto max-h-40 select-text">
                                    {args}
                                </pre>
                            )}
                            {showReason && (
                                <Input sizeVariant="sm" aria-label="Reason for the model" type="text" value={reason}
                                    onChange={e => setReason(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') void decide(false); }}
                                    placeholder="Why not? The model reads this (Enter rejects)" />
                            )}
                            {error && <p role="alert" className="text-xs text-[var(--text-primary)]">Could not answer: {error}</p>}
                        </div>
                    )}
                    <div className="flex items-center gap-sm">
                        <Button variant="bare" type="button" className={`${button} text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]`} disabled={busy} onClick={() => setShowReason(open => !open)} title="Write a reason for the model">
                            <MessageSquare size={14} /> Reason
                        </Button>
                        <div className="flex-1" />
                        <Button variant="bare" type="button" className={quiet} disabled={busy} onClick={() => void decide(false)} title="Reject this call">
                            <X size={14} /> Reject
                        </Button>
                        {allowInChat && <Button variant="bare" type="button" className={quiet} disabled={busy} onClick={() => void decide(true, 'chat')} title="Approve, and let this tool run without asking in this chat for an hour">
                            <Check size={14} /> Allow in this chat
                        </Button>}
                        <Button variant="bare" type="button" className={`${button} bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90`} disabled={busy} onClick={() => void decide(true)} title="Approve this call">
                            <Check size={14} /> Approve
                        </Button>
                    </div>
                </div>
            }
        >
            <ShieldAlert className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
            <span className="text-sm text-[var(--text-secondary)] shrink-0">
                <span className="font-semibold text-[var(--text-primary)]">{approval.toolName}</span> wants to run
            </span>
            <span className="truncate font-mono text-2xs text-[var(--text-muted)] min-w-0">{oneLine}</span>
            {showDetails ? <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />}
        </ComposerAttachment>
    );
}

export interface ChatApprovalCardsProps {
    approvals: ChatPendingApproval[];
    onDecide: ChatApprovalDecision;
    /** The "Allow in this chat" button. Default true. */
    allowInChat?: boolean;
}

/** Every call waiting for approval, stacked on the composer like queued prompts: Reason, Reject, Allow in this chat, Approve. */
export function ChatApprovalCards({ approvals, onDecide, allowInChat = true }: ChatApprovalCardsProps) {
    return <>{approvals.map(approval => <ApprovalCard key={approval.id} approval={approval} onDecide={onDecide} allowInChat={allowInChat} />)}</>;
}
