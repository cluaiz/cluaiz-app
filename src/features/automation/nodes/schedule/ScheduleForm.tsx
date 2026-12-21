import { useState } from 'react';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import type { NodeContext } from '../types';
import { DurationField, Row } from '../fields';
import { describe, fromCron, toCron, WEEKDAYS, type Interval, type ScheduleForm as Form } from './cron';

const INTERVALS: { value: Interval; label: string }[] = [
    { value: 'minutes', label: 'Every few minutes' }, { value: 'hours', label: 'Every few hours' }, { value: 'days', label: 'Every day' },
    { value: 'weeks', label: 'Every week' }, { value: 'months', label: 'Every month' }, { value: 'custom', label: 'Custom (cron)' },
];
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const pick = (values: number[], label: (value: number) => string) => values.map(value => ({ value: String(value), label: label(value) }));
const two = (value: number) => String(value).padStart(2, '0');

/**
 * Schedule, as n8n's Schedule Trigger: how often, then the minute, hour, weekdays or day. It writes the Engine's cron
 * line (`./cron.ts`); a line the form cannot show is edited as text ("Custom"). Time zone, missed runs and a random
 * delay are the fields under it.
 */
export function ScheduleForm({ ctx }: { ctx: NodeContext }) {
    const form = fromCron(ctx.value.schedule);
    // "Custom" stays chosen while a cron line is typed, also when the line is one the form could show
    const [custom, setCustom] = useState(form.interval === 'custom');
    const interval: Interval = custom ? 'custom' : form.interval;
    const put = (part: Partial<Form>) => { const next = { ...form, ...part }; ctx.set(['schedule'], toCron(next)); };
    const time = <div className="flex items-center gap-1.5">
        <Dropdown size="sm" aria-label="Hour" value={String(form.hour)} options={pick(range(0, 23), two)} onChange={next => put({ hour: Number(next) })} />
        <span className="text-[var(--text-muted)]">:</span>
        <Dropdown size="sm" aria-label="Minute" value={String(form.minute)} options={pick(range(0, 59), two)} onChange={next => put({ minute: Number(next) })} />
    </div>;
    return <div className="space-y-5">
        <Row label="Runs">
            <Dropdown size="sm" aria-label="How often" value={interval} options={INTERVALS}
                onChange={next => { setCustom(next === 'custom'); if (next !== 'custom') put({ interval: next as Interval }); }} />
        </Row>
        {interval === 'minutes' && <Row label="Minutes between runs">
            <Dropdown size="sm" aria-label="Minutes between runs" value={String(form.every)} options={pick([1, 2, 5, 10, 15, 20, 30], String)} onChange={next => put({ every: Number(next) })} />
        </Row>}
        {interval === 'hours' && <div className="flex flex-wrap gap-lg">
            <Row label="Hours between runs"><Dropdown size="sm" aria-label="Hours between runs" value={String(form.every)} options={pick([1, 2, 3, 4, 6, 8, 12], String)} onChange={next => put({ every: Number(next) })} /></Row>
            <Row label="At minute"><Dropdown size="sm" aria-label="At minute" value={String(form.minute)} options={pick(range(0, 59), two)} onChange={next => put({ minute: Number(next) })} /></Row>
        </div>}
        {interval === 'weeks' && <Row label="On">
            <Dropdown size="sm" aria-label="Weekdays" values={form.weekdays.map(String)} options={pick(range(0, 6), day => WEEKDAYS[day])}
                onValuesChange={next => put({ weekdays: next.length ? next.map(Number) : [1] })} />
        </Row>}
        {interval === 'months' && <Row label="On day"><Dropdown size="sm" aria-label="Day of month" value={String(form.day)} options={pick(range(1, 31), String)} onChange={next => put({ day: Number(next) })} /></Row>}
        {(interval === 'days' || interval === 'weeks' || interval === 'months') && <Row label="At">{time}</Row>}
        {interval === 'custom' && <Row label="Cron line" hint="Five fields: minute, hour, day of month, month, day of week. Example: 0 9 * * mon-fri.">
            <Input sizeVariant="sm" aria-label="Cron line" className="font-mono" value={typeof ctx.value.schedule === 'string' ? ctx.value.schedule : ''} onChange={event => ctx.set(['schedule'], event.target.value)} />
        </Row>}
        <p className="text-xs text-[var(--text-secondary)]">{describe(form)}{typeof ctx.value.timezone === 'string' ? `, ${ctx.value.timezone} time` : ', in the Engine machine\'s time zone'}.</p>
    </div>;
}

/** Every: a run each time the interval passes */
export function EveryForm({ ctx }: { ctx: NodeContext }) {
    return <Row label="Run every" hint="From when the automation is turned on, or from the first time set below.">
        <DurationField label="Run every" value={ctx.value.every} placeholder="1h" onChange={next => ctx.set(['every'], next ?? '1h')} />
    </Row>;
}
