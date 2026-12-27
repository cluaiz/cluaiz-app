// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import './helpers/callHarness';
import { flowsApi } from '../src/api/engine/automation';
import { FlowCanvas, touchSize } from '../src/features/automation/canvas/FlowCanvas';
import { NodePalette } from '../src/features/automation/studio/NodePalette';
import { FlowStudio } from '../src/features/automation/studio/FlowStudio';
import { useLayoutStore } from '../src/store/ui/useLayoutStore';

// The real FlowStudio on the hook runtime of the tests: what it would draw is read from its elements
const element = (type: unknown, props: object) => ({ type, props });
Object.assign((runtime as any).default, { jsx: element, jsxs: element, createElement: element });
const find = (node: any, type: unknown): any => {
    if (Array.isArray(node)) { for (const child of node) { const hit = find(child, type); if (hit) return hit; } return null; }
    if (!node?.props) return null;
    return node.type === type ? node.props : find(node.props.children, type);
};
const nap = (ms = 30) => new Promise(done => setTimeout(done, ms));

test('on a phone, closing the nodes without a choice brings the canvas back', async t => {
    Object.assign((globalThis as any).window, { matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) });
    t.mock.method(flowsApi, 'get', async () => ({ flow: { name: 'demo' }, format: 'yaml', text: 'name: demo\nsteps:\n  - id: one\n    set: { a: 1 }\n' }) as any);
    useLayoutStore.getState().setMobilePane('page');
    const view = (runtime as any).mount(() => (FlowStudio as any)({ target: { name: 'demo' }, onClose() {}, onSaved() {}, dirtyRef: { current: false }, sidebar: {} }));
    await nap();
    const pane = () => useLayoutStore.getState().mobilePane;
    find(view.out, FlowCanvas).onInsert({ list: ['steps'], index: 1 });
    await nap();
    assert.equal(pane(), 'list', 'the + shows the nodes');
    find(view.out, NodePalette).onClose();
    await nap();
    assert.deepEqual([pane(), find(view.out, NodePalette).onClose], ['page', undefined]);
    view.unmount();
});

test('an area for a finger is 40 px of the screen at every zoom, and stops growing below half size', () => {
    for (const zoom of [0.5, 0.815, 1, 1.75]) assert.ok(Math.abs(touchSize(zoom).area * zoom - 40) <= zoom, `zoom ${zoom}`);
    assert.deepEqual([touchSize(0.2).area, touchSize(0.5).area], [80, 80], 'or it would cover the whole card');
    for (const zoom of [0.2, 0.43, 1, 1.75]) assert.ok(touchSize(zoom).button * zoom >= 40, 'buttons in a bar are never smaller');
});
