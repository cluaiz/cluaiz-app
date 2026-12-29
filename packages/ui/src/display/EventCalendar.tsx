import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../button/Button';
import { IconButton } from '../button/IconButton';
import { Tabs } from '../navigation/Tabs';
import { cn } from '../utils/cn';
import { calendarWeeks, dayKey, eventsByDay, keyDate, placeInDay, shiftDay, shiftMonth, type CalendarEvent, type EventCalendarView } from './eventCalendarModel';

export { calendarSpan } from './eventCalendarModel';
export type { CalendarEvent, EventCalendarView } from './eventCalendarModel';

export interface CalendarPlace { day: string; /** Minutes after midnight; null: the whole day */ minutes: number | null }

export interface EventCalendarProps {
    view: EventCalendarView;
    onView: (view: EventCalendarView) => void;
    /** A day of the month or week on screen, "2026-12-29" */
    day: string;
    onDay: (day: string) => void;
    events: readonly CalendarEvent[];
    /** First day of the week: 0 is Sunday, 1 Monday, 6 Saturday */
    weekStart?: number;
    now?: number;
    /** The chosen day, or an hour of it */
    selected?: CalendarPlace | null;
    /** A click on a day, on an hour, or on "+ 4" of a day with many events */
    onSelect: (place: CalendarPlace) => void;
    /** What belongs to the chosen day (its list, a form). It opens in the calendar: under its week, or over the hours. */
    detail?: React.ReactNode;
    onOpen: (event: CalendarEvent) => void;
    /** A drag, or Alt with an arrow key, moved an event that is `movable`. Without it nothing can be moved. */
    onMove?: (event: CalendarEvent, to: CalendarPlace) => void;
    className?: string;
}

/** Below this width a day of the month has marks in place of titles, and a week shows the hours of one day */
const NARROW = 560;
const SHOWN = 3, STEP = 15;
const words = (day: string, options: Intl.DateTimeFormatOptions) => keyDate(day).toLocaleDateString([], options);
const clock = (minutes: number) => new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const labelOf = (event: CalendarEvent) => event.label ?? `${event.minutes === null ? '' : `${clock(event.minutes)}, `}${event.title}`;

const LOOK = {
    filled: 'border-transparent bg-[var(--bg-tertiary)] text-[var(--text-primary)]',
    dashed: 'border-dashed border-[var(--border-strong)] bg-[var(--bg-primary)] text-[var(--text-secondary)]',
};
const STATE = { done: 'line-through opacity-60', failed: 'text-[var(--status-error)]', late: 'text-[var(--status-error)]' };
const RING = 'focus-visible:outline-[length:var(--focus-ring-w)] focus-visible:outline-[var(--focus-ring-color)] outline-offset-[var(--focus-ring-w)]';

/**
 * A calendar of events: a month, a week or a day. A click on a day or an hour chooses it, and `detail` opens there in place.
 * Events can be dragged with the mouse or a pen; with the keyboard Alt and an arrow key move the event in focus by a day, or by a
 * week or a quarter of an hour. It only shows and moves: on which days something falls is known by the caller.
 */
