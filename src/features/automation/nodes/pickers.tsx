import { useEffect, useRef, useState } from 'react';
import { Dropdown } from '@cluaiz/ui/select';
import { Input } from '@cluaiz/ui/input';
import { Button, IconButton } from '@cluaiz/ui/button';
import { SchemaForm, type Schema } from '@cluaiz/ui/form';
import { FolderOpen, X } from '@cluaiz/ui/icon';
import { toast } from '@cluaiz/ui/feedback';
import type { FlowSummary } from '../../../api/engine/automation';
import { dialogApi } from '../../../api/app/dialog/dialog.api';
import { fsApi } from '../../../api/engine/fs';
import { projectsApi, type EngineProject } from '../../../api/engine/projects/projects.api';
import { errorMessage } from '../../../api/client/errors';
import { eventsOf, flowFace, type FlowFace } from '../studio/useProjectFlows';
import { useEditorHome } from '../studio/editorHome';

/** A `run` step's automation: one of the project's others (an automation running itself would never end), or a typed name */
export function AutomationPicker({ value, flows, current, onChange }: { value: unknown; flows: FlowSummary[] | null; current?: string; onChange: (name: string) => void }) {
    return <Dropdown allowCustomInput searchable aria-label="Automation" value={typeof value === 'string' ? value : ''} placeholder={flows === null ? 'Reading the automations…' : 'Pick an automation'}
        options={(flows ?? []).filter(flow => flow.name !== current).map(flow => ({ value: flow.name, label: flow.name, description: flow.description || (flow.enabled ? 'On' : 'Off') }))}
        onChange={onChange} />;
}

/** A `run` step's `with`, as a form made from the other automation's `inputs`, and what it gives back */
export function RunInputs({ name, project, value, onChange }: { name: string; project?: string; value: unknown; onChange: (field: string, next: unknown) => void }) {
    const [face, setFace] = useState<FlowFace | null | undefined>(undefined);
    const home = useEditorHome();
    const from = project || home;
    useEffect(() => { let alive = true; setFace(undefined); if (name) void flowFace(name, from).then(found => { if (alive) setFace(found); }); return () => { alive = false; }; }, [name, from]);
    if (!name) return <p className="text-xs text-[var(--text-muted)]">Pick the automation to run first.</p>;
    if (face === undefined) return <p className="text-xs text-[var(--text-muted)]">Reading {name}…</p>;
    if (face === null) return <p className="text-xs text-[var(--status-warning)]">{name} was not found in {project ? 'that' : 'this'} project. Its name may be typed wrong.</p>;
    const fields = Object.keys(face.inputs);
    return <div className="space-y-sm">
        {face.description && <p className="text-xs text-[var(--text-secondary)]">{face.description}</p>}
        {fields.length ? <SchemaForm schema={{ properties: face.inputs, required: face.required } as Schema} value={value} onChange={onChange} />
            : <p className="text-xs text-[var(--text-muted)]">{name} takes no inputs.</p>}
        <p className="text-2xs text-[var(--text-muted)]">{face.outputs.length ? <>Gives back <span className="font-mono">{face.outputs.join(', ')}</span>, read as <span className="font-mono">{'${{ steps.<id>.output.<name> }}'}</span></> : `${name} gives back no outputs.`}</p>
    </div>;
}

/** An event name: for an `emit` step the names other automations start or wait on (and the names sent already), for an
 * `event` trigger or a wait the names other automations send; a new name can be typed */
export function EventPicker({ value, flows, current, own, sends, onChange }: { value: unknown; flows: FlowSummary[] | null; current?: string;
    /** This file as it is now: its own names count too */
    own: unknown; sends: boolean; onChange: (name: string) => void }) {
    const [names, setNames] = useState<Map<string, string[]> | null>(null);
    const home = useEditorHome();
    const others = (flows ?? []).filter(flow => flow.name !== current).map(flow => flow.name).join('|');
    useEffect(() => {
        let alive = true;
        void Promise.all(others ? others.split('|').map(name => flowFace(name, home).then(face => [name, face] as const)) : []).then(found => {
            if (!alive) return;
            const out = new Map<string, string[]>();
            const add = (event: string, by: string) => out.set(event, [...(out.get(event) ?? []), by]);
            found.forEach(([name, face]) => face && (sends ? [...face.listens, ...face.emits] : face.emits).forEach(event => add(event, name)));
            // This file's own sent names help a second emit; a trigger on them would start this automation from itself
            if (sends) eventsOf(own).emits.forEach(event => add(event, 'this automation'));
            setNames(out);
        });
        return () => { alive = false; };
    }, [others, sends, own, home]);
    return <Dropdown allowCustomInput searchable value={typeof value === 'string' ? value : ''}
        placeholder={names === null ? 'Reading the events…' : names.size ? 'Pick or type an event name' : 'Type an event name'}
        options={[...(names ?? new Map<string, string[]>()).entries()].map(([event, by]) => ({ value: event, label: event,
            description: `${sends ? 'Used by' : 'Sent by'} ${[...new Set(by)].join(', ')}` }))}
        onChange={onChange} />;
}

