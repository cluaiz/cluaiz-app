import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { NodeContext } from '../types';
import { DurationField, Row, Section } from '../fields';
import { ConditionBuilder } from '../if/ConditionBuilder';
import { EventPicker } from '../pickers';

type Mode = 'for' | 'until' | 'event' | 'webhook';
const MODES: { id: Mode; label: string }[] = [{ id: 'for', label: 'For a time' }, { id: 'until', label: 'Until a time' }, { id: 'event', label: 'For an event' }, { id: 'webhook', label: 'For a call' }];
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
/** A time typed in the browser's picker, as the Engine reads it (RFC 3339 in UTC), and back */
const toTime = (local: string) => local ? new Date(local).toISOString() : '';
const fromTime = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

/**
 * Wait, as n8n's Wait node: for a time, until a time, for an event another automation sends, or for a call to the
 * run's own address (`${{ run.webhook_url }}`). The run waits without holding a slot; "On timeout" (below) says what
 * happens when the step's timeout comes first.
 */
export function WaitForm({ ctx }: { ctx: NodeContext }) {
    const wait = isObject(ctx.value.wait) ? ctx.value.wait : {};
    const mode: Mode = wait.webhook ? 'webhook' : wait.event !== undefined ? 'event' : wait.until !== undefined ? 'until' : 'for';
    const setMode = (next: Mode) => ctx.set(['wait'], next === 'for' ? { for: '1m' } : next === 'until' ? { until: new Date(Date.now() + 3600_000).toISOString() } : next === 'event' ? { event: '' } : { webhook: true });
    const until = typeof wait.until === 'string' ? wait.until : '';
    return <div className="space-y-5">
        <Tabs variant="segment" size="sm" aria-label="What the step waits for" items={MODES} value={mode} onChange={setMode} overflow={false} />
        {mode === 'for' && <Row label="Wait for"><DurationField label="Wait for" value={wait.for} onChange={next => ctx.set(['wait', 'for'], next ?? '1m')} /></Row>}
        {mode === 'until' && <Row label="Wait until" hint="Or type a reference, such as ${{ steps.x.output.due }}.">
            {until.includes('${{')
                ? <Input sizeVariant="sm" aria-label="Wait until" value={until} onChange={event => ctx.set(['wait', 'until'], event.target.value)} />
                : <Input sizeVariant="sm" type="datetime-local" aria-label="Wait until" value={fromTime(until)} onChange={event => ctx.set(['wait', 'until'], toTime(event.target.value))} />}
        </Row>}
        {mode === 'event' && <>
            <Row label="Event" hint="Sent by another automation's Send an event step.">
                <EventPicker value={wait.event} flows={ctx.flows} current={ctx.current} own={ctx.flow} sends={false} onChange={next => ctx.set(['wait', 'event'], next)} />
            </Row>
            <Section title="Only an event where" hint="Leave empty to take the first event of that name.">
                <ConditionBuilder value={wait.filter} onChange={next => ctx.set(['wait', 'filter'], next === true ? undefined : next)} empty="Any event of that name." />
            </Section>
        </>}
        {mode === 'webhook' && <p className="text-xs text-[var(--text-secondary)]">The run waits until a request comes to its own address, <span className="font-mono">{'${{ run.webhook_url }}'}</span>. Send that address to the service that should wake it (in an earlier step); the request's body is this step's output.</p>}
    </div>;
}
