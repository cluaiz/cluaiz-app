import type { RepeatParts } from '../../api/engine/todos/todos.api';
import { dateOf, joined } from './days';

/** What the form offers for a repeat. It is kept as the text of RFC 5545; on which days it falls is worked out by the Engine only. */
export type RepeatUnit = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export interface Repeat { unit: RepeatUnit; every: number; days: string[]; until?: string }

export const WEEK = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
export const UNIT_WORDS: Record<RepeatUnit, [one: string, many: string]> = { DAILY: ['day', 'days'], WEEKLY: ['week', 'weeks'], MONTHLY: ['month', 'months'], YEARLY: ['year', 'years'] };
/** The weekday of a day, as the rule names it */
export const weekdayOf = (day: string): string => WEEK[(dateOf(day).getDay() + 6) % 7];
const shortDay = (code: string) => new Date(2024, 0, WEEK.indexOf(code as typeof WEEK[number]) + 1).toLocaleDateString([], { weekday: 'short' });

export function writeRepeat({ unit, every, days, until }: Repeat): string {
    return [`FREQ=${unit}`, every > 1 && `INTERVAL=${every}`, unit === 'WEEKLY' && days.length > 0 && `BYDAY=${WEEK.filter(one => days.includes(one)).join(',')}`,
        until && `UNTIL=${until.replace(/-/g, '')}T235959`].filter(Boolean).join(';');
}

/** Null: a rule this form cannot show without losing a part of it */
export function readRepeat(rule: string | null | undefined): Repeat | null {
    if (!rule) return null;
    const parts = new Map(rule.replace(/^RRULE:/i, '').split(';').filter(Boolean).map(part => part.split('=') as [string, string]));
    const unit = parts.get('FREQ') as RepeatUnit, every = Number(parts.get('INTERVAL') ?? 1), days = parts.get('BYDAY')?.split(',') ?? [], until = parts.get('UNTIL');
    for (const key of ['FREQ', 'INTERVAL', 'BYDAY', 'UNTIL', 'WKST']) parts.delete(key);
    if (!(unit in UNIT_WORDS) || parts.size || !Number.isInteger(every) || every < 1 || (days.length && unit !== 'WEEKLY') || !days.every(one => WEEK.includes(one as typeof WEEK[number]))
        || (until && !/^\d{8}/.test(until))) return null;
    return { unit, every, days, ...(until && { until: `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` }) };
}

const nth = (n: number) => n === -1 ? 'last' : n < 0 ? `${ordinal(-n)} last` : ordinal(n);
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const monthName = (month: number, style: 'long' | 'short') => new Date(2024, month - 1, 1).toLocaleDateString([], { month: style });
const lastDay = (day: string) => ` until ${dateOf(day).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;

/** The rule in the pieces of the Engine, which also knows "on the 2nd Tue" and "on the last day" */
function partsWords({ every, interval, weekdays, nth: some, month_days: dates, months, positions, count, until }: RepeatParts): string {
    const workdays = every === 'week' && interval === 1 && weekdays.join() === 'MO,TU,WE,TH,FR', birthday = every === 'year' && months.length === 1 && dates.length === 1 && dates[0] > 0;
    const on = [
        ...(weekdays.length && !workdays ? [`${positions.length ? `the ${joined(positions.map(nth))} of ` : ''}${joined(weekdays.map(shortDay))}`] : []),
        ...some.map(one => `the ${nth(one.n)} ${shortDay(one.weekday)}`),
        ...(birthday ? [dateOf(`2024-${String(months[0]).padStart(2, '0')}-${String(dates[0]).padStart(2, '0')}`).toLocaleDateString([], { day: 'numeric', month: 'long' })]
            : dates.map(date => date === -1 ? 'the last day' : date < 0 ? `the ${nth(date)} day` : `day ${date}`)),
    ];
    return [workdays ? 'Every weekday' : interval === 1 ? `Every ${every}` : `Every ${interval} ${every}s`, on.length > 0 && ` on ${joined(on)}`, months.length > 0 && !birthday && ` in ${joined(months.map(month => monthName(month, 'short')))}`,
        until && lastDay(until), count && `, ${count} times`].filter(Boolean).join('');
}

/** "Every weekday", "Every 2 weeks on Mon and Thu", "Every year until 3 Mar 2027" */
export function repeatWords(rule: string | null | undefined, parts?: RepeatParts | null): string {
    if (!rule) return '';
    if (parts) return partsWords(parts);
    const repeat = readRepeat(rule);
    if (!repeat) return rule.replace(/^RRULE:/i, '');
    const { unit, every, days, until } = repeat, weekdays = every === 1 && days.join() === 'MO,TU,WE,TH,FR';
    const span = weekdays ? 'Every weekday' : every === 1 ? `Every ${UNIT_WORDS[unit][0]}` : `Every ${every} ${UNIT_WORDS[unit][1]}`;
    const on = !weekdays && days.length ? ` on ${joined(days.map(shortDay))}` : '';
    return `${span}${on}${until ? lastDay(until) : ''}`;
}
