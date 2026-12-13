import { useCallback, useRef, useState } from 'react';
import { profileApi } from '../../api/engine/profile/profile.api';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { CalendarDropdown } from '../../components/ui/dropdown/CalendarDropdown';
import { downloadFile } from '../workspace/utils/zipExport';
import { useProfileQuery } from './useProfileQuery';
import type { ProfileAction } from './ProfileNotifications';

const number = new Intl.NumberFormat();
const label = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const utcToday = () => new Date().toISOString().slice(0, 10);
const calendarDate = (key: string) => new Date(`${key}T12:00:00`);
const dateKey = (day: Date) => [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
].join('-');

export function ProfileBackup({ busy, run }: { busy: boolean; run: ProfileAction }) {
    const [path, setPath] = useState('');
    return <Card className="space-y-md p-5">
        <h3 className="font-semibold">Backup</h3>
        <Button variant="outline" disabled={busy} onClick={() => run(async () => {
            setPath('');
            setPath((await profileApi.backup()).path);
        }, 'Backup completed.')}>Back up now</Button>
        {path && <p role="status" className="break-all text-base">Backup saved to {path}</p>}
    </Card>;
}

export function ProfileUsage({ orgId, owner, busy, run }: {
    orgId: string; owner: boolean; busy: boolean; run: ProfileAction;
}) {
    const [from, setFrom] = useState(utcToday);
    const [to, setTo] = useState(utcToday);
    const [revision, setRevision] = useState(0);
    const read = useCallback((signal: AbortSignal) => profileApi.usage({ org_id: orgId, from, to }, signal), [orgId, from, to]);
    const { data, error } = useProfileQuery(read, revision);
    return <section className="space-y-lg" aria-label="Activity and usage">
        <div className="flex flex-wrap items-end justify-between gap-md">
            <div>
                <h2 className="text-2xl font-bold">Activity &amp; Usage</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">Model requests and tokens in the active organization.</p>
            </div>
            <div className="flex flex-wrap items-end gap-sm">
                <DateField name="From (UTC)" value={from} max={utcToday()} onChange={day => { setFrom(day); if (day > to) setTo(day); }} />
                <DateField name="To (UTC)" value={to} max={utcToday()} onChange={day => { setTo(day); if (day < from) setFrom(day); }} />
                <Button variant="outline" onClick={() => setRevision(value => value + 1)}>Refresh</Button>
                <Button variant="outline" disabled={busy || !data} onClick={() => run(async () => {
                    const { csv } = await profileApi.usageCsv({ org_id: orgId, from, to });
                    await downloadFile(`usage-${from}-${to}.csv`, csv, 'text/csv;charset=utf-8');
                })}>Download CSV</Button>
            </div>
        </div>
        {error ? <p role="alert">Could not load usage. {error}</p> : !data ? <p role="status">Loading usage…</p> :
            <Card className="overflow-x-auto p-lg">
                {data.rows.length === 0 ? <p>No usage recorded for this range.</p> : <table className="w-full text-left text-base">
                    <thead><tr>{['User', 'Model', 'Requests', 'Input tokens', 'Output tokens', 'Time (ms)'].map(heading =>
                        <th key={heading} scope="col" className="px-md py-sm">{heading}</th>)}</tr></thead>
                    <tbody className="divide-y divide-[var(--border-color)]">
                        {data.rows.map(row => <tr key={JSON.stringify([row.user, row.model])}>
                            <td className="px-md py-sm">{row.user}</td><td className="px-md py-sm">{row.model}</td>
                            {[row.requests, row.input_tokens, row.output_tokens, row.ms].map((value, index) =>
                                <td key={index} className="px-md py-sm tabular-nums">{number.format(value)}</td>)}
                        </tr>)}
                    </tbody>
                </table>}
            </Card>}
        {owner && <ProfileBackup busy={busy} run={run} />}
    </section>;
}

function DateField({ name, value, max, onChange }: { name: string; value: string; max: string; onChange: (date: string) => void }) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    return <div className="relative min-w-36">
        <span className="mb-xs block text-sm text-[var(--text-secondary)]">{name}</span>
        <Button ref={trigger} variant="outline" aria-label={`${name}, ${label.format(calendarDate(value))}`} aria-expanded={open}
            onClick={() => setOpen(current => !current)}>
            {label.format(calendarDate(value))}<Icons.Calendar size={15} />
        </Button>
        <CalendarDropdown mode="single" isOpen={open} onClose={() => setOpen(false)} triggerRef={trigger}
            date={calendarDate(value)} maxDate={calendarDate(max)} onDateChange={day => onChange(dateKey(day))} align="left" />
    </div>;
}
