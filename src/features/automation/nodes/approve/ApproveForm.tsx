import { TextArea } from '@cluaiz/ui/input';
import type { NodeContext } from '../types';
import { Row } from '../fields';
import { ToolPick } from '../tool/ToolForm';

/** Approve: a yes-or-no question to a person; the run waits for the answer. A tool can be called to tell them */
export function ApproveForm({ ctx }: { ctx: NodeContext }) {
    return <div className="space-y-5">
        <Row label="Question" hint="Shown in the App's approvals. Type ${{ for a step's result.">
            <TextArea sizeVariant="sm" autoResize minRows={2} maxRows={8} aria-label="Question" value={typeof ctx.value.approve === 'string' ? ctx.value.approve : ''} onChange={event => ctx.set(['approve'], event.target.value)} />
        </Row>
        <Row label="Tell them with" hint="Optional: a tool called when the question is asked, such as a mail or chat tool.">
            <ToolPick step="tool" ctx={ctx} value={ctx.value.notify} onChange={next => ctx.set(['notify'], next || undefined)} />
        </Row>
    </div>;
}
