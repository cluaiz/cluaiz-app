import { useEffect, useState } from 'react';
import { parse } from 'yaml';
import { flowsApi, type FlowSummary, type JsonSchema } from '../../../api/engine/automation';

/** The automations of the editor's home (a project id, null: Personal), read each time an editor opens; a run step picks from them */
export function useProjectFlows(project: string | null): FlowSummary[] | null {
    const [flows, setFlows] = useState<FlowSummary[] | null>(null);
    useEffect(() => {
        let alive = true;
        flowsApi.list(undefined, project).then(list => { if (alive) setFlows(list); }).catch(() => { if (alive) setFlows([]); });
        return () => { alive = false; };
    }, [project]);
    return flows;
}

/** What another automation takes (its `inputs`: name → JSON Schema), what it gives back (`outputs` names), and the events
 * it sends (`emit` steps) and starts or waits on (`event` triggers, `wait: { event }`), from its file */
export interface FlowFace { inputs: Record<string, JsonSchema>; required: string[]; outputs: string[]; description: string; emits: string[]; listens: string[] }

const isObject = (part: unknown): part is Record<string, unknown> => part !== null && typeof part === 'object' && !Array.isArray(part);
/** The event names a file sends and starts or waits on; names made at run time (`${{ }}`) are left out */
export function eventsOf(value: unknown): { emits: string[]; listens: string[] } {
    const emits = new Set<string>(), listens = new Set<string>();
    const plain = (name: unknown): name is string => typeof name === 'string' && name.trim() !== '' && !name.includes('${{');
    const walk = (part: unknown): void => {
        if (Array.isArray(part)) { part.forEach(walk); return; }
        if (!isObject(part)) return;
        if (plain(part.emit)) emits.add(part.emit);
        if (isObject(part.wait) && plain(part.wait.event)) listens.add(part.wait.event);
        Object.entries(part).forEach(([key, item]) => { if (key !== 'ui') walk(item); });
    };
    walk(isObject(value) ? value.steps : undefined);
    if (isObject(value) && Array.isArray(value.on)) value.on.forEach(trigger => { if (isObject(trigger) && plain(trigger.event)) listens.add(trigger.event); });
    return { emits: [...emits], listens: [...listens] };
}
const faces = new Map<string, Promise<FlowFace | null>>();
/** `project`: the editor's home or the run step's project (a project id, null: Personal) */
export function flowFace(name: string, project: string | null): Promise<FlowFace | null> {
    const key = `${project ?? ''}/${name}`;
    if (!faces.has(key)) faces.set(key, flowsApi.get({ name }, undefined, project).then(file => {
        const value = file.format === 'json' ? JSON.parse(file.text) : parse(file.text);
        const object = (part: unknown): part is Record<string, unknown> => part !== null && typeof part === 'object' && !Array.isArray(part);
        const inputs = object(value?.inputs) ? value.inputs as Record<string, JsonSchema> : {};
        // An input with no default must be given (the Engine checks `with` against `inputs`)
        const required = Object.entries(inputs).filter(([, schema]) => !object(schema) || !('default' in schema)).map(([key]) => key);
        return { inputs, required, outputs: object(value?.outputs) ? Object.keys(value.outputs) : [], description: typeof value?.description === 'string' ? value.description : '', ...eventsOf(value) };
    }).catch(() => { faces.delete(key); return null; }));
    return faces.get(key)!;
}

/** Forget what was read of an automation, after it was saved */
export const forgetFace = (name: string, project: string | null) => faces.delete(`${project ?? ''}/${name}`);
