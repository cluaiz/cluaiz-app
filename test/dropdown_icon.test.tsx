import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The row hands its icon a ref so that an animated icon plays while the row is hovered. Bundled with classic JSX (test/README.md),
// so the button's props can be read as they pass through createElement.
let button: any, given: any;
const create = React.createElement;
(React as any).createElement = (type: any, props: any, ...children: any[]) => {
    if (type === 'button') button = props;
    return (create as any)(type, props, ...children);
};
const { DropdownItem } = await import('../packages/ui/src/select/DropdownMenu');
const Icon = ({ ref }: { ref?: any }) => { given = ref; return <i />; };
const hold = (icon: unknown) => { if (typeof given === 'function') given(icon); else given.current = icon; };

test('hovering a row with a plain icon does nothing, and with an animated icon plays it', () => {
    renderToStaticMarkup(<DropdownItem icon={<Icon />}>Open</DropdownItem>);
    hold({ tagName: 'svg' });
    assert.doesNotThrow(() => { button.onMouseEnter({}); button.onMouseLeave({}); });
    const played: string[] = [];
    hold({ startAnimation: () => played.push('start'), stopAnimation: () => played.push('stop') });
    button.onMouseEnter({});
    button.onMouseLeave({});
    assert.deepEqual(played, ['start', 'stop']);
    hold(null);
    assert.doesNotThrow(() => button.onMouseEnter({}));
});
