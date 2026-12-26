import { useState } from 'react';
import { Button } from '../button/Button';
import { IconButton } from '../button/IconButton';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Tabs } from '../navigation/Tabs';
import { Calendar } from '../select/Calendar';
import { Dropdown } from '../select/Dropdown';
import { DropdownItem } from '../select/DropdownMenu';
import { ANY_TIME, dayOf, monthOf, periodText, startOf, type Period } from './period';

export interface PeriodFilterProps {
    value: Period;
    onChange: (period: Period) => void;
    /** What the time is about, for example "Came in". Read by screen readers and shown over the choices. */
    label: string;
    now?: number;
    /** `icon`: only the calendar, for a narrow bar. Default: `chip`, with the time in words. */
    trigger?: 'chip' | 'icon';
    align?: 'start' | 'end';
}

type Way = 'near' | 'month' | 'dates';
const MONTHS = Array.from({ length: 12 }, (_, month) => month);

/** The time filter of a list: the last days, any month of any year with two clicks, or a first and a last day. */
export function PeriodFilter({ value, onChange, label, now = Date.now(), trigger = 'chip', align = 'start' }: PeriodFilterProps) {
    const any = value.kind === 'any', words = periodText(value);
    return <Dropdown popupRole="dialog" size="sm" trigger={trigger} align={align} icon={CalendarDays} badge={trigger === 'icon' && !any ? 1 : 0} label={words}
        triggerClassName="tabular-nums" aria-label={`${label}: ${words}`} title={label} panelClassName="max-h-[min(26rem,var(--dd-room,100vh))]">
        {({ close }) => <PeriodChoices value={value} now={now} label={label} onPick={next => { close(); onChange(next); }} />}
    </Dropdown>;
}

function PeriodChoices({ value, now, label, onPick }: { value: Period; now: number; label: string; onPick: (period: Period) => void }) {
    const today = new Date(now), thisMonth = monthOf(today);
    const [way, setWay] = useState<Way>(value.kind === 'dates' ? 'dates' : value.kind === 'month' && value.month !== thisMonth ? 'month' : 'near');
    const [year, setYear] = useState(() => (value.kind === 'month' ? startOf(value.month) : value.kind === 'dates' ? startOf(value.from) : today).getFullYear());
    const [first, setFirst] = useState<string | null>(null);
    const near: [string, Period][] = [['Any time', ANY_TIME], ['Today', { kind: 'days', days: 1 }], ['Last 7 days', { kind: 'days', days: 7 }], ['Last 30 days', { kind: 'days', days: 30 }], ['This month', { kind: 'month', month: thisMonth }]];
    const same = (one: Period) => JSON.stringify(one) === JSON.stringify(value);
    const pickDay = (day: string) => {
        if (first === null) setFirst(day);
        else onPick({ kind: 'dates', from: day < first ? day : first, to: day < first ? first : day });
    };
    return <div role="group" aria-label={label} className="w-[calc(var(--control-h-sm)*7+var(--space-2)*4)] max-w-full space-y-sm p-sm">
        <Tabs<Way> variant="segment" size="sm" fullWidth overflow={false} aria-label="How to choose the time" value={way} onChange={next => { setWay(next); setFirst(null); }}
            items={[{ id: 'near', label: 'Recent' }, { id: 'month', label: 'Month' }, { id: 'dates', label: 'Dates' }]} />
        {way === 'near' && <div>{near.map(([text, period]) => <DropdownItem key={text} role="menuitemradio" selected={same(period)} onClick={() => onPick(period)}>{text}</DropdownItem>)}</div>}
        {way === 'month' && <div className="space-y-sm">
            <div className="flex items-center justify-between">
                <IconButton size="sm" aria-label="Year before" onClick={() => setYear(year - 1)}><ChevronLeft size={16} aria-hidden="true" /></IconButton>
                <span role="status" className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">{year}</span>
                <IconButton size="sm" aria-label="Year after" disabled={year >= today.getFullYear()} onClick={() => setYear(year + 1)}><ChevronRight size={16} aria-hidden="true" /></IconButton>
            </div>
            <div className="grid grid-cols-3 gap-xs">{MONTHS.map(at => {
                const month = monthOf(new Date(year, at, 1)), chosen = value.kind === 'month' && value.month === month;
                return <Button key={at} size="sm" variant={chosen ? 'default' : 'ghost'} aria-pressed={chosen} disabled={month > thisMonth} onClick={() => onPick({ kind: 'month', month })}
                    aria-label={new Date(year, at, 1).toLocaleDateString([], { month: 'long', year: 'numeric' })}>{new Date(year, at, 1).toLocaleDateString([], { month: 'short' })}</Button>;
            })}</div>
        </div>}
        {way === 'dates' && <div>
            <p role="status" className="m-0 px-sm pb-xs text-center text-sm text-[var(--text-secondary)]">{first === null ? 'Choose the first day' : `From ${periodText({ kind: 'dates', from: first, to: first })}. Choose the last day`}</p>
            <Calendar mode="single" date={first !== null ? startOf(first) : value.kind === 'dates' ? startOf(value.from) : value.kind === 'month' ? startOf(value.month) : today} maxDate={today} onDateChange={date => pickDay(dayOf(date))} />
        </div>}
    </div>;
}
