import { createContext, useContext } from 'react';
import type { FlowProblem } from '../../../api/engine/automation';
import type { InsertAt } from '../model/flowDoc';
import type { GraphEdge, ReviewMark } from '../model/flowGraph';
import type { SlotId } from '../model/slots';

/** A step's state in the run shown on the canvas */
export type StepStatus = 'succeeded' | 'failed' | 'running' | 'waiting' | 'skipped' | 'cancelled';

/** What nodes and edges read and do, without passing callbacks through React Flow's data */
export interface CanvasContext {
    statuses: Record<string, StepStatus>;
    problems: Record<string, FlowProblem[]>;
    insertTarget: InsertAt | null;
    /** Steps a change from the chat added or changed, until the owner keeps or undoes it */
    review: Record<string, ReviewMark>;
    onInsert: (at: InsertAt) => void;
    /** Removes one line (a `needs` entry, or the wait for the step above) */
    /** `drawn`: where every card is drawn now, for those the change leaves without a line */
    onRemoveEdge: (edge: GraphEdge, drawn?: Record<string, { x: number; y: number }>) => void;
    /** The line a dragged palette item is over, which takes it when let go */
    dropEdge?: string | null;
    /** The line under the pointer: only it shows its "+" (and its remove button), as n8n shows them on hover */
    hoverEdge?: string | null;
    /** The buttons over a hovered card, as n8n's node toolbar (`CanvasNodeToolbar.vue`): delete it, or open its menu */
    onNodeButton?: (id: string, action: NodeButton, x: number, y: number) => void;
    /** A run is shown, so the toolbar's run starts again from the node; else it runs the whole automation */
    canRun?: boolean;
    /** A group's title bar: pick its cards, change it, close or open it, ungroup, move it out, ask the chat */
    onGroupButton?: (index: number, action: GroupButton, x: number, y: number) => void;
    /** Steps whose output is pinned: their cards show a pin */
    pinnedOutputs?: Record<string, boolean>;
    /** An input of a step was pressed: the nodes panel shows what goes into it */
    onSlot?: (id: string, slot: SlotId) => void;
    /** One thing taken out of an input */
    onSlotClear?: (id: string, slot: SlotId, index: number) => void;
    /** A sticky note changed (an empty change only ends its editing) or deleted */
    onNote?: (id: string, change: NoteChange | 'delete') => void;
}

export type NoteChange = Partial<{ text: string; color: number | string; x: number; y: number; width: number; height: number }>;

export type NodeButton = 'run' | 'toggle' | 'delete' | 'ask' | 'menu';
export type GroupButton = 'ungroup' | 'extract' | 'ask' | 'collapse' | 'edit' | 'pick';

export const FlowCanvasContext = createContext<CanvasContext>({
    statuses: {}, problems: {}, insertTarget: null, review: {}, onInsert: () => {}, onRemoveEdge: () => {},
});

export const useCanvas = () => useContext(FlowCanvasContext);

export const sameInsert = (a: InsertAt | null, b: InsertAt | null | undefined) =>
    Boolean(a && b && !a.after && !b.after && a.index === b.index && a.list.join('/') === b.list.join('/'));
