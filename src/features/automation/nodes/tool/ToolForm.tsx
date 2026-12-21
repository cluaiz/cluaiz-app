import { Dropdown } from '@cluaiz/ui/select';
import type { NodeContext } from '../types';
import { Row } from '../fields';

/** Tool and Method: what the step runs, from what is installed here (`automations.nodes`); its input is the form under it */
export function ToolForm({ ctx }: { ctx: NodeContext }) {
    const step = ctx.kind as 'tool' | 'call';
    const current = typeof ctx.value[step] === 'string' ? ctx.value[step] as string : '';
    const ref = ctx.nodes.find(item => item.ref === current);
    return <Row label={step === 'tool' ? 'Tool' : 'Engine method'} hint={ref?.description}>
        <ToolPick step={step} ctx={ctx} value={current} onChange={next => ctx.set([step], next)} />
    </Row>;
}

/** An installed tool or an Engine method by its name; a name can be typed */
export function ToolPick({ step, ctx, value, onChange }: { step: 'tool' | 'call'; ctx: NodeContext; value: unknown; onChange: (next: string) => void }) {
    return <Dropdown allowCustomInput searchable value={typeof value === 'string' ? value : ''} placeholder={`Pick a ${step === 'tool' ? 'tool' : 'method'}`}
        options={ctx.nodes.filter(item => item.step === step).map(item => ({ value: item.ref, label: item.title || item.ref, description: item.ref }))} onChange={onChange} />;
}
