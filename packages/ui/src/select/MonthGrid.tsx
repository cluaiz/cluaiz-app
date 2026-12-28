import { useState } from 'react';
import { Icons as AnimatedIcons } from '../icon/animated';
const { ChevronLeft, ChevronRight } = AnimatedIcons;

export interface MonthGridProps {
    /** The chosen months, such as "2026-03". The same month twice is one month. */
    value?: { from: string; to: string };
    /** The first month that can be chosen */
    min?: string;
    /** The last month that can be chosen */
    max: string;
    /** The month that was clicked first, while the second one is chosen: the months up to the pointer are shown as the range */
    start?: string;
    /** Further months from `start` than this cannot be chosen */
    most?: number;
    onPick: (month: string) => void;
    className?: string;
}

const short = new Intl.DateTimeFormat(undefined, { month: 'short' }), long = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const count = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** The twelve months of a year, in the look of `Calendar`: for a range too long to click day by day. Put it inside a Dropdown. */
export function MonthGrid({ value, min, max, start, most = Infinity, onPick, className = '' }: MonthGridProps) {
    const [year, setYear] = useState(() => Number((value?.to ?? max).slice(0, 4))), [near, setNear] = useState<string>();
    const range = start && near ? near < start ? { from: near, to: start } : { from: start, to: near } : value;
    const move = (by: number, label: string, closed: boolean) => <button type="button" aria-label={label} disabled={closed} onClick={() => setYear(year + by)}
        className="ui-cal-nav" style={closed ? { visibility: 'hidden' } : undefined}>{by < 0 ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}</button>;
    return <div role="group" aria-label="Choose the first and the last month" className={`ui-cal ${className}`}>
        <div className="ui-cal-header">
            {move(-1, 'Previous year', Boolean(min && year <= Number(min.slice(0, 4))))}
            <span className="ui-cal-title">{year}</span>
            {move(1, 'Next year', year >= Number(max.slice(0, 4)))}
        </div>
        <div className="ui-cal-months" onMouseLeave={() => setNear(undefined)}>{Array.from({ length: 12 }, (_, n) => {
            const month = `${year}-${String(n + 1).padStart(2, '0')}`, day = new Date(year, n, 1);
            const closed = month > max || Boolean(min && month < min) || Boolean(start && Math.abs(count(month) - count(start)) > most);
            const selection = !range || month < range.from || month > range.to ? undefined
                : range.from === range.to ? 'single' : month === range.from ? 'start' : month === range.to ? 'end' : 'middle';
            return <button key={month} type="button" className="ui-cal-day" aria-label={long.format(day)} aria-pressed={Boolean(selection)} disabled={closed}
                data-selection={selection} data-future={closed ? '' : undefined} data-today={month === max ? '' : undefined}
                onMouseEnter={() => { if (!closed) setNear(month); }} onClick={() => onPick(month)}>{short.format(day)}</button>;
        })}</div>
    </div>;
}
