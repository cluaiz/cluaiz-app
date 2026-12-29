/** One thing on a day of the EventCalendar. */
export interface CalendarEvent {
    id: string;
    /** "2026-12-29" */
    day: string;
    /** Minutes after midnight; null: the whole day */
    minutes: number | null;
    title: string;
    icon?: React.ReactNode;
    /** `filled` (default) for what a person planned, `dashed` for what runs by itself */
    look?: 'filled' | 'dashed';
    state?: 'done' | 'failed' | 'late';
    /** It can be dragged to another day or hour */
    movable?: boolean;
    /** Read by screen readers and shown when the pointer rests on it. Default: time and title. */
    label?: string;
}
export type EventCalendarView = 'month' | 'week' | 'day';

const two = (value: number) => String(value).padStart(2, '0');
export const dayKey = (date: Date): string => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const keyDate = (day: string): Date => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
export function shiftDay(day: string, by: number): string {
    const date = keyDate(day);
    date.setDate(date.getDate() + by);
    return dayKey(date);
}
/** The same day of another month, or its last one: 31 January goes to 28 February */
export function shiftMonth(day: string, by: number): string {
    const date = keyDate(day), last = new Date(date.getFullYear(), date.getMonth() + by + 1, 0);
    return dayKey(new Date(last.getFullYear(), last.getMonth(), Math.min(date.getDate(), last.getDate())));
}
/** The first day of the week `day` is in; `weekStart` 0 is Sunday */
export const weekOf = (day: string, weekStart: number): string => shiftDay(day, -((keyDate(day).getDay() - weekStart + 7) % 7));
const sevenFrom = (first: string) => Array.from({ length: 7 }, (_, at) => shiftDay(first, at));

/** The days on screen, as weeks. A month has only the weeks it needs. */
export function calendarWeeks(view: EventCalendarView, day: string, weekStart: number): string[][] {
    if (view === 'day') return [[day]];
    if (view === 'week') return [sevenFrom(weekOf(day, weekStart))];
    const weeks: string[][] = [], month = day.slice(0, 7);
    for (let first = weekOf(`${month}-01`, weekStart); first.slice(0, 7) <= month; first = shiftDay(first, 7)) weeks.push(sevenFrom(first));
    return weeks;
}

/** The first and the last day a calendar shows, for asking what is on them */
export function calendarSpan(view: EventCalendarView, day: string, weekStart: number): { from: string; to: string } {
    const days = calendarWeeks(view, day, weekStart).flat();
    return { from: days[0], to: days[days.length - 1] };
}

/** The whole day first, then by time */
export function eventsByDay(events: readonly CalendarEvent[]): Map<string, CalendarEvent[]> {
    const days = new Map<string, CalendarEvent[]>();
    for (const event of events) {
        const list = days.get(event.day);
        if (list) list.push(event); else days.set(event.day, [event]);
    }
    for (const list of days.values()) list.sort((a, b) => (a.minutes ?? -1) - (b.minutes ?? -1) || a.title.localeCompare(b.title));
    return days;
}

/** How long an event is drawn, in minutes: it has a moment and no length */
export const EVENT_MINUTES = 30;
export interface PlacedEvent { event: CalendarEvent; lane: number; lanes: number }

/** Events that would cover each other stand side by side, at most `most`; `more` says how many are left out and from when. */
export function placeInDay(events: readonly CalendarEvent[], most: number): { placed: PlacedEvent[]; more: { minutes: number; count: number }[] } {
    const placed: PlacedEvent[] = [], more: { minutes: number; count: number }[] = [];
    let group: CalendarEvent[] = [], end = -1;
    const close = () => {
        const free: number[] = [], lanes = new Map<CalendarEvent, number>(), left: CalendarEvent[] = [];
        for (const event of group) {
            const lane = free.findIndex(until => until <= event.minutes!), at = lane < 0 ? free.length : lane;
            if (at >= most) { left.push(event); continue; }
            free[at] = event.minutes! + EVENT_MINUTES;
            lanes.set(event, at);
        }
        for (const [event, lane] of lanes) placed.push({ event, lane, lanes: free.length + (left.length ? 1 : 0) });
        if (left.length) more.push({ minutes: left[0].minutes!, count: left.length });
    };
    for (const event of events) {
        if (event.minutes === null) continue;
        if (event.minutes >= end && group.length) { close(); group = []; }
        group.push(event);
        end = Math.max(group.length === 1 ? 0 : end, event.minutes + EVENT_MINUTES);
    }
    if (group.length) close();
    return { placed, more };
}
