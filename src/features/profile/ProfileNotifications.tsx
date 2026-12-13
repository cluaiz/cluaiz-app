import { useIconHover } from '@animateicons/react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useCallback, useState } from 'react';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { CepError } from '../../api/client/cep';
import { securityApi, type SecurityAlert } from '../../api/engine/profile/security.api';
import { useSystemEventsStore } from '../../store/engine/useSystemEventsStore';
import { useProfileQuery } from './useProfileQuery';

type Notification = { id: string; scope: string; message: string; time: number; read: boolean };
type Inbox = {
    entries: Notification[];
    add: (scope: string, message: string) => void;
    markRead: (scope: string, id?: string) => void;
};

const inboxLimit = 100;
const useInbox = create<Inbox>()(persist(set => ({
    entries: [],
    add: (scope, message) => set(state => ({
        entries: [{ id: crypto.randomUUID(), scope, message, time: Date.now(), read: false }, ...state.entries].slice(0, inboxLimit),
    })),
    markRead: (scope, id) => set(state => ({
        entries: state.entries.map(entry =>
            !entry.read && entry.scope === scope && (!id || entry.id === id) ? { ...entry, read: true } : entry),
    })),
}), { name: 'cluaiz-profile-notifications', partialize: state => ({ entries: state.entries }) }));

export type ProfileAction = (action: () => Promise<void>, notification?: string) => void;

export function addProfileNotification(scope: string, message: string) {
    useInbox.getState().add(scope, message);
}

export function ProfileNotificationButton({ scope, onOpen, securityUnread }: { scope: string; onOpen: () => void; securityUnread: number }) {
    const unread = useInbox(state => state.entries.filter(entry => entry.scope === scope && !entry.read).length) + securityUnread;
    const { ref, triggerProps } = useIconHover();
    return <Button type="button" variant="outline" size="icon"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={onOpen} {...triggerProps} className="relative">
        <Icons.Bell ref={ref} size={17} />
        {unread > 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[var(--accent-color)]" />}
    </Button>;
}

const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function useSecurityAlerts(owner: boolean, scope?: string) {
    const [revision, setRevision] = useState(0);
    const alert = useSystemEventsStore(state => state.securityAlert);
    const read = useCallback(async (signal: AbortSignal) => {
        if (!owner || !scope) return undefined;
        try { return await securityApi.alerts(signal); }
        catch (reason) {
            if (reason instanceof CepError && reason.code === -32601) return undefined;
            throw reason;
        }
    }, [owner, scope, alert]);
    const result = useProfileQuery(read, revision);
    return { alerts: result.data?.alerts, error: result.error, refresh: () => setRevision(value => value + 1) };
}

export function ProfileNotifications({ scope, alerts, alertError, busy, run, refreshAlerts }: {
    scope: string; alerts?: SecurityAlert[]; alertError?: string; busy: boolean; run: ProfileAction; refreshAlerts: () => void;
}) {
    const entries = useInbox(state => state.entries).filter(entry => entry.scope === scope);
    const markRead = useInbox(state => state.markRead);
    const unread = entries.filter(entry => !entry.read).length;
    return <section aria-labelledby="profile-notifications-title" className="space-y-lg">
        <header className="flex flex-wrap items-center justify-between gap-sm">
            <div>
                <h2 id="profile-notifications-title" className="text-2xl font-bold">Notifications</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">Profile updates on this device.</p>
            </div>
            {unread > 0 && <Button variant="outline" size="sm" onClick={() => markRead(scope)}>Mark all as read</Button>}
        </header>
        {(alerts || alertError) && <Card className="space-y-sm p-5">
            <div className="flex flex-wrap items-center justify-between gap-sm">
                <h3 className="font-semibold">Engine security alerts</h3>
                {alerts?.some(alert => !alert.read) && <Button variant="outline" size="sm" disabled={busy}
                    onClick={() => run(async () => { await securityApi.markAlertsRead([]); refreshAlerts(); })}>Mark all security alerts as read</Button>}
            </div>
            {alertError && <p role="alert">{alertError}</p>}
            {alerts?.length === 0 && <p className="text-base text-[var(--text-secondary)]">No security alerts.</p>}
            {alerts?.map(alert => <div key={alert.id} className="flex flex-wrap items-center justify-between gap-sm border-t border-[var(--border-color)] py-sm text-base">
                <div><p className={alert.read ? '' : 'font-semibold'}>{alert.message}</p>
                    <time dateTime={alert.at}>{new Date(alert.at).toLocaleString()}</time></div>
                {!alert.read && <Button size="sm" variant="ghost" disabled={busy}
                    onClick={() => run(async () => { await securityApi.markAlertsRead([alert.id]); refreshAlerts(); })}>Mark as read</Button>}
            </div>)}
        </Card>}
        {entries.length ? <Card className="p-0!">
            <ul className="divide-y divide-[var(--border-color)]">
                {entries.map(entry => <li key={entry.id} className="flex items-start justify-between gap-md px-lg py-md sm:px-5">
                    <div className="min-w-0">
                        <p className={entry.read ? 'text-base' : 'text-base font-semibold'}>
                            {!entry.read && <span className="sr-only">Unread. </span>}{entry.message}
                        </p>
                        <time dateTime={new Date(entry.time).toISOString()} className="text-sm text-[var(--text-secondary)]">
                            {timestamp.format(entry.time)}
                        </time>
                    </div>
                    {!entry.read && <Button size="sm" variant="ghost"
                        aria-label={`Mark as read: ${entry.message}`} onClick={() => markRead(scope, entry.id)}>Mark as read</Button>}
                </li>)}
            </ul>
        </Card> : <Card className="p-5 text-base text-[var(--text-secondary)]">No profile notifications yet.</Card>}
    </section>;
}
