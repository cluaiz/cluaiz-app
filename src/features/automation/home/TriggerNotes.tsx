import { CircleAlert, Clock3 } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import type { FlowSummary } from '../../../api/engine/automation';
import { triggerNotes } from './homeText';

/** Why an automation does not start by itself. `onAllow` turns it on again, and the Engine's answer opens the confirm step. */
export function TriggerNotes({ flow, busy, onAllow, className = '' }: { flow: FlowSummary; busy: boolean; onAllow: () => void; className?: string }) {
    const notes = triggerNotes(flow);
    if (!notes.length) return null;
    return <div className={`space-y-xs ${className}`}>
        {notes.map(({ title, reason, needsYes }) => <div key={title + reason} role="status" className="flex flex-wrap items-center gap-x-md gap-y-xs text-sm">
            <span className="min-w-0 flex-1 text-[var(--text-secondary)] [overflow-wrap:anywhere]">
                {needsYes ? <Clock3 className="mr-xs inline h-3.5 w-3.5 align-text-bottom" color="var(--status-warning)" /> : <CircleAlert className="mr-xs inline h-3.5 w-3.5 align-text-bottom" color="var(--status-error)" />}
                <b className="font-medium text-[var(--text-primary)]">{title}</b>{reason && `: ${reason}`}
            </span>
            {needsYes && <Button size="sm" variant="outline" disabled={busy} onClick={event => { event.stopPropagation(); onAllow(); }}>Review and allow</Button>}
        </div>)}
    </div>;
}
