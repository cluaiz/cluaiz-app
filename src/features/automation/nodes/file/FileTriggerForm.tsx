import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import type { NodeContext } from '../types';
import { DurationField, Row } from '../fields';
import { PathPicker } from '../pickers';

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const EVENTS = [{ value: 'created', label: 'A file appears' }, { value: 'changed', label: 'A file changes' }, { value: 'removed', label: 'A file goes' }];

/** File: a run when a file in a folder appears, changes or goes. The folder is added to the automation's allowed folders */
export function FileTriggerForm({ ctx }: { ctx: NodeContext }) {
    const file = isObject(ctx.value.file) ? ctx.value.file : {};
    const set = (field: string, next: unknown) => ctx.set(['file', field], next);
    const events = Array.isArray(file.events) ? file.events.map(String) : ['created'];
    const ignore = Array.isArray(file.ignore) ? file.ignore.map(String).join(', ') : '';
    return <div className="space-y-5">
        <Row label="Folder" hint="Saving asks to allow the automation to read this folder.">
            <PathPicker value={file.path} mode="folder" onChange={(next, folder) => ctx.setPaths([['file', 'path']], next, folder)} />
        </Row>
        <Row label="Files named" hint="A pattern such as *.pdf. Empty: every file.">
            <Input sizeVariant="sm" aria-label="File name pattern" placeholder="*" value={typeof file.glob === 'string' ? file.glob : ''} onChange={event => set('glob', event.target.value || undefined)} />
        </Row>
        <Row label="When"><Dropdown size="sm" aria-label="File events" values={events} options={EVENTS} onValuesChange={next => set('events', next.length && !(next.length === 1 && next[0] === 'created') ? next : undefined)} /></Row>
        <Row label="Sub-folders too"><ToggleSwitch size="sm" aria-label="Sub-folders too" active={file.recursive === true} onToggle={() => set('recursive', file.recursive === true ? undefined : true)} /></Row>
        <Row label="Wait until the file is still" hint="Default 2s, so a file being copied starts one run."><DurationField label="Wait until still" value={file.debounce} placeholder="2s" onChange={next => set('debounce', next)} /></Row>
        <Row label="Never for" hint="Patterns, separated by commas, such as ~*, *.tmp.">
            <Input sizeVariant="sm" aria-label="Ignored patterns" value={ignore} onChange={event => { const list = event.target.value.split(',').map(item => item.trim()).filter(Boolean); set('ignore', list.length ? list : undefined); }} />
        </Row>
    </div>;
}
