import type { NodeContext } from '../types';
import { Row } from '../fields';
import { EventPicker } from '../pickers';

/** Send an event: other automations start on it (their Automation event trigger) or wait for it */
export function EmitForm({ ctx }: { ctx: NodeContext }) {
    return <Row label="Event name" hint="The step's input (with) is sent as the event's data.">
        <EventPicker value={ctx.value.emit} flows={ctx.flows} current={ctx.current} own={ctx.flow} sends onChange={next => ctx.set(['emit'], next)} />
    </Row>;
}

/** Automation event: a run when another automation sends this event */
export function EventTriggerForm({ ctx }: { ctx: NodeContext }) {
    return <Row label="Event name" hint="The run reads the event as ${{ trigger.data }}, and who sent it as trigger.from.">
        <EventPicker value={ctx.value.event} flows={ctx.flows} current={ctx.current} own={ctx.flow} sends={false} onChange={next => ctx.set(['event'], next)} />
    </Row>;
}
