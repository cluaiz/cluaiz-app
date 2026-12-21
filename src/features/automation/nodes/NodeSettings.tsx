import type { ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { SchemaForm, type Schema } from '@cluaiz/ui/form';
import { Dropdown } from '@cluaiz/ui/select';
import type { JsonSchema } from '../../../api/engine/automation';
import { kindSchema, resolveRef } from '../studio/useFlowCatalog';
import { DurationField, Row, Section, TextField } from './fields';
import { ConditionBuilder } from './if/ConditionBuilder';
import { commonFields } from './NodeParameters';
import type { NodeContext } from './types';

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
/** Drawn elsewhere: the id and name in the window's title, the input on the Parameters tab, `needs` by the lines */
const ELSEWHERE = ['id', 'name', 'with', 'needs'];
const BACKOFF = [{ value: 'exponential', label: 'Longer each time (exponential)' }, { value: 'fixed', label: 'The same each time' }];

/** Retry on fail, as n8n's node setting: off, or how many more tries, how long to wait and how the wait grows */
function RetryField({ value, onChange }: { value: unknown; onChange: (next: unknown) => void }) {
    const retry = object(value) ? value : null;
    const set = (field: string, next: unknown) => onChange(Object.fromEntries(Object.entries({ ...retry, [field]: next }).filter(([, item]) => item !== undefined)));
    return <div className="space-y-sm">
        <div className="flex items-center gap-sm">
            <ToggleSwitch size="sm" aria-label="Retry on fail" active={Boolean(retry)} onToggle={() => onChange(retry ? undefined : { max: 2 })} />
            <span className="text-xs text-[var(--text-secondary)]">{retry ? 'A failed try is tried again' : 'A failed try is not tried again'}</span>
        </div>
        {retry && <div className="flex flex-wrap gap-lg pl-sm">
            <Row label="More tries" hint="1 to 20"><TextField sizeVariant="sm" type="number" min={1} max={20} wrapperClassName="w-24" aria-label="More tries" value={typeof retry.max === 'number' ? String(retry.max) : ''}
                onText={text => { const tries = Number(text); if (text.trim() !== '' && Number.isInteger(tries) && tries >= 1 && tries <= 20) set('max', tries); }} /></Row>
            <Row label="First wait" hint="Default 5s"><DurationField label="First wait" value={retry.delay} placeholder="5s" onChange={next => set('delay', next)} /></Row>
            <Row label="Wait grows"><Dropdown size="sm" aria-label="Wait grows" value={retry.backoff === 'fixed' ? 'fixed' : 'exponential'} options={BACKOFF} onChange={next => set('backoff', next === 'exponential' ? undefined : next)} /></Row>
        </div>}
    </div>;
}

/** On error, as n8n's node setting: stop the run, go on, or run error steps (a third line out of the card) */
function OnErrorField({ value, onChange }: { value: unknown; onChange: (next: unknown) => void }) {
    const mode = Array.isArray(value) ? 'steps' : value === 'continue' ? 'continue' : 'stop';
    return <Dropdown size="sm" aria-label="On error" value={mode}
        options={[{ value: 'stop', label: 'Stop the run' }, { value: 'continue', label: 'Go on (the error is in the step\'s record)' }, { value: 'steps', label: 'Run error steps (an "on error" line)' }]}
        onChange={next => {
            if (next === 'steps') { if (!Array.isArray(value)) onChange([]); return; }
            if (Array.isArray(value) && value.length && !window.confirm(`Remove the ${value.length} error step${value.length === 1 ? '' : 's'}?`)) return;
            onChange(next === 'stop' ? undefined : next);
        }} />;
}

/**
 * The Settings tab of a node's window, as n8n's node Settings: for a step when it runs (`when`), retry on fail, how long
 * it may take, what an error does, an approval before it and the rest of the fields every step shares; for a trigger its
 * filter and the fields every trigger shares. All from the Engine's schema; known ones get their own control.
 */
export function NodeSettings({ ctx, schema }: { ctx: NodeContext; schema: JsonSchema }) {
    const of = ctx.trigger ? 'trigger' : 'step';
    const branch = kindSchema(schema, of, ctx.kind);
    const properties = object(branch?.properties) ? branch!.properties as Record<string, unknown> : {};
    const common = commonFields(schema, of).filter(name => !ELSEWHERE.includes(name) && name in properties);
    // Retry and On error are always in sight, as in n8n's Settings tab; the rest of the shared fields wait under "more"
    const always = ['retry', 'on_error'].filter(name => name in properties);
    const custom: Record<string, (current: unknown, put: (value: unknown) => void) => ReactNode> = {
        timeout: (now, put) => <DurationField label="Timeout" value={now} placeholder="5m" onChange={put} />,
        dedupe_for: (now, put) => <DurationField label="Remember for" value={now} placeholder="24h" onChange={put} />,
    };
    const condition = ctx.trigger ? 'filter' : 'when';
    const off = ctx.value.when === false;
    return <div className="space-y-6">
        {condition in properties && <Section title={ctx.trigger ? 'Only start a run when' : 'Run this step only when'}
            hint={ctx.trigger ? 'Checked with the trigger\'s data; false means no run.' : off ? 'This step is turned off: the run skips it.' : 'Checked just before the step; false skips it.'}>
            {off ? <Button size="sm" variant="outline" onClick={() => ctx.set(['when'], undefined)}>Turn it on</Button>
                : <ConditionBuilder value={ctx.value[condition]} onChange={next => ctx.set([condition], next === true ? undefined : next)} empty={ctx.trigger ? 'Every event starts a run.' : 'Always runs.'} />}
        </Section>}
        {always.includes('retry') && <Section title="Retry on fail" hint="A failed try waits, then runs again.">
            <RetryField value={ctx.value.retry} onChange={next => ctx.set(['retry'], next)} />
        </Section>}
        {always.includes('on_error') && <Section title="On error" hint="What the run does when this step fails after its tries.">
            <OnErrorField value={ctx.value.on_error} onChange={next => ctx.set(['on_error'], next)} />
        </Section>}
        <SchemaForm schema={{ properties: Object.fromEntries(common.filter(name => name !== condition && !always.includes(name)).map(name => [name, properties[name]])) }} value={ctx.value}
            resolve={(part: Schema) => resolveRef(schema, part)} onChange={(name, next) => ctx.set([name], next)} custom={custom} />
    </div>;
}
