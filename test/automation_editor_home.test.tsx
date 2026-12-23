import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { flowsApi } from '../src/api/engine/automation';
import { useAgentsHome } from '../src/store/workspace/useAgentsHome';
import { flowFace } from '../src/features/automation/studio/useProjectFlows';
import { EditorHome, useEditorHome } from '../src/features/automation/studio/editorHome';

// An editor opened in one home while another home is chosen: what its pickers read and which project they name
test('the pickers of an editor read the editor\'s home, not the one chosen now', async t => {
    useAgentsHome.setState({ home: 'second-4d5e6f' });
    const Probe = () => createElement('span', null, String(useEditorHome()));
    assert.equal(renderToString(createElement(EditorHome.Provider, { value: null }, createElement(Probe))), '<span>null</span>');
    assert.equal(renderToString(createElement(EditorHome.Provider, { value: 'first-1a2b3c' }, createElement(Probe))), '<span>first-1a2b3c</span>');
});

test('a run step\'s automation is read from the editor\'s home (Personal sends no project)', async t => {
    useAgentsHome.setState({ home: 'second-4d5e6f' });
    const asked: unknown[] = [];
    t.mock.method(flowsApi, 'get', async (_ref: unknown, _signal: unknown, project: unknown) => {
        asked.push(project);
        return { flow: {} as any, format: 'yaml', text: 'name: weekly\ninputs: {}\n' } as any;
    });
    await flowFace('weekly-personal', null);
    await flowFace('weekly-first', 'first-1a2b3c');
    assert.deepEqual(asked, [null, 'first-1a2b3c']);
});
