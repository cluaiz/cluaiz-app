import { Button, IconButton } from '@cluaiz/ui/button';
import { Plus, X } from '@cluaiz/ui/icon';
import { parse } from 'yaml';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { NodeContext } from '../types';
import { Row, Section, TextField } from '../fields';
import { ConditionBuilder } from '../if/ConditionBuilder';
import { operand, operandText } from '../if/conditions';

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const MODES = [{ id: 'rules' as const, label: 'Rules' }, { id: 'match' as const, label: 'Match one value' }];

/**
 * Switch, as n8n's Switch node: each case is a line out of the card, in order; the first case that holds runs, and
 * "default" when none does. Rules: each case has its own conditions (`when`). Match one value: the step's `match` is
 * compared with each case's `is` (a value or a list). A case's steps (`do`) stay when it is renamed or changed.
 */
export function SwitchForm({ ctx }: { ctx: NodeContext }) {
    const cases = (Array.isArray(ctx.value.switch) ? ctx.value.switch : []).map(item => isObject(item) ? item : {});
    const matching = ctx.value.match !== undefined;
    const put = (next: Record<string, unknown>[]) => ctx.set(['switch'], next);
    const change = (index: number, part: Record<string, unknown>) => put(cases.map((item, at) => at === index ? Object.fromEntries(Object.entries({ ...item, ...part }).filter(([, value]) => value !== undefined)) : item));
    const remove = (index: number) => {
        const steps = Array.isArray(cases[index].do) ? cases[index].do.length : 0;
        if (steps && !window.confirm(`This case has ${steps} step${steps === 1 ? '' : 's'}. Remove the case and its steps?`)) return;
        put(cases.filter((_, at) => at !== index));
    };
    const setMode = (mode: 'rules' | 'match') => {
        const lost = mode === 'match' ? cases.filter(item => item.when !== undefined && item.when !== true).length : cases.filter(item => item.is !== undefined && item.is !== '').length;
        if (lost && !window.confirm(`${lost} case${lost === 1 ? '' : 's'} lose${lost === 1 ? 's' : ''} ${mode === 'match' ? 'its conditions' : 'its value to match'}. Change how cases are chosen?`)) return;
        if (mode === 'match') { ctx.set(['match'], ctx.value.match ?? ''); put(cases.map(({ when: _when, ...rest }) => ({ ...rest, is: rest.is ?? '' }))); }
        else { ctx.set(['match'], undefined); put(cases.map(({ is: _is, ...rest }) => ({ ...rest, when: rest.when ?? true }))); }
    };
    return <div className="space-y-5">
        <Tabs variant="segment" size="sm" aria-label="How cases are chosen" items={MODES} value={matching ? 'match' : 'rules'} onChange={setMode} overflow={false} />
        {matching && <Row label="Value to match" hint="Each case is compared with it; type ${{ for a step's result.">
            <TextField sizeVariant="sm" aria-label="Value to match" value={operandText(ctx.value.match) ?? ''} placeholder="${{ steps.x.output.status }}" onText={text => ctx.set(['match'], operand(text))} />
        </Row>}
        <Section title="Cases" hint='Checked in order; the first that holds runs. "default" runs when none holds.'>
            {cases.map((item, index) => <div key={index} className="space-y-sm rounded-[var(--radius-md)] border border-[var(--border-color)] p-sm">
                <div className="flex items-center gap-1.5">
                    <Input sizeVariant="sm" wrapperClassName="flex-1" aria-label="Case name" placeholder={`case ${index + 1}`} value={typeof item.name === 'string' ? item.name : ''}
                        onChange={event => change(index, { name: event.target.value || undefined })} />
                    <span className="text-2xs text-[var(--text-muted)]">{Array.isArray(item.do) ? item.do.length : 0} steps</span>
                    <IconButton size="xs" aria-label="Remove this case" onClick={() => remove(index)}><X /></IconButton>
                </div>
                {matching
                    ? <TextField sizeVariant="sm" aria-label="Is" placeholder="a value, or a list in YAML: [a, b]" value={Array.isArray(item.is) ? `[${item.is.map(part => JSON.stringify(part)).join(', ')}]` : operandText(item.is) ?? ''}
                        onText={text => { let next: unknown = operand(text); if (/^\[.*\]$/.test(text.trim())) { try { next = parse(text); } catch { /* typed on: kept as text until the list reads */ } } change(index, { is: next }); }} />
                    : <ConditionBuilder value={item.when} onChange={next => change(index, { when: next })} empty="No condition: this case always holds." />}
            </div>)}
            <Button size="sm" variant="outline" onClick={() => put([...cases, matching ? { name: `case ${cases.length + 1}`, is: '', do: [] } : { name: `case ${cases.length + 1}`, when: true, do: [] }])}>
                <Plus className="h-3.5 w-3.5" />Add case</Button>
        </Section>
    </div>;
}
