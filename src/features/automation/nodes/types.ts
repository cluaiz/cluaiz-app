import type { ComponentType } from 'react';
import type { Document } from 'yaml';
import type { FlowNodeRef, FlowSummary } from '../../../api/engine/automation';
import type { FlowPath, FlowValue } from '../model/flowDoc';

/** What a node's own form gets: the step or trigger as the file holds it, and how to change it */
export interface NodeContext {
    kind: string;
    trigger: boolean;
    /** The step or trigger in the file */
    value: FlowValue;
    /** Where it is in the file */
    path: FlowPath;
    /** The whole file as it is now */
    flow: FlowValue;
    /** Sets a field of this step or trigger (`undefined` removes it) */
    set: (field: FlowPath, next: unknown) => void;
    /** Applies an edit to the file, as one undo step (keeps YAML comments and order, as `model/slots.ts` `setTools`) */
    edit: (edit: (doc: Document) => void) => void;
    /** Sets path fields to a picked path, and lists its folder in `permissions.folders` when the file does not yet */
    setPaths: (fields: FlowPath[], next: string, folder: string) => void;
    /** What `tool` and `call` steps can run here (`automations.nodes`) */
    nodes: FlowNodeRef[];
    /** The project's automations, for run and event pickers */
    flows: FlowSummary[] | null;
    /** This automation's name */
    current?: string;
}

/**
 * One node's form. `owns` names the fields it draws itself; the node window draws the kind's other fields from the
 * Engine's schema, so a field the Engine adds is never lost. `hide` names fields the Engine reads and checks but does
 * not run yet (`run/kinds.rs` `not_built`): offering them would make a step that fails when it runs.
 */
export interface NodeForm {
    Form: ComponentType<{ ctx: NodeContext }>;
    owns: string[];
    hide?: string[];
}
