/** A span of time as the user chose it. Days and months are those of the place where the user is. */
export type Period =
    | { kind: 'any' }
    /** The last days, today included. 1 is today. */
    | { kind: 'days'; days: number }
    /** `YYYY-MM` */
    | { kind: 'month'; month: string }
    /** Both days belong to it, `YYYY-MM-DD` */
    | { kind: 'dates'; from: string; to: string };

export const ANY_TIME: Period = { kind: 'any' };

const two = (value: number) => String(value).padStart(2, '0');
export const monthOf = (at: Date): string => `${at.getFullYear()}-${two(at.getMonth() + 1)}`;
export const dayOf = (at: Date): string => `${monthOf(at)}-${two(at.getDate())}`;
/** The first moment of a day or a month */
export function startOf(day: string): Date {
    const [year, month, date = 1] = day.split('-').map(Number);
    return new Date(year, month - 1, date);
}

/** Milliseconds, both ends belong to it. `to` is not there when the time goes on, so what comes in later is part of it. null: any time. */
export function periodRange(period: Period, now: number): { from: number; to?: number } | null {
    if (period.kind === 'any') return null;
    if (period.kind === 'days') {
        const from = new Date(now);
        from.setHours(0, 0, 0, 0);
        from.setDate(from.getDate() - period.days + 1);
        return { from: from.getTime() };
    }
    const first = startOf(period.kind === 'month' ? period.month : period.from), end = startOf(period.kind === 'month' ? period.month : period.to);
    if (period.kind === 'month') end.setMonth(end.getMonth() + 1); else end.setDate(end.getDate() + 1);
    return { from: first.getTime(), to: end.getTime() - 1 };
}

/** The month `by` months away; null when it has not begun */
export function monthBeside(month: string, by: number, now: number): string | null {
    const at = startOf(month);
    at.setMonth(at.getMonth() + by);
    return at.getTime() > now ? null : monthOf(at);
}

const dayWords = (day: string) => startOf(day).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
export const monthWords = (month: string, form: 'long' | 'short' = 'long') => startOf(month).toLocaleDateString([], { month: form, year: 'numeric' });

export function periodText(period: Period): string {
    switch (period.kind) {
        case 'any': return 'Any time';
        case 'days': return period.days === 1 ? 'Today' : `Last ${period.days} days`;
        case 'month': return monthWords(period.month);
        case 'dates': return period.from === period.to ? dayWords(period.from) : `${dayWords(period.from)} to ${dayWords(period.to)}`;
    }
}
