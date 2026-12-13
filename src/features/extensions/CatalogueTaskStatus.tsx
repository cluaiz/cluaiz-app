import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent } from '@cluaiz/ui/display';
import { Dialog } from '@cluaiz/ui/overlay';
import type { TaskView } from '../../api/client/cepTask';
import type { TaskReceipt } from './catalogueTaskReceipt';
import { AlertCircle, CheckCircle2, Loader2, PauseCircle } from '../../../packages/sdk/src/icons/animated/named';

interface Props {
  scope: string; receipt: TaskReceipt | null; task?: TaskView; result?: unknown;
  busy: boolean; cancelling: boolean; error?: string; warning?: string;
  refresh(): void; cancel(): Promise<void>; forget(): void;
}

/** Byte counts as KB/MB/GB; other units as plain numbers */
const amount = (value: number, unit?: string) => unit !== 'bytes' ? value.toLocaleString()
  : value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(2)} GB` : value >= 1024 ** 2 ? `${(value / 1024 ** 2).toFixed(1)} MB` : `${Math.ceil(value / 1024)} KB`;

/** Actual Engine state, current-transfer counters, and separate observation/cancel controls. */
export function CatalogueTaskStatus(view: Props) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setConfirm(false); }, [view.scope, view.receipt]);
  if (!view.receipt && !view.error && !view.warning) return null;
  const progress = view.task?.progress;
  const measured = progress && progress.total !== undefined && progress.total > 0 && progress.done <= progress.total;
  const terminal = view.task && !['working', 'input_required'].includes(view.task.status);
  const status = view.result ? 'Installed'
    : view.task?.status === 'cancelled' ? 'Cancellation acknowledged'
    : view.error ? 'Task needs attention'
    : view.task?.status === 'completed' ? 'Checking final installation result'
    : view.task?.status === 'failed' ? 'Failed'
    : view.task?.status === 'input_required' ? 'Waiting for input / approval'
    : view.busy ? 'Working' : 'Task observation paused';
  const percent = measured ? Math.min(100, Math.round(progress.done / progress.total! * 100)) : undefined;
  const Icon = view.result ? CheckCircle2 : view.error ? AlertCircle : view.busy ? Loader2 : PauseCircle;
  const tone = view.result ? 'text-[var(--status-success)]' : view.error ? 'text-[var(--status-error)]' : view.busy ? 'text-[var(--accent-color)] animate-spin' : 'text-[var(--text-muted)]';
  return <Card><CardContent className="space-y-md p-lg" data-testid="catalogue-task-status">
    <div className="flex flex-wrap items-start justify-between gap-md">
      <div className="min-w-0 flex items-start gap-md"><Icon size={20} className={`shrink-0 mt-0.5 ${tone}`} />
      <div className="min-w-0"><p role="status" className="text-base font-semibold">{status}{percent !== undefined && view.busy ? ` · ${percent}%` : ''}</p>
        {view.receipt && <p className="text-sm break-all text-[var(--text-secondary)]">{view.receipt.target}</p>}
        {view.receipt?.taskId && <p className="text-2xs break-all font-mono text-[var(--text-muted)]">{view.receipt.taskId}</p>}</div></div>
      <div className="flex flex-wrap gap-sm">
        {view.receipt?.taskId && <Button variant="outline" size="sm" disabled={view.busy || view.cancelling} onClick={view.refresh}>Recheck task</Button>}
        {view.receipt?.taskId && !terminal && <Button variant="outline" size="sm" disabled={view.cancelling} onClick={() => void view.cancel()}>{view.cancelling ? 'Requesting cancellation…' : 'Cancel task'}</Button>}
        <Button variant="ghost" size="sm" disabled={view.cancelling} onClick={() => terminal ? view.forget() : setConfirm(true)}>{terminal ? 'Dismiss' : 'Forget tracking'}</Button>
      </div>
    </div>
    {view.busy && <div role="progressbar" aria-label="Current transfer progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
      <div style={percent === undefined ? undefined : { width: `${percent}%` }}
        className={`h-full rounded-full bg-[var(--accent-color)] transition-[width] duration-slow ${percent === undefined ? 'w-1/3 animate-pulse' : ''}`} />
    </div>}
    {progress && view.busy && <p className="text-sm break-words text-[var(--text-secondary)]">Current file: {amount(progress.done, progress.unit)}{progress.total !== undefined ? ` / ${amount(progress.total, progress.unit)}` : ''}{progress.unit && progress.unit !== 'bytes' ? ` ${progress.unit}` : ''}{progress.message ? ` · ${progress.message}` : ''}</p>}
    {view.task?.status_message && view.task.status_message !== view.error && <p className="text-sm break-words text-[var(--text-secondary)]">{view.task.status_message}</p>}
    {view.error && <p role="alert" className="text-base break-words text-[var(--status-error)]">{view.error}</p>}
    {view.warning && <p role="alert" className="text-sm text-[var(--text-secondary)]">{view.warning}</p>}
    <p className="text-sm text-[var(--text-muted)]">Work continues when you leave this page. Return here to check the same task. Tracking may be unavailable after an Engine restart or task expiry.</p>
    {view.task?.status === 'cancelled' && <p className="text-sm text-[var(--text-secondary)]">Cancellation is cooperative; worker cleanup may continue. Partial or installed files are not rolled back.</p>}
    {confirm && <Dialog open size="sm"
        title="Forget local task tracking?"
        description="This only removes the App reference. It does not cancel the Engine task or delete files. Starting the operation again could duplicate work if the old task is still running."
        onClose={() => setConfirm(false)}
        actions={[
            { label: 'Cancel', onClick: () => setConfirm(false) },
            { label: 'Forget reference', onClick: () => { setConfirm(false); view.forget(); } },
        ]} />}
  </CardContent></Card>;
}
