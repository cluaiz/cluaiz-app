import { useIconHover } from '@animateicons/react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useCallback, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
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

/** The changes made on this device, newest first */
export const useInboxEntries = (scope: string) => useInbox(state => state.entries).filter(entry => entry.scope === scope);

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

/** The bell and what it holds: warnings of the Engine and changes made with this App, the newest first */
export function ProfileBell({ scope, alerts, alertError, refreshAlerts, busy, run }: {
    scope: string; alerts?: SecurityAlert[]; alertError?: string; refreshAlerts: () => void; busy: boolean; run: ProfileAction;
}) {
    const entries = useInboxEntries(scope);
    const markRead = useInbox(state => state.markRead);
    const items = [...(alerts ?? []).map(alert => ({ id: `alert:${alert.id}`, text: alert.message, time: Date.parse(alert.at), read: alert.read })),
        ...entries.map(entry => ({ id: entry.id, text: entry.message, time: entry.time, read: entry.read }))].sort((a, b) => b.time - a.time);
    const unread = items.filter(item => !item.read).length;
    const { ref, triggerProps } = useIconHover();
    return <Dropdown popupRole="dialog" align="end" panelClassName="w-96 max-w-[90vw]"
        trigger={<Button type="button" variant="ghost" size="icon" className="relative shrink-0" {...triggerProps}
            aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
            <Icons.Bell ref={ref} size={20} />
            {unread > 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-[var(--accent-color)]" />}
        </Button>}>
        {alertError && <p role="alert" className="p-md text-base">Could not load the warnings of the Engine. {alertError}</p>}
        {!items.length ? !alertError && <div className="p-xl text-center"><p className="text-lg font-semibold">All quiet</p><p className="mt-xs text-base text-[var(--text-secondary)]">Warnings and changes show up here.</p></div>
            : <div className="max-h-[60vh] overflow-y-auto p-md">
                <ul className="space-y-lg">{items.map(item => <li key={item.id} className="flex items-baseline gap-md">
                    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${item.read ? '' : 'bg-[var(--accent-color)]'}`} />
                    <div className="min-w-0">
                        <p className={`text-base [overflow-wrap:anywhere] ${item.read ? 'text-[var(--text-secondary)]' : 'font-semibold'}`}>{!item.read && <span className="sr-only">Unread. </span>}{item.text}</p>
                        {Number.isFinite(item.time) && <time dateTime={new Date(item.time).toISOString()} className="text-sm text-[var(--text-secondary)]">{timestamp.format(item.time)}</time>}
                    </div>
                </li>)}</ul>
                {unread > 0 && <Button variant="secondary" className="mt-lg w-full" disabled={busy} onClick={() => {
                    markRead(scope);
                    if (alerts?.some(alert => !alert.read)) run(async () => { await securityApi.markAlertsRead([]); refreshAlerts(); });
                }}>Mark all as read</Button>}
            </div>}
    </Dropdown>;
}