export function EventCalendar({ view, onView, day, onDay, events, weekStart = 1, now = Date.now(), selected, onSelect, detail, onOpen, onMove, className = '' }: EventCalendarProps) {
    const frame = useRef<HTMLDivElement>(null), [narrow, setNarrow] = useState(false);
    useLayoutEffect(() => {
        const box = frame.current;
        if (!box) return;
        const measure = () => setNarrow(box.clientWidth > 0 && box.clientWidth < NARROW);
        measure();
        const watch = new ResizeObserver(measure);
        watch.observe(box);
        return () => watch.disconnect();
    }, []);
    const today = dayKey(new Date(now)), hours = view !== 'month';
    const weeks = useMemo(() => calendarWeeks(view, day, weekStart), [view, day, weekStart]);
    const byDay = useMemo(() => eventsByDay(events), [events]);
    const drag = useDrag(onMove);
    const choose = (place: CalendarPlace) => { if (!drag.moved.current) onSelect(place); };
    const title = view === 'day' ? words(day, { weekday: narrow ? 'short' : 'long', day: 'numeric', month: narrow ? 'short' : 'long', year: 'numeric' })
        : view === 'month' ? words(day, { month: 'long', year: 'numeric' })
            : `${words(weeks[0][0], { day: 'numeric', month: 'short' })} to ${words(weeks[0][6], { day: 'numeric', month: 'short', year: 'numeric' })}`;
    const turn = (by: number) => onDay(view === 'month' ? shiftMonth(day, by) : shiftDay(day, view === 'week' ? by * 7 : by));

    const chip = (event: CalendarEvent, more = '', focusable = true) => <button key={event.id} type="button" title={labelOf(event)} aria-label={labelOf(event)} data-event={event.id} tabIndex={focusable ? 0 : -1}
        onPointerDown={pointer => drag.start(event, pointer)} onClick={click => { click.stopPropagation(); if (!drag.moved.current) onOpen(event); }}
        onKeyDown={key => {
            const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: hours ? 0 : -7, ArrowDown: hours ? 0 : 7 }[key.key];
            if (by === undefined || !key.altKey || !onMove || !event.movable) return;
            key.preventDefault();
            key.stopPropagation();
            if (by) onMove(event, { day: shiftDay(event.day, by), minutes: event.minutes });
            else if (event.minutes !== null) onMove(event, { day: event.day, minutes: Math.min(1440 - STEP, Math.max(0, event.minutes + (key.key === 'ArrowUp' ? -STEP : STEP))) });
        }}
        className={cn('flex w-full min-w-0 cursor-pointer items-center gap-xs overflow-hidden rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-left text-xs leading-4 transition-colors hover:border-[var(--text-muted)]',
            RING, LOOK[event.look ?? 'filled'], event.state && STATE[event.state], event.movable && onMove && 'touch-pan-y', drag.event?.id === event.id && 'opacity-40', more)}>
        {event.icon && <span aria-hidden="true" className="flex shrink-0 [&>svg]:size-3">{event.icon}</span>}
        {event.minutes !== null && <span data-clock className="shrink-0 tabular-nums opacity-80">{clock(event.minutes)}</span>}
        <span className="truncate">{event.title}</span>
    </button>;
    /** Where the dragged event would go */
    const ghost = drag.event && <span aria-hidden="true" className="block w-full truncate rounded-[var(--radius-sm)] border border-dashed border-[var(--accent-color)] px-1.5 py-0.5 text-xs leading-4 text-[var(--text-primary)]">
        {drag.over?.minutes != null && `${clock(drag.over.minutes)} `}{drag.event.title}</span>;

    return <div ref={frame} className={cn('min-w-0 select-none', className)}>
        <div className="mb-md flex flex-wrap items-center gap-sm">
            <Button size="sm" variant="outline" onClick={() => onDay(today)}>Today</Button>
            <div className="flex">
                <IconButton size="sm" aria-label={`Previous ${view}`} onClick={() => turn(-1)}><ChevronLeft aria-hidden="true" /></IconButton>
                <IconButton size="sm" aria-label={`Next ${view}`} onClick={() => turn(1)}><ChevronRight aria-hidden="true" /></IconButton>
            </div>
            <h2 aria-live="polite" className={cn('min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]', narrow && 'order-first basis-full')}>{title}</h2>
            <Tabs<EventCalendarView> variant="segment" size="sm" overflow={false} className={narrow ? 'ml-auto' : undefined} aria-label="Calendar view" value={view} onChange={onView}
                items={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }, { id: 'day', label: 'Day' }]} />
        </div>
        {hours
            ? <Hours days={weeks[0]} {...{ day, today, now, narrow, byDay, selected, onDay, detail, chip, ghost }} onSelect={choose} over={drag.over} />
            : <Month weeks={weeks} {...{ day, today, narrow, byDay, selected, onDay, detail, chip, ghost }} onSelect={choose} over={drag.over} />}
    </div>;
}

