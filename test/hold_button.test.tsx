import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Bundled with classic JSX as dropdown_icon.test.tsx (test/README.md), so the button's handlers can be read as they pass
// through createElement. There is no page, so a hold itself cannot begin here; a click needs none.
Object.assign(globalThis, { window: globalThis, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} });
let button: any;
const create = React.createElement;
(React as any).createElement = (type: any, props: any, ...children: any[]) => {
    if (type === 'button') button = props;
    return (create as any)(type, props, ...children);
};
const { HoldButton } = await import('../packages/ui/src/button/HoldButton');

let calls: string[];
beforeEach(() => { calls = []; });
const draw = (more: object = {}) => renderToStaticMarkup(<HoldButton resetAfter={0} onHold={() => calls.push('hold')} {...more} />);
const pointer = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' };

test('a click of a screen reader asks for a second one and then confirms', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    draw();
    button.onClick({});
    assert.deepEqual(calls, [], 'one press deletes nobody');
    button.onClick({});
    assert.deepEqual(calls, ['hold']);
    button.onClick({});
    assert.deepEqual(calls, ['hold'], 'it is done once');
});

test('a second click that comes too late begins again', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    draw();
    button.onClick({});
    t.mock.timers.tick(5001);
    button.onClick({});
    assert.deepEqual(calls, []);
});

test('the click that follows a mouse or a finger does nothing: that was a hold or a tap already', () => {
    draw();
    button.onPointerDown(pointer);
    button.onPointerUp(pointer);
    button.onClick({});
    button.onClick({});
    assert.deepEqual(calls, []);
});

test('with a tap the click is the tap, and a disabled button takes none', () => {
    draw({ onTap: () => calls.push('tap') });
    button.onClick({});
    assert.deepEqual(calls, ['tap']);
    draw({ disabled: true });
    button.onClick({});
    button.onClick({});
    assert.deepEqual(calls, ['tap']);
});
