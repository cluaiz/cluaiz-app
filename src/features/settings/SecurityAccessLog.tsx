import { useCallback, useState } from 'react';
import { accessResults, securityApi, type AccessFilter } from '../../api/engine/profile/security.api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useProfileQuery } from '../profile/useProfileQuery';

const time = (date: string) => new Date(date).toLocaleString();

export function SecurityAccessLog() {
    const [filter, setFilter] = useState<AccessFilter>({});
    const [revision, setRevision] = useState(0);
    const read = useCallback((signal: AbortSignal) => securityApi.access(filter, signal), [filter]);
    const log = useProfileQuery(read, revision);
    const summary = useProfileQuery(securityApi.summary, revision);
    const error = log.error || summary.error;
    return <Card className="space-y-4 p-5">
        <h3 className="font-semibold">API access log</h3>
        <form className="grid gap-3 sm:grid-cols-3" onSubmit={event => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const text = (key: string) => String(values.get(key) ?? '').trim() || undefined;
            const from = text('from');
            const to = text('to');
            setFilter({ key: text('key'), ip: text('ip'), result: accessResults.find(value => value === text('result')),
                from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(to).toISOString() : undefined });
            setRevision(value => value + 1);
        }}>
            <label className="space-y-1 text-sm">Key name<Input name="key" /></label>
            <label className="space-y-1 text-sm">Client address<Input name="ip" /></label>
            <label className="grid gap-1 text-sm">Result
                <select className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3" name="result">
                    <option value="">All results</option>
                    {accessResults.map(result => <option key={result} value={result}>{result.replace(/_/g, ' ')}</option>)}
                </select>
            </label>
            <label className="space-y-1 text-sm">From (local time)<Input type="datetime-local" name="from" /></label>
            <label className="space-y-1 text-sm">Before (local time)<Input type="datetime-local" name="to" /></label>
            <Button className="self-end" type="submit">Filter access log</Button>
        </form>
        {error && <p role="alert">{error}</p>}
        {!log.data && !log.error && <p role="status">Loading access log…</p>}
        {log.data && (log.data.lines.length ? <div className="overflow-auto"><table className="w-full text-left text-sm">
            <thead><tr>{['Time', 'Key', 'Address', 'Route', 'Result'].map(label => <th scope="col" className="p-2" key={label}>{label}</th>)}</tr></thead>
            <tbody>{log.data.lines.map((line, index) => <tr key={`${line.ts}-${index}`} className="border-t border-[var(--border-color)]">
                <td className="p-2">{time(line.ts)}</td><td className="p-2">{line.key}</td>
                <td className="p-2">{line.ip}</td><td className="p-2">{line.route}</td><td className="p-2">{line.result.replace(/_/g, ' ')}</td>
            </tr>)}</tbody>
        </table></div> : <p className="text-sm text-[var(--text-secondary)]">No matching access entries.</p>)}
        {summary.data && <details className="space-y-2">
            <summary className="cursor-pointer text-sm font-medium">Access summary</summary>
            <h4 className="text-sm font-medium">Keys</h4>
            {Object.entries(summary.data.keys).map(([key, row]) => <p key={key} className="text-sm">{key} · {row.requests} requests · {row.denied} denied</p>)}
            <h4 className="text-sm font-medium">Client addresses</h4>
            {Object.entries(summary.data.ips).map(([ip, row]) => <p key={ip} className="text-sm">{ip} · {row.known ? 'Known' : 'Unknown'} · {row.requests} requests · {row.denied} denied</p>)}
        </details>}
    </Card>;
}
