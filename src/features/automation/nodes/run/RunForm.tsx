import { useEffect, useState } from 'react';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Dropdown } from '@cluaiz/ui/select';
import { flowsApi, type FlowSummary } from '../../../../api/engine/automation';
import { useEditorHome } from '../../studio/editorHome';
import { projectsApi, type EngineProject } from '../../../../api/engine/projects/projects.api';
import type { NodeContext } from '../types';
import { Row } from '../fields';
import { AutomationPicker } from '../pickers';

/**
 * Run an automation, as n8n's Execute Sub-workflow: the project (this one, or another registered project: the `project`
 * field of the Engine's `run` step, `format/tables.rs`), that project's automation, and whether to wait for it (`wait`,
 * default true). Its inputs are the form under it. The Engine runs another project's automation only when this file
 * lists that project in `permissions.projects` (saving asks for it) and that automation lists this project in
 * `permissions.run_from` (`automation/host/src/cross_project.rs`).
 */
export function RunForm({ ctx }: { ctx: NodeContext }) {
    const project = typeof ctx.value.project === 'string' ? ctx.value.project : '';
    const [projects, setProjects] = useState<EngineProject[] | null>(null);
    const [flows, setFlows] = useState<FlowSummary[] | null>(null);
    const home = useEditorHome();
    const here = home ? 'This project' : 'Personal';
    useEffect(() => { let alive = true; projectsApi.list().then(answer => { if (alive) setProjects(answer.projects); }).catch(() => { if (alive) setProjects([]); }); return () => { alive = false; }; }, []);
    useEffect(() => {
        let alive = true; setFlows(null);
        if (project) flowsApi.list(undefined, project).then(list => { if (alive) setFlows(list); }).catch(() => { if (alive) setFlows([]); });
        return () => { alive = false; };
    }, [project]);
    const other = projects?.find(item => item.id === project);
    return <>
        <Row label="Project" hint={project ? `${other?.name ?? project}'s automation must allow this project in its permissions (run_from). Saving asks you to allow that project here.` : undefined}>
            <Dropdown searchable aria-label="Project" value={project} placeholder={projects === null ? 'Reading the projects…' : here}
                options={[{ value: '', label: here }, ...(projects ?? []).filter(item => item.id !== home).map(item => ({ value: item.id, label: item.name, description: item.work_dir })),
                    ...(project && projects && !other ? [{ value: project, label: project, description: 'not a registered project' }] : [])]}
                onChange={next => ctx.set(['project'], next || undefined)} />
        </Row>
        <Row label="Automation" hint="Its outputs are this step's output.">
            <AutomationPicker value={ctx.value.run} flows={project ? flows : ctx.flows} current={project ? undefined : ctx.current} onChange={next => ctx.set(['run'], next)} />
        </Row>
        <Row label="Wait for it to finish">
            <ToggleSwitch size="sm" aria-label="Wait for it to finish" active={ctx.value.wait !== false} onToggle={() => ctx.set(['wait'], ctx.value.wait === false ? undefined : false)} />
        </Row>
    </>;
}
