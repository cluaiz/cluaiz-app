import type { DueReminder } from '../../api/engine/todos/todos.api';
import { clockOf, dayOf, dayWords, joined, timeWords } from './days';
import { spanWords } from './remind';

const NAMED = 3;
/** "Today, 11:00", also "In 10 minutes, today, 11:00" before the time. A whole day begins at midnight and has no time to say. */
export function reminderWords({ at, remind, snoozed }: DueReminder, now: number): string {
    if (!at) return 'You asked to be reminded again.';
    const clock = clockOf(at), when = [dayWords(dayOf(at), dayOf(now)), clock !== '00:00' && timeWords(clock)].filter(Boolean).join(', ');
    return !snoozed && remind > 0 && new Date(at).getTime() > now ? `In ${spanWords(remind)}: ${when}` : when;
}

/** "Pay rent, Call Ravi and 3 more" */
export const namesOf = (titles: string[]): string => titles.length <= NAMED + 1 ? joined(titles) : `${titles.slice(0, NAMED).join(', ')} and ${titles.length - NAMED} more`;

/** One message for everything that came due while the App was closed or the computer was off */
export function missedWords(missed: DueReminder[], now: number): { title: string; text: string } {
    return missed.length === 1 ? { title: `Missed: ${missed[0].title}`, text: reminderWords(missed[0], now) }
        : { title: `${missed.length} tasks came due while the App was closed`, text: namesOf(missed.map(one => one.title)) };
}
