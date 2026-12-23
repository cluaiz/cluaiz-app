import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useFlows } from '../src/features/automation/useFlows';
import { moveToFolder } from '../src/features/automation/folders/flowFolders';
import { homeOfFlow } from '../src/features/automation/useFlows';
import { useAgentsHome } from '../src/store/workspace/useAgentsHome';

// Bundle with --alias:react=./test/helpers/hookReact --alias:react-dom=./test/helpers/hookReact (see test/README.md).
// Homes A and B each hold an automation named "same". An action taken on A's list and confirmed after the home was
// switched to B must reach A. The Engine is a stand-in behind fetch that records every call's project.
const mount = (runtime as any).mount as <T>(hook: () => T) => { out: T; unmount(): void };
const tick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
const calls: [string, any][] = [];
globalThis.fetch = (async (_url: unknown, init: any) => {
    const body = JSON.parse(init.body), p = body.params ?? {};
    calls.push([body.method, p]);
    const flow = { name: 'same', project: p.project, path: 'same.yaml', format: 'yaml', enabled: body.method === 'automations.enable', hash: 'h' };
    const result: Record<string, unknown> = {
        'automations.list': { automations: [flow] }, 'automations.runs': { runs: [], next: null },
        'automations.delete': { removed: p.name }, 'automations.enable': { automation: flow }, 'automations.disable': { automation: { ...flow, enabled: false } },
        'automations.run': { run_id: 'r1' }, 'automations.get': { automation: flow, format: 'yaml', text: 'automation: 1.0\nname: same\nsteps: []\n' },
        'automations.save': { automation: flow },
    };
    await tick(2);
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: result[body.method] ?? {} }), { headers: { 'content-type': 'application/json' } });
}) as any;
const projectOf = (method: string) => calls.filter(([name]) => name === method).map(([, params]) => params.project);

test('Remove, on and off, Run and Move to folder taken on one home reach that home after a switch', async () => {
    useAgentsHome.setState({ home: 'A' });
    const view = mount(() => useFlows());
    await tick(40);
    const picked = view.out.flows![0];
    assert.equal(homeOfFlow(picked, null), 'A');
    useAgentsHome.setState({ home: 'B' });
    await tick(40);
    calls.length = 0;
    await view.out.remove(picked);
    await view.out.setEnabled(picked, false);
    await view.out.run(picked);
    await moveToFolder(picked, 'reports', homeOfFlow(picked, 'B'));
    assert.deepEqual(projectOf('automations.delete'), ['A']);
    assert.deepEqual(projectOf('automations.disable'), ['A']);
    assert.deepEqual(projectOf('automations.run'), ['A']);
    assert.deepEqual(projectOf('automations.get'), ['A']);
    assert.deepEqual(projectOf('automations.save'), ['A']);
    view.unmount();
});
