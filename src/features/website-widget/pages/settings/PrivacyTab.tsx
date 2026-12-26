import { useEffect, useState } from 'react';
import { Button, HoldButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Skeleton, toast } from '@cluaiz/ui/feedback';
import { ChevronRight, Download } from '@cluaiz/ui/icon/lucide';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { askFilePlace } from '@cluaiz/ui/table';
import { readAnalytics } from '../../data/analyticsRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { LEVELS } from '../analytics/analyticsText.ts';
import { exportName, findPeople, type FoundPerson } from './findPeople.ts';
import { Group, NumberRow, Row, ToggleRow, useSave } from './SettingParts';
import { ONLY_ADMINS, type SettingsHost } from './settingsHost.ts';
import { MOST_DAYS, changes, readSettings } from './settingsShape.ts';

const DAY = 86_400_000;
const dayOf = (at: number) => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export function KeepGroup({ host, source, admin, onOpenLevel }: { host: SettingsHost; source: WidgetSource; admin: boolean; onOpenLevel(): void }) {
    const { keepDays, keepUnsent } = readSettings(host.config), analytics = readAnalytics(host.config.analytics), { save, busy } = useSave();
    /** Fewer days delete chats, so they are counted and asked for first */
    const [fewer, setFewer] = useState<{ days: number; answer(yes: boolean): void } | null>(null);
    const write = (days: number) => save('keepDays', () => host.save(changes.keepDays(days)));
    const keep = async (days: number) => {
        if (keepDays === undefined || days >= keepDays) return write(days);
        return await new Promise<boolean>(answer => setFewer({ days, answer })) ? write(days) : false;
    };
    const answer = (yes: boolean) => { fewer?.answer(yes); setFewer(null); };
    return <Group title="How long things stay" off={admin ? undefined : ONLY_ADMINS}>
        {keepDays !== undefined && <NumberRow title="Chats" says="Counted from the last message. Then the chat and the contact are deleted. Leads stay." value={keepDays} unit="days" most={MOST_DAYS} disabled={!admin || busy.has('keepDays')} onKeep={keep} />}
        {keepUnsent !== undefined && <ToggleRow title="Keep forms that were not sent" says="Shows who stopped at which question. These visitors did not send anything." on={keepUnsent} disabled={!admin || busy.has('keepUnsent')} onChange={on => void save('keepUnsent', () => host.save(changes.keepUnsent(on)))} />}
        <Row title="Numbers of the website" says={analytics ? `${LEVELS[analytics.level].label}.${analytics.level === 'off' ? ' Visits are not counted.' : ` Kept for ${analytics.keep_days.toLocaleString()} days.`}` : 'How much is counted about visits, and for how long.'}>
            <Button size="sm" variant="ghost" aria-label="Change the numbers of the website" onClick={onOpenLevel}>Change<ChevronRight size={14} aria-hidden="true" /></Button></Row>
        {fewer && <FewerDays days={fewer.days} source={source} onAnswer={answer} />}
    </Group>;
}

const olderWords = (count: number | null): string => (count === null ? 'Chats without a message for longer than that are deleted for good, with the contact.' : count === 0 ? 'No chat is older than that now. From then on a chat is deleted with its contact when that time is over.'
    : `${count === 1 ? 'One chat is older than that. It is' : `${count.toLocaleString()} chats are older than that. They are`} deleted for good, with the contact.`);

function FewerDays({ days, source, onAnswer }: { days: number; source: WidgetSource; onAnswer(yes: boolean): void }) {
    const [count, setCount] = useState<number | null>(null);
    useEffect(() => {
        const stop = new AbortController(), filters = [{ field: 'last_activity_at', op: 'range' as const, to: Date.now() - days * DAY }];
        void Promise.all((['all', 'archived', 'blocked'] as const).map(view => source.chats({ view, filters, search: '', sort: null, cursor: null, limit: 1 }, stop.signal)))
            .then(pages => { if (!stop.signal.aborted && pages.every(page => page.total !== null)) setCount(pages.reduce((sum, page) => sum + page.total!, 0)); }, () => { /* the question stands without a number */ });
        return () => stop.abort();
    }, [days, source]);
    return <Dialog open size="sm" tone="danger" onClose={() => onAnswer(false)} title={`Keep chats for ${days.toLocaleString()} ${days === 1 ? 'day' : 'days'} only?`}
        description={`${olderWords(count)} Leads stay.`}
        actions={[{ label: 'Cancel', onClick: () => onAnswer(false) }, { label: 'Delete older chats', variant: 'destructive', onClick: () => onAnswer(true) }]} />;
}

