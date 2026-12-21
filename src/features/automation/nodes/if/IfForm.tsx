import type { NodeContext } from '../types';
import { Section } from '../fields';
import { ConditionBuilder } from './ConditionBuilder';

/** If: the conditions; "then" runs when they hold, "else" when not (the two lines out of the card) */
export function IfForm({ ctx }: { ctx: NodeContext }) {
    return <Section title="Conditions" hint='When they hold the "then" line runs, else the "else" line.'>
        <ConditionBuilder value={ctx.value.if} onChange={next => ctx.set(['if'], next)} empty='No condition yet: "then" always runs.' />
    </Section>;
}
