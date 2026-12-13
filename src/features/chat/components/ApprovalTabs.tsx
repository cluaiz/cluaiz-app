import React, { useMemo, useState } from 'react';
import { ShieldAlert, CheckIcon as Check, X, ChevronDown, ChevronUp, MessageSquare } from '../../../../packages/sdk/src/icons/animated/named';
import { useChatStore } from '../../../store/chat/useChatStore';
import { errorMessage } from '../../../api/client/errors';
import { ComposerAttachment } from './ComposerAttachment';
import { decideChatApproval, messageApprovals, type ChatApproval } from '../approvals';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
// CheckIcon is the Lucide-drawn check (the Lottie Check starts empty and only draws on hover)

/** The calls of the open chat that wait for the user's yes or no. */
export function usePendingApprovals(): ChatApproval[] {
    const sessionId = useChatStore(s => s.activeSessionId);
    const messages = useChatStore(s => (s.activeSessionId ? s.sessions[s.activeSessionId]?.messages : undefined));
    return useMemo(() => !sessionId || !messages ? [] : messages.flatMap(messageApprovals).flatMap(request =>
        request.status === 'pending'
            ? [{ sessionId, requestId: request.requestId, toolName: request.toolName, category: request.category, parameters: request.parameters }]
            : []), [sessionId, messages]);
}

/** One waiting call as a card on the input: Approve, Reject (with an optional reason) and the call's arguments. */
function ApprovalTab({ approval }: { approval: ChatApproval }) {
    const [showDetails, setShowDetails] = useState(false);
    const [showReason, setShowReason] = useState(false);
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const decide = async (approved: boolean, remember?: 'chat') => {
        setBusy(true);
        setError(null);
        try {
            await decideChatApproval(approval, approved, approved ? undefined : reason.trim() || undefined, remember);
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const args = typeof approval.parameters === 'object' && approval.parameters !== null
        ? JSON.stringify(approval.parameters, null, 2) : String(approval.parameters ?? '{}');
    const oneLine = args.replace(/\s+/g, ' ');

    // Two rows instead of one crowded line (owner, 2026-11-29): what wants to run, then the answer buttons.
    const button = 'h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-disabled disabled:cursor-default';
    return (
        <ComposerAttachment
            onClick={() => setShowDetails(open => !open)}
            title={showDetails ? 'Hide the arguments' : 'Show the arguments'}
            below={
                <div className="space-y-sm">
                    {(showDetails || showReason || error) && (
                        <div className="space-y-1.5">
                            {showDetails && (
                                <pre className="p-sm bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-lg font-mono text-2xs text-[var(--text-primary)] overflow-x-auto max-h-40 select-text">
                                    {args}
                                </pre>
                            )}
                            {showReason && (
                                <Input
                                    variant="bare"
                                    type="text"
                                    value={reason}
                                    onChange={e => setReason(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') void decide(false); }}
                                    placeholder="Why not? The model reads this (Enter rejects)"
                                    className="w-full h-8 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-lg px-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-color)]"
                                />
                            )}
                            {error && <p role="alert" className="text-xs text-[var(--text-primary)]">Could not answer: {error}</p>}
                        </div>
                    )}
                    <div className="flex items-center gap-sm">
                        <Button variant="bare" type="button" className={`${button} text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]`} disabled={busy} onClick={() => setShowReason(open => !open)} title="Write a reason for the model">
                            <MessageSquare size={14} /> Reason
                        </Button>
                        <div className="flex-1" />
                        <Button variant="bare" type="button" className={`${button} border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]`} disabled={busy} onClick={() => void decide(false)} title="Reject this call">
                            <X size={14} /> Reject
                        </Button>
                        <Button variant="bare" type="button" className={`${button} border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]`} disabled={busy} onClick={() => void decide(true, 'chat')} title="Approve, and let this tool run without asking in this chat for an hour">
                            <Check size={14} /> Allow in this chat
                        </Button>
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

/** Every waiting call of the open chat, stacked on the input like queued prompts. */
export function ApprovalTabs({ approvals }: { approvals: ChatApproval[] }) {
    return <>{approvals.map(approval => <ApprovalTab key={approval.requestId} approval={approval} />)}</>;
}
