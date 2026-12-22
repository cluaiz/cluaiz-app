import { Dropdown } from '@cluaiz/ui/select';
import type { NodeContext } from '../types';
import { Row } from '../fields';
import { installed, listed, toolTitle, webNode } from '../../model/webNodes';
import { useInstalledTools } from '../../studio/useInstalledTools';

/** Tool and Method: what the step runs, from what is installed here (`automations.nodes`); its input is the form under it.
 * A web node (`model/webNodes.ts`) is named by its sections; without its tool it says what to install and cannot run */
export function ToolForm({ ctx }: { ctx: NodeContext }) {
    const step = ctx.kind as 'tool' | 'call';
    const current = typeof ctx.value[step] === 'string' ? ctx.value[step] as string : '';
    const ref = ctx.nodes.find(item => item.ref === current);
    const { tools, error } = useInstalledTools();
    const web = step === 'tool' && webNode(current);
    const note = !web ? null : error ? `Could not read the installed tools: ${error}` : !installed(current, tools) ? `Install ${toolTitle(current)} in Toolkit. Until then this step cannot run.`
        : tools && !listed(current, ctx.nodes) ? `${toolTitle(current)} is installed, but the Engine does not list this operation yet; an MCP tool lists its operations after it has started once.` : null;
    return <>
        {note && <p role="status" className="rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm text-sm text-[var(--status-warning)]">{note}</p>}
        {!webNode(current) && <Row label={step === 'tool' ? 'Tool' : 'Engine method'} hint={ref?.description}>
            <ToolPick step={step} ctx={ctx} value={current} onChange={next => ctx.set([step], next)} />
        </Row>}
    </>;
}

/** An installed tool or an Engine method by its name; a name can be typed */
export function ToolPick({ step, ctx, value, onChange }: { step: 'tool' | 'call'; ctx: NodeContext; value: unknown; onChange: (next: string) => void }) {
    return <Dropdown allowCustomInput searchable value={typeof value === 'string' ? value : ''} placeholder={`Pick a ${step === 'tool' ? 'tool' : 'method'}`}
        options={ctx.nodes.filter(item => item.step === step).map(item => ({ value: item.ref, label: item.title || item.ref, description: item.ref }))} onChange={onChange} />;
}
