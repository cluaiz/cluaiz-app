import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Skeleton } from '@cluaiz/ui/feedback';
import { ChevronRight } from '@cluaiz/ui/icon/lucide';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { Group, NumberRow, Row, useSave } from './SettingParts';
import { ONLY_ADMINS, type SettingsHost } from './settingsHost.ts';
import { LIMITS, changes, readSettings, type LimitRow } from './settingsShape.ts';

export function LimitsGroup({ host, admin }: { host: SettingsHost; admin: boolean }) {
    const { limits } = readSettings(host.config), { save, busy } = useSave(), [more, setMore] = useState(false);
    const row = ({ id, title, says, unit, most }: LimitRow) => <NumberRow key={id} title={title} says={says} value={limits[id]!} unit={unit} most={most} disabled={!admin || busy.has(id)} onKeep={value => save(id, () => host.save(changes.limit(id, value)))} />;
    const there = LIMITS.filter(({ id }) => limits[id] !== undefined);
    return <Group title="Against misuse" says="One person or program cannot use up your AI." off={admin ? undefined : ONLY_ADMINS}>
        {there.filter(one => !one.more).map(row)}
        {there.some(one => one.more) && <div className="py-sm"><Button size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)}><ChevronRight size={14} aria-hidden="true" className={more ? 'rotate-90' : ''} />More limits</Button></div>}
        {more && there.filter(one => one.more).map(row)}
        {there.length === 0 && <Row title={<span className="text-sm text-[var(--text-secondary)]">The connected server has no limits that can be set.</span>} />}
    </Group>;
}

export function BlockedGroup({ source, onOpen }: { source: WidgetSource; onOpen(): void }) {
    const [count, setCount] = useState<number | null>(null), [problem, setProblem] = useState(''), [round, setRound] = useState(0);
    useEffect(() => {
        const stop = new AbortController();
        setProblem('');
        source.chatCounts({ view: 'blocked', filters: [], search: '' }, ['view'], stop.signal).then(({ view }) => { if (!stop.signal.aborted) setCount(view?.blocked ?? 0); }, error => { if (!stop.signal.aborted) setProblem(problemText(error)); });
        return () => stop.abort();
    }, [source, round]);
    return <Group title="Blocked visitors">
        {problem ? <Row wide title="They could not be counted" says={<span role="alert">{problem}</span>}><Button size="sm" variant="outline" onClick={() => setRound(at => at + 1)}>Try again</Button></Row>
            : count === null ? <Row title={<span className="block" role="status" aria-label="Counting"><Skeleton className="h-4 w-40" /></span>} />
            : <Row title={count === 0 ? 'Nobody is blocked' : count === 1 ? 'One visitor cannot write to you' : `${count.toLocaleString()} visitors cannot write to you`} says="Block and unblock in the Inbox.">
                {count > 0 && <Button size="sm" variant="ghost" aria-label="Show the blocked visitors" onClick={onOpen}>Show<ChevronRight size={14} aria-hidden="true" /></Button>}</Row>}
    </Group>;
}
