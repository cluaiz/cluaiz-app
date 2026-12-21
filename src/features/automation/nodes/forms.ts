import type { NodeForm } from './types';
import { AiForm } from './ai/AiForm';
import { ApproveForm } from './approve/ApproveForm';
import { EmitForm, EventTriggerForm } from './events/EventForms';
import { FileTriggerForm } from './file/FileTriggerForm';
import { IfForm } from './if/IfForm';
import { RunForm } from './run/RunForm';
import { EveryForm, ScheduleForm } from './schedule/ScheduleForm';
import { SetForm } from './set/SetForm';
import { SwitchForm } from './switch/SwitchForm';
import { ToolForm } from './tool/ToolForm';
import { WaitForm } from './wait/WaitForm';
import { WebhookForm } from './webhook/WebhookForm';

/**
 * Each node's own form, by kind. A kind with no entry (code, each, parallel, repeat, return, fail, the plain triggers)
 * gets the form the node window makes from the Engine's schema. New node: its folder here and one line below.
 */
export const STEP_FORMS: Record<string, NodeForm> = {
    // `ask.tools` and `session` are checked by the Engine but not run yet (`run/kinds.rs` `not_built`)
    ask: { Form: AiForm, owns: ['ask', 'model', 'system'], hide: ['tools', 'session'] },
    agent: { Form: AiForm, owns: ['agent', 'model', 'system', 'tools'], hide: ['session'] },
    if: { Form: IfForm, owns: ['if'] },
    switch: { Form: SwitchForm, owns: ['switch', 'match'] },
    set: { Form: SetForm, owns: ['set'] },
    wait: { Form: WaitForm, owns: ['wait'] },
    tool: { Form: ToolForm, owns: ['tool'] },
    call: { Form: ToolForm, owns: ['call'] },
    run: { Form: RunForm, owns: ['run'] },
    emit: { Form: EmitForm, owns: ['emit'] },
    approve: { Form: ApproveForm, owns: ['approve', 'notify'] },
};

export const TRIGGER_FORMS: Record<string, NodeForm> = {
    schedule: { Form: ScheduleForm, owns: ['schedule'] },
    every: { Form: EveryForm, owns: ['every'] },
    webhook: { Form: WebhookForm, owns: ['webhook'] },
    file: { Form: FileTriggerForm, owns: ['file'] },
    event: { Form: EventTriggerForm, owns: ['event'] },
};
