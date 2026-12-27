import { memo, useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, getSmoothStepPath, type Edge, type EdgeProps } from '@xyflow/react';
import { Plus, Trash2 } from '@cluaiz/ui/icon';
import type { GraphEdge } from '../model/flowGraph';
import { sameInsert, useCanvas } from './canvasContext';

const STROKE: Record<GraphEdge['kind'], React.CSSProperties> = {
    next: {},
    branch: {},
    needs: { strokeDasharray: '5 4' },
    // From a step no run reaches: there, but fainter
    loop: { strokeDasharray: '3 4', opacity: 0.8 },
    error: { stroke: 'rgb(248 113 113 / 0.75)' },
};

const button = 'nodrag nopan w-5 h-5 rounded-full border flex items-center justify-center cursor-pointer transition-all bg-[var(--bg-secondary)]';

/** A line between steps: rounded corners, its branch's name, a "+" that puts a step on it and, when it can go, a remove button */
/** How long the light takes along a line into the step that runs now (`runPlayback.ts` shows each step that long) */
const BEAM_MS = 450;

export const FlowEdge = memo(({ id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, selected, data }: EdgeProps<Edge<{ edge: GraphEdge }>>) => {
    const { onInsert, onRemoveEdge, insertTarget, dropEdge, hoverEdge, statuses } = useCanvas();
    const [overButtons, setOverButtons] = useState(false);
    const edge = data?.edge;
    // n8n draws a forward line as a curve and a line going back (a loop) with square corners around the nodes (`CanvasEdge.vue`)
    const [path, labelX, labelY] = targetX >= sourceX
        ? getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
        : getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 14, offset: 40 });
    const dropping = dropEdge === id;
    const active = dropping || sameInsert(insertTarget, edge?.insert);
    const shown = active || selected || overButtons || hoverEdge === id;
    // A run going along this line: a light travels from the step that finished to the one that runs now; a line the run
    // has passed turns green, as n8n colours the lines of a run (a trigger or start counts as passed once its step ran)
    const from = statuses[source], to = statuses[target];
    const fromDone = from === 'succeeded' || (!from && Boolean(to) && /^(trigger:|flow:start$|flow:failure$)/.test(source));
    const beam = fromDone && to === 'running';
    const passed = fromDone && Boolean(to) && to !== 'running' && to !== 'skipped';
    return <>
        <BaseEdge id={id} path={path} markerEnd={markerEnd}
            style={{ ...(edge ? STROKE[edge.kind] : {}), ...(edge?.kept && { opacity: 0.45 }), ...(passed && { stroke: 'var(--status-success)', strokeWidth: 2 }), ...(beam && { stroke: 'var(--accent-color)', strokeWidth: 2 }),
                ...((selected || active) && { stroke: 'var(--accent-color)' }), ...(dropping && { strokeWidth: 2.5 }) }} />
        {beam && <g className="flow-beam" pointerEvents="none">
            <circle r={7} fill="var(--accent-color)" opacity={0.25}><animateMotion dur={`${BEAM_MS}ms`} repeatCount="indefinite" path={path} /></circle>
            <circle r={3.5} fill="var(--accent-color)"><animateMotion dur={`${BEAM_MS}ms`} repeatCount="indefinite" path={path} /></circle>
        </g>}
        <EdgeLabelRenderer>
            <div data-edge={id} onMouseEnter={() => setOverButtons(true)} onMouseLeave={() => setOverButtons(false)}
                className={`flow-edge-tools ${shown ? 'is-shown' : ''} absolute flex items-center gap-xs pointer-events-auto transition-opacity duration-fast ${shown ? 'opacity-100' : 'opacity-0'}`}
                style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
                {edge?.insert && <button type="button" title="Add a step here" onClick={() => onInsert(edge.insert!)}
                    className={`${button} ${active ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                        : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)]'}`}>
                    <Plus className="w-3 h-3" />
                </button>}
                {(edge?.need || edge?.unlink || edge?.kept || edge?.kind === 'loop') && <button type="button" title="Remove this connection" onClick={() => onRemoveEdge(edge)}
                    className={`${button} border-[var(--status-error)]/40 text-[var(--status-error)] hover:border-[var(--status-error)]`}>
                    <Trash2 className="w-3 h-3" />
                </button>}
            </div>
        </EdgeLabelRenderer>
    </>;
});

export const EDGE_TYPES = { flow: FlowEdge };
