import type { NodeContext } from '../types';
import { Row } from '../fields';
import { AutomationPicker } from '../pickers';

/** Run an automation: another automation of the project; its inputs are the form under it */
export function RunForm({ ctx }: { ctx: NodeContext }) {
    return <Row label="Automation" hint="Its outputs are this step's output.">
        <AutomationPicker value={ctx.value.run} flows={ctx.flows} current={ctx.current} onChange={next => ctx.set(['run'], next)} />
    </Row>;
}
