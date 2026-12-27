import { Button } from '@cluaiz/ui/button';
import { ShieldCheck } from '@cluaiz/ui/icon';
import { PlaceLabel } from '../places/PlaceChooser';
import { askText, type Ask } from './asks';

const until = (value: string) => { const at = new Date(value); return at.toLocaleString([], { ...(at.toDateString() !== new Date().toDateString() && { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }); };

/** One request: what it will do in plain words, the exact request, who asks, and Approve or Deny. `small`: inside the details of its run */
export function ApprovalCard({ ask, place, small = false, onDecide, onOpenRun }: { ask: Ask; place?: string; small?: boolean; onDecide: (approved: boolean) => void; onOpenRun?: () => void }) {
    const { title, text } = askText(ask.item);
    return <article aria-label={title} className="flex flex-col gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
        <div className="flex items-start gap-md">
            {!small && <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-warning)]" aria-hidden="true" />}
            <div className="min-w-0 flex-1 space-y-xs">
                <h3 className="text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">{title}</h3>
                <p className="text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{text}</p>
                {ask.item.method !== 'automations.run' && <p className="custom-scrollbar max-h-32 overflow-y-auto rounded-[var(--radius-md)] bg-[var(--bg-primary)] px-sm py-xs font-mono text-xs text-[var(--text-secondary)] [overflow-wrap:anywhere]">{ask.item.target}</p>}
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-md gap-y-sm">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-md gap-y-xs text-sm text-[var(--text-muted)]">
                {!small && <span className="font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{ask.automation}</span>}
                {!small && place && <PlaceLabel name={place} personal={ask.home === null} />}
                <span>Open until {until(ask.item.expires_at)}</span>
                {onOpenRun && <Button size="sm" variant="ghost" onClick={onOpenRun}>See the run</Button>}
            </div>
            <div className="flex shrink-0 gap-sm"><Button size="sm" variant="outline" onClick={() => onDecide(false)}>Deny</Button><Button size="sm" onClick={() => onDecide(true)}>Approve</Button></div>
        </div>
    </article>;
}
