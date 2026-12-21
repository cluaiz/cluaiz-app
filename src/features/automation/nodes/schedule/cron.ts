/**
 * The Schedule trigger's simple form, as n8n's Schedule Trigger asks it (`ScheduleTrigger.node.ts`: an interval, then the
 * minute, hour, weekdays or day of month), written as the Engine's five-field cron line (docs/automation/triggers.md:
 * minute, hour, day of month, month, day of week). A line the form cannot show stays as typed ("Custom").
 */

export type Interval = 'minutes' | 'hours' | 'days' | 'weeks' | 'months' | 'custom';

export interface ScheduleForm {
    interval: Interval;
    /** Minutes between runs (minutes), or hours between runs (hours) */
    every: number;
    minute: number;
    hour: number;
    /** 0 = Sunday … 6 = Saturday (weeks) */
    weekdays: number[];
    /** 1-31 (months) */
    day: number;
    /** The line itself (custom) */
    cron: string;
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const base = (cron: string): ScheduleForm => ({ interval: 'custom', every: 1, minute: 0, hour: 9, weekdays: [1], day: 1, cron });
const int = (text: string, low: number, high: number) => /^\d+$/.test(text) && Number(text) >= low && Number(text) <= high ? Number(text) : null;

/** The cron line of the form */
export function toCron(form: ScheduleForm): string {
    const { minute, hour } = form;
    switch (form.interval) {
        case 'minutes': return form.every <= 1 ? '* * * * *' : `*/${form.every} * * * *`;
        case 'hours': return form.every <= 1 ? `${minute} * * * *` : `${minute} */${form.every} * * *`;
        case 'days': return `${minute} ${hour} * * *`;
        case 'weeks': return `${minute} ${hour} * * ${[...new Set(form.weekdays)].sort((a, b) => a - b).join(',') || '1'}`;
        case 'months': return `${minute} ${hour} ${form.day} * *`;
        default: return form.cron.trim();
    }
}

/** The form a cron line fills; one it cannot show is "custom" */
export function fromCron(line: unknown): ScheduleForm {
    const cron = typeof line === 'string' ? line.trim() : '';
    const parts = cron.split(/\s+/);
    const form = base(cron);
    if (parts.length !== 5) return form;
    const [mi, ho, dom, mon, dow] = parts;
    if (mon !== '*') return form;
    if (ho === '*' && dom === '*' && dow === '*') {
        if (mi === '*') return { ...form, interval: 'minutes', every: 1 };
        const step = /^\*\/(\d+)$/.exec(mi), every = step ? int(step[1], 1, 59) : null;
        if (every) return { ...form, interval: 'minutes', every };
        const minute = int(mi, 0, 59);
        return minute === null ? form : { ...form, interval: 'hours', every: 1, minute };
    }
    const minute = int(mi, 0, 59);
    if (minute === null || dom === '*' && dow === '*' && /^\*\/\d+$/.test(ho)) {
        const every = int(ho.slice(2), 1, 23);
        return minute !== null && every ? { ...form, interval: 'hours', every, minute } : form;
    }
    const hour = int(ho, 0, 23);
    if (hour === null) return form;
    if (dom === '*' && dow === '*') return { ...form, interval: 'days', minute, hour };
    if (dom === '*') {
        const days = dow.split(',').map(item => NAMES.includes(item.toLowerCase()) ? NAMES.indexOf(item.toLowerCase()) : int(item, 0, 7));
        if (days.some(day => day === null)) return form;
        return { ...form, interval: 'weeks', minute, hour, weekdays: [...new Set(days.map(day => day! % 7))].sort((a, b) => a - b) };
    }
    const day = dow === '*' ? int(dom, 1, 31) : null;
    return day === null ? form : { ...form, interval: 'months', minute, hour, day };
}

const two = (value: number) => String(value).padStart(2, '0');

/** The line in words, for the card and the form */
export function describe(form: ScheduleForm): string {
    const at = `${two(form.hour)}:${two(form.minute)}`;
    switch (form.interval) {
        case 'minutes': return form.every <= 1 ? 'Every minute' : `Every ${form.every} minutes`;
        case 'hours': return `${form.every <= 1 ? 'Every hour' : `Every ${form.every} hours`} at minute ${form.minute}`;
        case 'days': return `Every day at ${at}`;
        case 'weeks': return `Every ${form.weekdays.map(day => WEEKDAYS[day]).join(', ')} at ${at}`;
        case 'months': return `Day ${form.day} of every month at ${at}`;
        default: return form.cron ? `Cron: ${form.cron}` : 'No time set';
    }
}
