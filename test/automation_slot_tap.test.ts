// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { FlowCanvasContext } from '../src/features/automation/canvas/canvasContext';
import { Slots } from '../src/features/automation/canvas/FlowNodes';

const element = (type: unknown, props: object) => ({ type, props });
Object.assign((runtime as any).default, { jsx: element, jsxs: element, createElement: element });
const find = (node: any, has: (node: any) => boolean): any => {
    if (Array.isArray(node)) { for (const child of node) { const hit = find(child, has); if (hit) return hit; } return null; }
    return !node?.props ? null : has(node) ? node.props : find(node.props.children, has);
};
const nap = () => new Promise(done => setTimeout(done, 5));

/** A press at this place of a round card of 56 px that the browser gives to its remove button. True: the model is taken out */
async function removes(pointerType: string, x: number, y: number, detail = 1): Promise<boolean> {
    let gone = 0;
    (FlowCanvasContext as any).v = { insertTarget: null, onSlot() {}, onSlotClear: () => { gone++; } };
    const view = (runtime as any).mount(() => (Slots as any)({ id: 'talk', slots: [{ id: 'model', label: 'Model', field: 'model', empty: '', items: [{ title: 'demo', detail: 'demo' }] }] }));
    const card = () => find(view.out, node => 'data-slot-item' in node.props);
    if (detail) card().onPointerDown({ pointerType, clientX: x, clientY: y, currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 56 }) }, target: { closest: () => null } });
    find(view.out, node => node.props['aria-label'] === 'Remove demo from Model').onClick({ detail, stopPropagation() {} });
    await nap();
    view.unmount();
    return gone === 1;
}

test('a finger that comes down on the round card removes nothing, and one on the button does', async () => {
    assert.equal(await removes('touch', 40, 20), false);
    assert.equal(await removes('touch', 60, -4), true);
});

test('with a mouse the whole button removes, also where it lies over the card; so does a key', async () => {
    assert.equal(await removes('mouse', 44, 12), true);
    assert.equal(await removes('', 0, 0, 0), true);
});

test('a tapped card shows its button, and the next tap takes it away', async () => {
    (FlowCanvasContext as any).v = { insertTarget: null };
    const view = (runtime as any).mount(() => (Slots as any)({ id: 'talk', slots: [{ id: 'model', label: 'Model', field: 'model', empty: '', items: [{ title: 'demo', detail: 'demo' }] }] })), card = () => find(view.out, node => 'data-slot-item' in node.props);
    for (const shown of [true, undefined]) { card().onClick(); await nap(); assert.equal(card()['data-shown'], shown); }
    view.unmount();
});