type Found = Awaited<ReturnType<typeof findPeople>> & { words: string };
export function PeopleGroup({ source, admin }: { source: WidgetSource; admin: boolean }) {
    const [words, setWords] = useState(''), [found, setFound] = useState<Found | null>(null), [problem, setProblem] = useState(''), [round, setRound] = useState(0);
    const [asking, setAsking] = useState<FoundPerson | null>(null), [busy, setBusy] = useState<string | null>(null), said = words.trim();
    useEffect(() => {
        setProblem('');
        if (!said || !admin) { setFound(null); return; }
        const stop = new AbortController();
        const timer = setTimeout(() => {
            findPeople(source, said, stop.signal).then(next => { if (!stop.signal.aborted) setFound({ ...next, words: said }); }, error => { if (!stop.signal.aborted) { setFound(null); setProblem(problemText(error)); } });
        }, 250);
        return () => { clearTimeout(timer); stop.abort(); };
    }, [said, source, admin, round]);

    const exportOne = async (person: FoundPerson) => {
        // First the place: a page may ask for it only right after the click
        const place = await askFilePlace(exportName(person.name, new Date().toLocaleDateString('sv')), 'application/json').catch(error => { toast.error(problemText(error)); return null; });
        if (!place) return;
        setBusy(person.visitorId);
        try {
            const bundle = await source.exportVisitor(person.visitorId);
            if (!bundle) { await place.leave(); toast.info(`The server has nothing about ${person.name} any more.`); setRound(at => at + 1); } else {
                await place.write(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
                toast.success(place.sure ? `Saved as ${place.name}` : `${place.name} was given to your downloads`);
            }
        } catch (error) { await place.leave(); toast.error(problemText(error), { title: 'Not exported' }); }
        setBusy(null);
    };
    const deleteOne = async (person: FoundPerson) => {
        setAsking(null);
        setBusy(person.visitorId);
        try {
            if (await source.deleteVisitor(person.visitorId)) toast.success(`All data of ${person.name} is deleted`);
            else toast.warning(`The server had no chat of ${person.name} any more and deleted nothing.`);
        } catch (error) { toast.error(problemText(error), { title: `${person.name} was not deleted` }); }
        setBusy(null);
        setRound(at => at + 1);
    };
    const fresh = found?.words === said ? found : null;
    return <>
        <Group title="Data of one visitor" says="When somebody asks what you have about them, or wants it deleted." off={admin ? undefined : 'Only an owner or admin of your organization can export or delete it.'}>
            <div className="py-md">
                <Input type="search" aria-label="Find a visitor" placeholder="Name, phone, email or words of a message" disabled={!admin} value={words} onChange={event => setWords(event.target.value)} />
                <div role="status">{fresh && fresh.people.length === 0 && <p className="m-0 mt-md text-sm text-[var(--text-secondary)]">Nobody found.</p>}
                    {fresh?.more && <p className="m-0 mt-md text-sm text-[var(--text-secondary)]">More people fit. Write more of the name, number or email.</p>}</div>
                {problem && <div role="alert" className="mt-md flex flex-wrap items-center justify-between gap-sm text-sm text-[var(--status-error)]">{problem}<Button size="sm" variant="outline" onClick={() => setRound(at => at + 1)}>Try again</Button></div>}
                {said && admin && !found && !problem && <div className="mt-md space-y-sm" role="status" aria-label="Searching"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-64 max-w-full" /></div>}
            </div>
            {said && found?.people.map(person => <Row key={person.visitorId} wide title={<span className="flex flex-wrap items-center gap-sm"><span dir="auto">{person.name}</span>{person.inMessage && <Badge size="sm">Found in a message</Badge>}</span>}
                says={person.onlyLead ? <>{[...person.contact, 'Only the lead is left.'].join(' · ')} The server cannot export or delete a lead without its chat.</> : [...person.contact, `Last active ${dayOf(person.seenAt)}`].join(' · ')}>
                <Button size="sm" variant="outline" aria-label={`Export ${person.name}`} disabled={busy !== null || person.onlyLead} onClick={() => void exportOne(person)}><Download size={14} aria-hidden="true" />Export</Button>
                <Button size="sm" variant="destructive" aria-label={`Delete ${person.name}`} disabled={busy !== null || person.onlyLead} onClick={() => setAsking(person)}>Delete</Button></Row>)}
        </Group>
        <Dialog open={asking !== null} onClose={() => setAsking(null)} size="sm" tone="danger" title={`Delete all data of ${asking?.name ?? ''}?`} description="The chat, the contact, the leads and all notes go for good, for the whole team. Export first if you need them."
            actions={[{ label: 'Cancel', variant: 'outline', onClick: () => setAsking(null) }]} footer={<HoldButton tone="danger" onHold={() => { if (asking) void deleteOne(asking); }}>Hold to delete</HoldButton>} />
    </>;
}
