import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { ShieldCheck } from '@cluaiz/ui/icon';
import { errorMessage } from '../../../api/client/errors';
import { decideApproval, listApprovals } from '../../../api/engine/permission/approvals';
import type { PendingPermissionRequest } from '../../../api/engine/permission/permission.types';

/**
 * Questions a running automation waits on in the Engine's approval store (`approvals.list`): an HTTP call that writes
 * or uses a connection or a file (`automation/host/src/http.rs`), a database write (`database.rs`), an approve step. The Engine
 * writes the request into `target` (for HTTP: method, address, `via connection:…`, body size), and the owner answers
 * with `approvals.approve` or `approvals.reject`. Such a run stays `running` while it waits, so it is read here and not
 * from the run list.
 */
const POLL_MS = 1500;
export const fromAutomation = (item: PendingPermissionRequest) => item.principal.startsWith('automation:');
/** Whether an approval was asked by this run: HTTP requests and database writes name the run in the principal, an approve step in the text */
export const ofRun = (item: PendingPermissionRequest, runId: string) => item.principal.endsWith(`:${runId}`) || item.target.includes(`(${runId})`);
export function approvalKind(item: PendingPermissionRequest) {
    if (item.method === 'plugin:http-request') return 'HTTP request';
    if (item.method.startsWith('mcp:') && item.method.endsWith('-write')) return 'Database write';
    return item.method === 'automations.run' ? 'Approval step' : item.method;
}

export function useAutomationApprovals(active: boolean) {
    const [items, setItems] = useState<PendingPermissionRequest[]>([]);
    const [error, setError] = useState('');
    const [tick, setTick] = useState(0);
    useEffect(() => {
        if (!active) { setItems([]); return; }
        let alive = true;
        // The same list again keeps the old array, so a poll does not draw the page again
        const keep = (next: PendingPermissionRequest[]) => setItems(now => now.map(item => item.id).join() === next.map(item => item.id).join() ? now : next);
        const read = () => listApprovals().then(answer => { if (alive) { keep(answer.pending.filter(fromAutomation)); setError(''); } }).catch(reason => { if (alive) { keep([]); setError(errorMessage(reason)); } });
        void read();
        const timer = setInterval(read, POLL_MS);
        return () => { alive = false; clearInterval(timer); };
    }, [active, tick]);
    const decide = async (item: PendingPermissionRequest, approved: boolean) => {
        try { await decideApproval(approved, item.id); }
        catch (reason) { toast.error(errorMessage(reason)); }
        setTick(now => now + 1);
    };
    return { items, error, decide };
}

/** One request with Approve and Deny; `inline` is the one-line form for the logs bar */
export function ApprovalRow({ item, inline = false, onDecide }: { item: PendingPermissionRequest; inline?: boolean; onDecide: (approved: boolean) => void }) {
    return <div role="group" aria-label={`Approval: ${approvalKind(item)}`} className={inline ? 'flex min-w-0 items-center gap-sm' : 'flex items-start gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] p-sm'}>
        <ShieldCheck className="h-4 w-4 shrink-0" color="var(--status-warning)" />
        <div className="min-w-0 flex-1">
            <p className={`text-sm text-[var(--text-primary)] ${inline ? 'line-clamp-2 text-xs [overflow-wrap:anywhere]' : ''}`} title={inline ? item.target : undefined}><b>{approvalKind(item)}</b>{inline ? ` · ${item.target}` : ''}</p>
            {!inline && <p className="break-all font-mono text-xs text-[var(--text-secondary)]">{item.target}</p>}
            {!inline && <p className="text-xs text-[var(--text-muted)]">Asked by {item.principal} · open until {new Date(item.expires_at).toLocaleTimeString()}</p>}
        </div>
        <Button size="sm" variant="outline" onClick={() => onDecide(false)}>Deny</Button>
        <Button size="sm" onClick={() => onDecide(true)}>Approve</Button>
    </div>;
}
