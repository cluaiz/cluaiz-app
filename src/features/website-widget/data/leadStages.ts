import { CRM_STAGES } from '../studio/stages.ts';
import type { LeadForm, Stage } from './leadRecords.ts';

const OUTCOMES: Record<string, Stage['outcome']> = { converted: 'won', lost: 'lost' };
const USUAL: Stage[] = CRM_STAGES.map(({ id, label }) => (OUTCOMES[id] ? { id, label, outcome: OUTCOMES[id] } : { id, label }));

/** The stages a business gave its form, else the usual ones. Also for leads from the chat, which have no form. */
export const stagesOf = (form?: Pick<LeadForm, 'stages'> | null): Stage[] => (form?.stages?.length ? form.stages : USUAL);

/** The server's older name for a stage */
const today = (id: string): string => (id === 'in_discussion' ? 'discussion' : id);

/** A stage that was taken out of the form is shown by its id. It is never turned into another stage. */
export function stageOf(id: string, form?: Pick<LeadForm, 'stages'> | null): Stage {
    const stages = stagesOf(form);
    return stages.find(stage => stage.id === id) ?? stages.find(stage => stage.id === today(id)) ?? { id, label: id };
}
