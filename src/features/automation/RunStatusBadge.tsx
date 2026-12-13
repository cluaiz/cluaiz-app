import { Badge, type BadgeProps } from '@cluaiz/ui/display';

const tones: Record<string, BadgeProps['tone']> = {
    succeeded: 'success', failed: 'danger', running: 'info', queued: 'neutral', cancelled: 'neutral',
};

export function RunStatusBadge({ status }: { status: string }) {
    return <Badge dot tone={tones[status] ?? 'neutral'} variant={status === 'cancelled' ? 'outline' : 'soft'}>{status}</Badge>;
}

export const when = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';