interface Parts {
    day: string; today: string; narrow: boolean; byDay: Map<string, CalendarEvent[]>; over: CalendarPlace | null; ghost: React.ReactNode;
    selected?: CalendarPlace | null; onSelect: (place: CalendarPlace) => void; onDay: (day: string) => void; detail?: React.ReactNode;
    chip: (event: CalendarEvent, more?: string, focusable?: boolean) => React.ReactNode;
}
const DayNumber = ({ day, today }: { day: string; today: string }) => <span className={cn('grid h-6 min-w-6 place-items-center rounded-full px-1 text-xs tabular-nums', day === today ? 'bg-[var(--accent-color)] font-semibold text-[var(--accent-contrast)]' : '')}>{Number(day.slice(8))}</span>;
const countWords = (count: number) => count ? `, ${count} ${count === 1 ? 'entry' : 'entries'}` : '';

function Month({ weeks, day, today, narrow, byDay, over, ghost, selected, onSelect, onDay, detail, chip }: Parts & { weeks: string[][] }) {
    const grid = useRef<HTMLDivElement>(null), follow = useRef(false);
    const month = day.slice(0, 7), inFocus = selected && weeks.some(week => week.includes(selected.day)) ? selected.day : day;
    useEffect(() => {
        if (!follow.current) return;
        follow.current = false;
        grid.current?.querySelector<HTMLElement>(`[data-day-button="${day}"]`)?.focus();
    }, [day]);
    const onKey = (event: React.KeyboardEvent, from: string) => {
        const to = { ArrowLeft: shiftDay(from, -1), ArrowRight: shiftDay(from, 1), ArrowUp: shiftDay(from, -7), ArrowDown: shiftDay(from, 7), PageUp: shiftMonth(from, -1), PageDown: shiftMonth(from, 1) }[event.key];
        if (!to || event.altKey) return;
        event.preventDefault();
        const button = grid.current?.querySelector<HTMLElement>(`[data-day-button="${to}"]`);
        if (button && to.slice(0, 7) === month) button.focus();
        else { follow.current = true; onDay(to); }
    };
    return <div ref={grid} className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
        <div aria-hidden="true" className="grid grid-cols-7 border-b border-[var(--border-color)] text-center text-xs text-[var(--text-secondary)]">
            {weeks[0].map(one => <span key={one} className="py-xs">{words(one, { weekday: narrow ? 'narrow' : 'short' })}</span>)}
        </div>
        {weeks.map((week, at) => <React.Fragment key={week[0]}>
            <div className={cn('grid grid-cols-7', at > 0 && 'border-t border-[var(--border-color)]')}>
                {week.map((one, column) => {
                    const list = byDay.get(one) ?? [], chosen = selected?.day === one, shown = list.length > SHOWN ? SHOWN - 1 : SHOWN;
                    return <div key={one} data-drop-day={one} onClick={() => onSelect({ day: one, minutes: null })}
                        className={cn('min-w-0 cursor-pointer space-y-0.5 p-1 transition-colors hover:bg-[var(--state-hover)]', narrow ? 'min-h-14' : 'min-h-28', column > 0 && 'border-l border-[var(--border-color)]',
                            chosen && 'bg-[var(--state-hover)] shadow-[inset_0_0_0_var(--border-w-1)_var(--accent-color)]', over?.day === one && 'bg-[var(--state-hover)]')}>
                        <button type="button" data-day-button={one} tabIndex={one === inFocus ? 0 : -1} aria-current={one === today ? 'date' : undefined} aria-expanded={chosen}
                            aria-label={`${words(one, { weekday: 'long', day: 'numeric', month: 'long' })}${countWords(list.length)}`} onKeyDown={event => onKey(event, one)}
                            className={cn('block cursor-pointer rounded-full', RING, narrow && 'mx-auto', one.slice(0, 7) === month ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] opacity-70')}><DayNumber day={one} today={today} /></button>
                        {narrow ? list.length > 0 && <span aria-hidden="true" className="flex items-center justify-center gap-0.5">
                            {list.slice(0, list.length > SHOWN ? 2 : SHOWN).map(event => <i key={event.id} className={cn('size-1.5 rounded-full', event.state === 'failed' || event.state === 'late' ? 'bg-[var(--status-error)]'
                                : event.look === 'dashed' ? 'border border-[var(--text-muted)]' : event.state === 'done' ? 'bg-[var(--text-muted)]' : 'bg-[var(--accent-color)]')} />)}
                            {list.length > SHOWN && <span className="text-2xs leading-none text-[var(--text-secondary)]">+{list.length - 2}</span>}
                        </span> : <>
                            {list.slice(0, shown).map(event => chip(event, '', false))}
                            {list.length > shown && <span className="block px-1.5 text-xs leading-5 text-[var(--text-secondary)]">+ {list.length - shown} more</span>}
                            {over?.day === one && ghost}
                        </>}
                    </div>;
                })}
            </div>
            {detail && selected && week.includes(selected.day) && <div className="border-t border-[var(--accent-color)] bg-[var(--bg-primary)]">{detail}</div>}
        </React.Fragment>)}
    </div>;
}

function Hours({ days, day, today, now, narrow, byDay, over, ghost, selected, onSelect, onDay, detail, chip }: Parts & { days: string[]; now: number }) {
    const scroll = useRef<HTMLDivElement>(null), one = days.length === 1;
    const shown = narrow && !one ? [days.includes(day) ? day : days[0]] : days;
    const whole = shown.map(each => (byDay.get(each) ?? []).filter(event => event.minutes === null));
    const at = new Date(now), minute = at.getHours() * 60 + at.getMinutes();
    // Opens at the working hours, or a little before now, with the name of the first hour in sight
    const first = useRef(days.includes(today) ? Math.max(0, Math.min(12, Math.floor((minute - 60) / 60)) * 60 - 12) : 7 * 60 - 12);
    useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight * first.current / 1440; }, []);
    const minutesAt = (event: { clientY: number; currentTarget: Element }) => {
        const box = event.currentTarget.getBoundingClientRect();
        return Math.min(23.5 * 60, Math.max(0, Math.floor((event.clientY - box.top) / box.height * 48) * 30));
    };
    const columns = { gridTemplateColumns: `3.5rem repeat(${shown.length}, minmax(0, 1fr))` };
    return <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
        {!one && <div className="grid border-b border-[var(--border-color)]" style={narrow ? { gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' } : columns}>
            {!narrow && <span />}
            {days.map(each => <button key={each} type="button" data-day-button={each} aria-current={each === today ? 'date' : undefined} aria-pressed={narrow ? each === shown[0] : selected?.day === each}
                aria-label={`${words(each, { weekday: 'long', day: 'numeric', month: 'long' })}${countWords((byDay.get(each) ?? []).length)}`}
                onClick={() => narrow ? onDay(each) : onSelect({ day: each, minutes: null })}
                className={cn('flex cursor-pointer flex-col items-center gap-0.5 py-xs text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--state-hover)]', RING, (narrow ? each === shown[0] : selected?.day === each) && 'bg-[var(--state-hover)] text-[var(--text-primary)]')}>
                {words(each, { weekday: narrow ? 'narrow' : 'short' })}<DayNumber day={each} today={today} />
            </button>)}
        </div>}
        <div className="grid border-b border-[var(--border-color)]" style={columns}>
            <span className="py-1.5 pr-sm text-right text-xs text-[var(--text-muted)]">All day</span>
            {shown.map((each, index) => <div key={each} data-drop-day={each} data-drop-whole onClick={() => onSelect({ day: each, minutes: null })}
                className={cn('min-h-8 min-w-0 cursor-pointer space-y-0.5 border-l border-[var(--border-color)] p-1 transition-colors hover:bg-[var(--state-hover)]', over?.day === each && over.minutes === null && 'bg-[var(--state-hover)]')}>
                {whole[index].slice(0, one || narrow ? undefined : SHOWN).map(event => chip(event))}
                {!one && !narrow && whole[index].length > SHOWN && <span className="block px-1.5 text-xs text-[var(--text-secondary)]">+ {whole[index].length - SHOWN} more</span>}
                {over?.day === each && over.minutes === null && ghost}
            </div>)}
        </div>
        {detail && selected && shown.includes(selected.day) && <div className="border-b border-[var(--accent-color)]">{detail}</div>}
        <div ref={scroll} className="max-h-[36rem] overflow-y-auto overscroll-contain">
            <div className="grid h-[72rem]" style={columns}>
                <div aria-hidden="true" className="relative">{Array.from({ length: 23 }, (_, hour) => <span key={hour} className="absolute right-0 -translate-y-1/2 pr-sm text-xs tabular-nums text-[var(--text-muted)]" style={{ top: `${(hour + 1) / 24 * 100}%` }}>{clock((hour + 1) * 60)}</span>)}</div>
                {shown.map(each => {
                    const { placed, more } = placeInDay(byDay.get(each) ?? [], one || narrow ? 5 : 2);
                    return <div key={each} data-drop-day={each} data-drop-hours onClick={event => onSelect({ day: each, minutes: minutesAt(event) })} role="presentation"
                        className="relative min-w-0 cursor-pointer border-l border-[var(--border-color)] bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(3rem-1px),var(--border-color)_calc(3rem-1px),var(--border-color)_3rem)]">
                        {selected?.day === each && selected.minutes !== null && <span aria-hidden="true" className="absolute inset-x-0.5 h-6 rounded-[var(--radius-sm)] border border-[var(--accent-color)]" style={{ top: `${selected.minutes / 14.4}%` }} />}
                        {/* Beside another event there is no room for the time and the title: the hours at the side say the time */}
                        {placed.map(({ event, lane, lanes }) => <div key={event.id} className="absolute px-px" style={{ top: `${event.minutes! / 14.4}%`, left: `${lane / lanes * 100}%`, width: `${100 / lanes}%` }}>{chip(event, lanes > 1 && !one ? 'h-6 [&>[data-clock]]:hidden' : 'h-6')}</div>)}
                        {more.map(({ minutes, count }) => <span key={minutes} className="absolute right-0 w-1/3 truncate px-1 text-xs leading-6 text-[var(--text-secondary)]" style={{ top: `${minutes / 14.4}%` }}>+ {count}</span>)}
                        {over?.day === each && over.minutes !== null && <div className="absolute inset-x-0.5" style={{ top: `${over.minutes / 14.4}%` }}>{ghost}</div>}
                        {each === today && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t-2 border-[var(--accent-color)]" style={{ top: `${minute / 14.4}%` }} />}
                    </div>;
                })}
            </div>
        </div>
    </div>;
}

/** Drags with pointer events: the drag and drop of the browser does not arrive in a desktop window that takes dropped files itself */
function useDrag(onMove: EventCalendarProps['onMove']) {
    const [state, setState] = useState<{ event: CalendarEvent; over: CalendarPlace | null } | null>(null);
    const moved = useRef(false), stop = useRef<() => void>(undefined);
    useEffect(() => () => stop.current?.(), []);
    const start = (event: CalendarEvent, down: React.PointerEvent) => {
        moved.current = false;
        if (!onMove || !event.movable || down.button !== 0 || down.pointerType === 'touch') return;
        let over: CalendarPlace | null = null;
        const placeAt = (pointer: PointerEvent): CalendarPlace | null => {
            const box = document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest<HTMLElement>('[data-drop-day]');
            if (!box) return null;
            const day = box.dataset.dropDay!;
            if (!('dropHours' in box.dataset)) return { day, minutes: 'dropWhole' in box.dataset ? null : event.minutes };
            const { top, height } = box.getBoundingClientRect();
            return { day, minutes: Math.min(1440 - STEP, Math.max(0, Math.round((pointer.clientY - top) / height * 1440 / STEP) * STEP)) };
        };
        const move = (pointer: PointerEvent) => {
            if (!moved.current && Math.hypot(pointer.clientX - down.clientX, pointer.clientY - down.clientY) < 5) return;
            moved.current = true;
            over = placeAt(pointer);
            setState({ event, over });
        };
        const end = (drop: boolean) => {
            stop.current?.();
            setState(null);
            // After the click that the browser sends for this release
            setTimeout(() => { moved.current = false; });
            if (drop && moved.current && over && (over.day !== event.day || over.minutes !== event.minutes)) onMove(event, over);
        };
        const up = () => end(true), cancel = () => end(false);
        const key = (pressed: KeyboardEvent) => { if (pressed.key === 'Escape') { pressed.stopPropagation(); cancel(); } };
        stop.current?.();
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('keydown', key, true);
        stop.current = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('keydown', key, true); stop.current = undefined; };
    };
    return { start, moved, event: state?.event ?? null, over: state?.over ?? null };
}
