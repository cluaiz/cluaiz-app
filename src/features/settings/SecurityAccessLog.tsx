import { useCallback, useState } from 'react';
import { accessResults, securityApi, type AccessFilter } from '../../api/engine/profile/security.api';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { useProfileQuery } from '../profile/useProfileQuery';

const time = (date: string) => new Date(date).toLocaleString();

export function SecurityAccessLog() {
    const [filter, setFilter] = useState<AccessFilter>({});
    const [revision, setRevision] = useState(0);
    const read = useCallback((signal: AbortSignal) => securityApi.access(filter, signal), [filter]);
    const log = useProfileQuery(read, revision);
    const summary = useProfileQuery(securityApi.summary, revision);
    const error = log.error || summary.error;
    return <Card className="space-y-lg p-5">
        <h3 className="font-semibold">API access log</h3>
        <form className="grid gap-md sm:grid-cols-3" onSubmit={event => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const text = (key: string) => String(values.get(key) ?? '').trim() || undefined;
            const from = text('from');
            const to = text('to');
            setFilter({ key: text('key'), ip: text('ip'), result: accessResults.find(value => value === text('result')),
                from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to).toISOString() : undefined });
            setRevision(value => value + 1);
        }}>
            <label className="space-y-xs text-base">Key name<Input name="key" /></label>
            <label className="space-y-xs text-base">Client address<Input name="ip" /></label>
            <label className="grid gap-xs text-base">Result
                <Dropdown name="result" aria-label="Result" defaultValue="" placeholder="All results"
                    options={[{ value: '', label: 'All results' }, ...accessResults.map(result => ({ value: result, label: result.replace(/_/g, ' ') }))]} />
            </label>
            <label className="space-y-xs text-base">From (local time)<Input type="datetime-local" name="from" /></label>
            <label className="space-y-xs text-base">Before (local time)<Input type="datetime-local" name="to" /></label>
            <Button className="self-end" type="submit">Filter access log</Button>
        </form>
        {error && <p role="alert">{error}</p>}
        {!log.data && !log.error && <PageSkeleton variant="list" count={5} label="Loading access log" />}
        {log.data && (log.data.lines.length ? <div className="overflow-auto"><table className="w-full text-left text-base">
            <thead><tr>{['Time', 'Key', 'Address', 'Route', 'Result'].map(label => <th scope="col" className="p-sm" key={label}>{label}</th>)}</tr></thead>
            <tbody>{log.data.lines.map((line, index) => <tr key={`${line.ts}-${index}`} className="border-t border-[var(--border-color)]">
                <td className="p-sm">{time(line.ts)}</td><td className="p-sm">{line.key}</td>
                <td className="p-sm">{line.ip}</td><td className="p-sm">{line.route}</td><td className="p-sm">{line.result.replace(/_/g, ' ')}</td>
            </tr>)}</tbody>
        </table></div> : <p className="text-base text-[var(--text-secondary)]">No matching access entries.</p>)}
        {summary.data && <details className="space-y-sm">
            <summary className="cursor-pointer text-base font-medium">Access summary</summary>
            <h4 className="text-base font-medium">Keys</h4>
            {Object.entries(summary.data.keys).map(([key, row]) => <p key={key} className="text-base">{key} · {row.requests} requests · {row.denied} denied</p>)}
            <h4 className="text-base font-medium">Client addresses</h4>
            {Object.entries(summary.data.ips).map(([ip, row]) => <p key={ip} className="text-base">{ip} · {row.known ? 'Known' : 'Unknown'} · {row.requests} requests · {row.denied} denied</p>)}
        </details>}
    </Card>;
}