/** A list of names picked one by one (an agent's tools, a model step's attachments); each goes away with its button */
export function ToolsPicker({ value, tools, onChange, placeholder, label }: { value: unknown; tools: { value: string; label: string; description?: string }[]; onChange: (tools: string[]) => void;
    placeholder?: string; label?: string }) {
    const list = (Array.isArray(value) ? value : []).filter((tool): tool is string => typeof tool === 'string');
    return <div className="space-y-1.5">
        {list.map(tool => <div key={tool} className="flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-color)] px-2 py-1 text-xs">
            <span className="min-w-0 flex-1 truncate font-mono text-[var(--text-primary)]" title={tool}>{tool}</span>
            <IconButton size="xs" aria-label={`Remove ${tool}`} onClick={() => onChange(list.filter(item => item !== tool))}><X /></IconButton>
        </div>)}
        <Dropdown allowCustomInput searchable value="" aria-label={label} placeholder={placeholder ?? (tools.length ? 'Add a tool' : 'No tool is installed. Type a name')} options={tools.filter(tool => !list.includes(tool.value))}
            onChange={tool => { if (tool && !list.includes(tool)) onChange([...list, tool]); }} />
    </div>;
}

let projects: Promise<EngineProject[]> | null = null;
const parentOf = (path: string) => path.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '') || path;
const join = (folder: string, name: string) => `${folder.replace(/[\\/]+$/, '')}/${name}`;

/**
 * A path of a file step: typed, a folder from the computer's folder picker, a project's folder, or (for a file) one of
 * the files in the chosen folder. `onChange` gets the folder the step will read in, so the automation's
 * `permissions.folders` can list it (the Engine lets a run reach only those folders). While a path is typed no folder
 * is given: half of `C:/Users/…` is `C:`, the whole drive. A typed folder is given once the field is left; for a typed
 * file or URL the Engine itself asks for that file or host when the automation is saved.
 */
export function PathPicker({ value, mode, onChange }: { value: unknown; mode: 'file' | 'folder'; onChange: (path: string, folder: string) => void }) {
    const path = typeof value === 'string' ? value : '';
    const [folder, setFolder] = useState<string>(() => mode === 'folder' ? path : path ? parentOf(path) : '');
    const [list, setList] = useState<EngineProject[]>([]);
    const [files, setFiles] = useState<string[] | null>(null);
    const typed = useRef(false);
    useEffect(() => { projects ??= projectsApi.list().then(answer => answer.projects).catch(() => { projects = null; return []; }); void projects.then(setList); }, []);
    const reference = path.includes('${{');
    useEffect(() => {
        if (mode !== 'file' || !folder || folder.includes('${{')) { setFiles(null); return; }
        let alive = true;
        fsApi.listDir({ dir_path: folder }).then(answer => { if (alive) setFiles(answer.items.filter(item => !item.is_folder).map(item => item.name).sort()); }).catch(() => { if (alive) setFiles([]); });
        return () => { alive = false; };
    }, [folder, mode]);
    const choose = (picked: string) => { setFolder(picked); if (mode === 'folder') onChange(picked, picked); };
    const browse = async () => {
        try { const picked = await dialogApi.pickFolder(); if (picked) choose(picked); }
        catch (reason) { toast.error(`The folder picker did not open: ${errorMessage(reason)}`); }
    };
    return <div className="space-y-1.5">
        <Input sizeVariant="sm" value={path} placeholder={mode === 'file' ? 'A file: pick a folder, then the file' : 'A folder or project'} aria-label={mode === 'file' ? 'File path' : 'Folder path'}
            onChange={event => { typed.current = true; onChange(event.target.value, ''); }}
            onBlur={() => { if (typed.current && mode === 'folder' && path) onChange(path, path); typed.current = false; }} />
        <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => void browse()}><FolderOpen className="h-3.5 w-3.5" />Folder…</Button>
            <Dropdown size="sm" searchable placeholder="Project" value="" aria-label="Pick a project"
                options={list.map(project => ({ value: project.work_dir, label: project.name, description: project.work_dir }))}
                onChange={choose} />
            {mode === 'file' && files !== null && <Dropdown size="sm" searchable placeholder={files.length ? `File in ${folder.split(/[\\/]/).pop()}` : 'No file here'} value={reference ? '' : path.split(/[\\/]/).pop() ?? ''}
                aria-label="Pick a file" options={files.map(name => ({ value: name, label: name }))} onChange={name => onChange(join(folder, name), folder)} />}
        </div>
        {mode === 'file' && folder && !reference && files === null && <p className="text-2xs text-[var(--text-muted)]">Folder: {folder}</p>}
    </div>;
}
