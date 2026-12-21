import { TextArea } from '@cluaiz/ui/input';
import type { NodeContext } from '../types';
import { ModelField, Row } from '../fields';
import { ToolsPicker } from '../pickers';
import { setTools } from '../../model/slots';

/**
 * Ask a model and Agent, as n8n's AI Agent: the instruction, the model (the App's model picker: local and cloud, as in
 * the chat), the system text and, for an agent, the tools it may call. Data for the model is the step's input (`with`,
 * below); the answer's shape, thinking and limits are the fields under it.
 */
export function AiForm({ ctx }: { ctx: NodeContext }) {
    const agent = ctx.kind === 'agent';
    const tools = ctx.nodes.filter(item => item.step === 'tool').map(item => ({ value: item.ref, label: item.title || item.ref, description: item.ref }));
    return <div className="space-y-5">
        <Row label={agent ? 'Task' : 'Instruction'} hint="Type ${{ for a step's result, or drag a field from the Input pane.">
            <TextArea sizeVariant="sm" autoResize minRows={3} maxRows={14} aria-label={agent ? 'Task' : 'Instruction'} value={typeof ctx.value[ctx.kind] === 'string' ? ctx.value[ctx.kind] as string : ''}
                placeholder={agent ? 'What the agent should get done' : 'What the model should do'} onChange={event => ctx.set([ctx.kind], event.target.value)} />
        </Row>
        <Row label="Model" hint="Empty: the default chat model. A cloud model sends the data to its provider; saving asks to allow it.">
            <ModelField value={ctx.value.model} onChange={next => ctx.set(['model'], next)} />
        </Row>
        <Row label="System text" hint="Extra instructions, before the task.">
            <TextArea sizeVariant="sm" autoResize minRows={2} maxRows={10} aria-label="System text" value={typeof ctx.value.system === 'string' ? ctx.value.system : ''}
                onChange={event => ctx.set(['system'], event.target.value || undefined)} />
        </Row>
        {agent && <Row label="Tools" hint="The agent may call these. The list is required; it may be empty.">
            <ToolsPicker value={ctx.value.tools} tools={tools} onChange={next => ctx.edit(setTools(ctx.flow, ctx.path, next))} />
        </Row>}
    </div>;
}
