import type { ReactNode } from 'react';
import { SchemaForm, type Schema } from '@cluaiz/ui/form';
import type { JsonSchema } from '../../../api/engine/automation';
import { kindSchema, resolveRef } from '../studio/useFlowCatalog';
import { STEP_FORMS, TRIGGER_FORMS } from './forms';
import { Section } from './fields';
import { PathPicker, RunInputs } from './pickers';
import { WebInput } from './web/WebInput';
import { webNode } from '../model/webNodes';
import type { NodeContext } from './types';

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const isSteps = (part: unknown) => object(part) && part.$ref === '#/$defs/steps';

/** The fields every branch of a kind list shares (`COMMON`, `TRIGGER_COMMON` of the Engine's tables), read off the schema */
export function commonFields(schema: JsonSchema, of: 'step' | 'trigger'): string[] {
    const defs = object(schema.$defs) ? schema.$defs : {};
    const branches = object(defs[of]) && Array.isArray(defs[of].oneOf) ? defs[of].oneOf.filter(object) : [];
    const keys = branches.map(branch => Object.keys(object(branch.properties) ? branch.properties : {}));
    return keys.length ? keys[0].filter(key => keys.every(list => list.includes(key))) : [];
}

type Custom = Record<string, (current: unknown, put: (value: unknown) => void) => ReactNode>;

/**
 * The Parameters tab of a node's window: the node's own form (`./forms.ts`), then the kind's other fields from the
 * Engine's schema, then for a step its input (`with`): the tool's or method's own input form, the other automation's
 * inputs for a run step, else free fields.
 */
export function NodeParameters({ ctx, schema }: { ctx: NodeContext; schema: JsonSchema }) {
    const { kind, trigger, value } = ctx;
    const form = (trigger ? TRIGGER_FORMS : STEP_FORMS)[kind];
    const branch = kindSchema(schema, trigger ? 'trigger' : 'step', kind);
    const common = commonFields(schema, trigger ? 'trigger' : 'step');
    const properties = object(branch?.properties) ? branch!.properties as Record<string, unknown> : {};
    const skip = new Set([...common, ...form?.owns ?? []]);
    const rest = Object.keys(properties).filter(name => !skip.has(name) && !isSteps(properties[name]));
    const resolve = (part: Schema) => resolveRef(schema, part);
    const ref = !trigger && (kind === 'tool' || kind === 'call') && typeof value[kind] === 'string' ? ctx.nodes.find(item => item.ref === value[kind]) : undefined;
    const withSchema = ref?.input_schema && object(ref.input_schema.properties) ? ref.input_schema as Schema : null;
    // A file method's path: a folder for fs.list and workspace.index (its `root` follows, so listed paths start there), else a file
    const call = kind === 'call' && typeof value.call === 'string' ? value.call : '';
    const fileStep = (call.startsWith('fs.') && call !== 'fs.pick_folder') || call === 'workspace.index';
    const listing = call === 'fs.list' || call === 'workspace.index';
    const withCustom: Custom = fileStep ? { path: now => <PathPicker value={now} mode={listing ? 'folder' : 'file'}
        onChange={(next, folder) => ctx.setPaths(listing && object(value.with) && 'root' in value.with ? [['with', 'path'], ['with', 'root']] : [['with', 'path']], next, folder)} /> } : {};
    // ingest reads a document: its source is picked as a file (a list of sources is written in YAML)
    const document = call === 'ingest' && (!object(value.with) || value.with.source === undefined || typeof value.with.source === 'string');
    const ai = kind === 'ask' || kind === 'agent';
    // A web node draws its input in sections (`web/WebInput.tsx`); the tool's other fields and the step's own share its Options
    const web = !trigger && kind === 'tool' ? webNode(value.tool) : null;

    // The kind's other fields (a tool step's per-call `settings`)
    const more = rest.length > 0 && <Section title={form ? 'More' : 'Settings'}>
        <SchemaForm schema={{ ...branch, properties: Object.fromEntries(rest.map(name => [name, properties[name]])) }} value={value} resolve={resolve}
            onChange={(name, next) => ctx.set([name], next)} />
    </Section>;
    return <div className="space-y-6">
        {form && <form.Form ctx={ctx} />}
        {!web && more}
        {document && <Section title="Document">
            <PathPicker value={object(value.with) ? value.with.source : ''} mode="file" onChange={(next, folder) => ctx.setPaths([['with', 'source']], next, folder)} />
        </Section>}
        {web && <WebInput ctx={ctx} node={web} schema={withSchema} step={{ names: rest, properties, resolve }} />}
        {!trigger && kind !== 'set' && !web && <Section title={ai ? 'Data for the model' : kind === 'emit' ? 'Event data' : 'Input'}
            hint={ai ? 'Named values the model gets with the instruction. Type ${{ or drag fields from the Input pane.' : 'What the step gets. Type ${{ for a step\'s result, or drag a field from the Input pane.'}>
            {kind === 'run'
                ? <RunInputs name={typeof value.run === 'string' && !value.run.includes('${{') ? value.run : ''} project={typeof value.project === 'string' ? value.project : undefined}
                    value={value.with} onChange={(name, next) => ctx.set(['with', name], next)} />
                : withSchema
                ? <SchemaForm schema={withSchema} value={value.with} onChange={(name, next) => ctx.set(['with', name], next)} custom={withCustom} />
                : <SchemaForm schema={{ properties: { with: properties.with ?? {} } }} value={value} onChange={(name, next) => ctx.set([name], next)} />}
        </Section>}
    </div>;
}
