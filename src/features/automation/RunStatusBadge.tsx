import { Badge, type BadgeProps } from '@cluaiz/ui/display';

const LOOK: Record<string, { word: string; tone: BadgeProps['tone'] }> = {
    succeeded: { word: 'Worked', tone: 'success' }, failed: { word: 'Failed', tone: 'danger' }, running: { word: 'Running', tone: 'info' },
    queued: { word: 'In line', tone: 'neutral' }, waiting: { word: 'Waiting', tone: 'warning' }, cancelled: { word: 'Stopped', tone: 'neutral' }, skipped: { word: 'Skipped', tone: 'neutral' },
};
/** One word for each status of a run or a step, the same on every page */
export const statusWord = (status: string) => LOOK[status]?.word ?? status;

export function RunStatusBadge({ status }: { status: string }) {
    return <Badge dot size="sm" tone={LOOK[status]?.tone ?? 'neutral'} variant={status === 'cancelled' || status === 'skipped' ? 'outline' : 'soft'}>{statusWord(status)}</Badge>;
}

export const when = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';

/** For a row: how long ago today, the day and the time before that */
export function shortWhen(value?: string | null, now = Date.now()): string {
    if (!value) return '';
    const at = new Date(value), minutes = Math.floor((now - at.getTime()) / 60_000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    const clock = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (at.toDateString() === new Date(now).toDateString()) return `Today, ${clock}`;
    return `${at.toLocaleDateString([], { day: 'numeric', month: 'short', ...(at.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) })}, ${clock}`;
}
