import { useIconHover } from '@animateicons/react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useCallback, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { CepError } from '../../api/client/cep';
import { securityApi, type SecurityAlert } from '../../api/engine/profile/security.api';
import { useSystemEventsStore } from '../../store/engine/useSystemEventsStore';
import { SectionTitle } from './ProfileParts';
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

/** The changes made on this device, newest first */
export const useInboxEntries = (scope: string) => useInbox(state => state.entries).filter(entry => entry.scope === scope);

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
    const result = useProfileQuery(read, revision, true);
    return { alerts: result.data?.alerts, error: result.error, refresh: () => setRevision(value => value + 1) };
}

export function ProfileNotifications({ scope, alerts, alertError, busy, run, refreshAlerts }: {
    scope: string; alerts?: SecurityAlert[]; alertError?: string; busy: boolean; run: ProfileAction; refreshAlerts: () => void;
}) {
    const entries = useInboxEntries(scope);
    const markRead = useInbox(state => state.markRead);
    const unread = entries.filter(entry => !entry.read).length;
    return <section aria-label="Notifications" className="space-y-lg">
        <SectionTitle title="Notifications">Warnings of the Engine, and the changes you made on this page.</SectionTitle>
        {(alerts || alertError) && <Card>
            <CardHeader actions={alerts?.some(alert => !alert.read) && <Button variant="outline" size="sm" disabled={busy} aria-label="Mark all security alerts as read"
                onClick={() => run(async () => { await securityApi.markAlertsRead([]); refreshAlerts(); })}>Mark all as read</Button>}>
                <CardTitle>Engine security alerts</CardTitle>
                <CardDescription>For example a key that runs out soon, or many tries with a wrong key.</CardDescription>
            </CardHeader>
            {alertError && <p role="alert" className="text-base">{alertError}</p>}
            {alerts?.length === 0 && <p className="text-base text-[var(--text-secondary)]">No security alerts.</p>}
            {Boolean(alerts?.length) && <List items={alerts!.map(alert => ({ id: String(alert.id), text: alert.message, time: Date.parse(alert.at), read: alert.read,
                onRead: () => run(async () => { await securityApi.markAlertsRead([alert.id]); refreshAlerts(); }) }))} busy={busy} />}
        </Card>}
        <Card>
            <CardHeader actions={unread > 0 && <Button variant="outline" size="sm" onClick={() => markRead(scope)}>Mark all as read</Button>}>
                <CardTitle>Changes on this device</CardTitle>
                <CardDescription>What was changed on this Profile page with this App: keys, people, organizations, backups.</CardDescription>
            </CardHeader>
            {entries.length ? <List items={entries.map(entry => ({ id: entry.id, text: entry.message, time: entry.time, read: entry.read, onRead: () => markRead(scope, entry.id) }))} />
                : <p className="text-base text-[var(--text-secondary)]">No changes yet.</p>}
        </Card>
    </section>;
}

function List({ items, busy }: { items: { id: string; text: string; time: number; read: boolean; onRead: () => void }[]; busy?: boolean }) {
    return <ul className="divide-y divide-[var(--border-color)]">
        {items.map(item => <li key={item.id} className="flex items-start justify-between gap-md py-md">
            <div className="min-w-0">
                <p className={`text-base [overflow-wrap:anywhere] ${item.read ? '' : 'font-semibold'}`}>{!item.read && <span className="sr-only">Unread. </span>}{item.text}</p>
                {Number.isFinite(item.time) && <time dateTime={new Date(item.time).toISOString()} className="text-sm text-[var(--text-secondary)]">{timestamp.format(item.time)}</time>}
            </div>
            {!item.read && <Button size="sm" variant="ghost" className="shrink-0" disabled={busy} aria-label={`Mark as read: ${item.text}`} onClick={item.onRead}>Mark as read</Button>}
        </li>)}
    </ul>;
}
