import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, BarChart, BarList, type BarChartItem } from '@cluaiz/ui/display';
import { PageBar } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import type { Report } from '../../data/leadRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { NotConnected } from '../../shared/NotConnected';
import { useNow, useSource } from '../inbox/useInbox.ts';
import type { PageView } from '../leads/leadsQuery.ts';
import { Numbers, NumbersWaiting, ReportSection } from './ReportParts';
import { formLoss, fromRows, hourText, lastDays, longText, shortDay, stepRows, stepsTitle, teamRows } from './reportText.ts';
import { useReport } from './useReport.ts';

export interface ReportsPageProps {
    onOpenInbox(): void;
    onOpenLeads(view: PageView): void;
    /** Where an answer is added, for a question the AI could not answer */
    onOpenKnowledge(): void;
    onOpenInstall(): void;
    /** The periods to choose from, in days, and the one to begin with */
    periods?: readonly number[];
    startPeriod?: number;
}

export function ReportsPage(props: ReportsPageProps) {
    const source = useSource();
    return source ? <Reports {...props} source={source} /> : <PageBar title="Reports" />;
}

const LABELS = { visitors: 'Visitors', chats: 'Chats', leads: 'Leads', won: 'Won' };

function Reports({ source, onOpenInbox, onOpenLeads, onOpenKnowledge, onOpenInstall, periods = [7, 30, 90], startPeriod = 30 }: ReportsPageProps & { source: WidgetSource }) {
    const now = useNow(source), [days, setDays] = useState(startPeriod), [round, setRound] = useState(0);
    const { report, phase, error } = useReport(source, lastDays(now, days), round), missing = phase === 'unsupported' || phase === 'error';
    return <>
        <PageBar title="Reports" actions={!missing && <>
            {source.sample && <Badge size="sm" tone="warning">Sample data</Badge>}
            <Tabs variant="segment" size="sm" overflow={false} aria-label="Period" value={String(days)} onChange={id => setDays(Number(id))} items={periods.map(one => ({ id: String(one), label: `${one} days` }))} /></>} />
        {missing ? <NotConnected what="Reports" failed={phase === 'error'} error={error} onAgain={() => setRound(one => one + 1)} onOpenInstall={onOpenInstall} />
            : <div className="min-h-0 flex-1 overflow-y-auto" aria-busy={phase === 'loading'}><div className="mx-auto max-w-5xl p-lg">
                {report ? <Body report={report} {...{ onOpenInbox, onOpenLeads, onOpenKnowledge }} /> : <NumbersWaiting blocks={4} />}</div></div>}
    </>;
}

const busiest = (named: string) => function Busiest({ value, label }: BarChartItem, highest: boolean) {
    return value === 0 && highest ? 'No chats in this time' : <><b className="text-[var(--text-primary)]">{value.toLocaleString()}</b> {named} {label}{highest && ', the busiest'}</>;
};
const perDay = busiest('on'), perHour = busiest('from');

/** Every part stands here only when the server counts it */
function Body({ report, onOpenInbox, onOpenLeads, onOpenKnowledge }: { report: Report } & Pick<ReportsPageProps, 'onOpenInbox' | 'onOpenLeads' | 'onOpenKnowledge'>) {
    const { numbers, steps, chats_per_day: perDays, busy_hours: hours, team, unanswered, forms } = report, from = fromRows(report);
    return <>
        {numbers && <div className="mb-xl border-b border-[var(--border-color)] pb-xl"><Numbers compare numbers={numbers} labels={LABELS} open={{ chats: onOpenInbox, leads: () => onOpenLeads('all'), won: () => onOpenLeads('won') }} /></div>}
        <div className="grid gap-x-2xl gap-y-xl md:grid-cols-2">
            {steps && steps.length > 1 && <ReportSection title={stepsTitle(steps)}><BarList items={stepRows(steps)} max={steps[0].count} /></ReportSection>}
            {perDays && perDays.length > 0 && <ReportSection title="Chats per day"><BarChart aria-label="Chats per day" describe={perDay} items={perDays.map(({ day, count }) => ({ id: day, label: shortDay(day), value: count }))} /></ReportSection>}
            {team && <ReportSection title="The AI and your team"><BarList items={teamRows(team)} max={team.solved_by_ai + team.handed_over} />
                {team.first_answer_ms !== null && <p className="m-0 mt-md text-sm text-[var(--text-secondary)]">Your team gives the first answer after {longText(team.first_answer_ms)} on average.</p>}
                {team.waiting_now > 0 && <Button className="mt-md" size="sm" variant="outline" onClick={onOpenInbox}>{team.waiting_now.toLocaleString()} waiting now</Button>}</ReportSection>}
            {from.length > 0 && <ReportSection title={report.places ? 'Where leads come from' : 'Pages with the most leads'}><BarList items={from} /></ReportSection>}
            {hours && hours.length > 0 && <ReportSection title="Busy hours"><BarChart aria-label="Chats per hour of the day" height={110} describe={perHour} items={hours.map(({ hour, count }) => ({ id: String(hour), label: hourText(hour), value: count }))} /></ReportSection>}
            {forms && forms.length > 0 && <ReportSection title="Forms"><BarList max={Math.max(...forms.map(form => form.opened))} items={forms.map(form => ({ id: form.form_id, label: form.name, value: form.sent, text: formLoss(form) }))} /></ReportSection>}
            {unanswered && unanswered.length > 0 && <ReportSection wide title="Questions the AI could not answer"><ul className="m-0 list-none divide-y divide-[var(--border-color)] border-y border-[var(--border-color)] p-0">
                {unanswered.map(({ question, count }) => <li key={question} className="flex items-center gap-md py-sm text-base"><span dir="auto" className="min-w-0 flex-1 [overflow-wrap:anywhere]">{question}</span>
                    <span className="shrink-0 text-sm tabular-nums text-[var(--text-secondary)]">{count === 1 ? 'once' : `${count.toLocaleString()} times`}</span><Button size="sm" variant="outline" onClick={onOpenKnowledge}>Add an answer</Button></li>)}</ul></ReportSection>}
        </div>
    </>;
}
