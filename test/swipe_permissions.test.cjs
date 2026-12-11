const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function card(readOnly) {
    const calls = [];
    const hooks = { useState: value => [value, () => {}], useRef: () => ({ current: null }), useEffect: () => {} };
    const jsx = (type, props) => ({ type, props });
    const imports = {
        react: hooks,
        'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
        'framer-motion': { motion: { div: 'motion' }, useMotionValue: () => ({ get: () => 0 }), animate: () => {} },
        '../../hooks/useScrollReveal': { useScrollReveal: () => ({}) },
        '../../../packages/sdk/src/icons/animated/named': new Proxy({}, { get: (_, key) => key }),
        '../HoldButton/HoldButton': { HoldButton: 'hold' },
        '../HoldButton/dangerHold': { DANGER_HOLD: {} },
        '../ui/ChatRibbon': { ChatRibbon: 'ribbon' },
    };
    const source = fs.readFileSync('src/components/layout/SwipeableChatCard.tsx', 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, require: name => {
        assert.ok(name in imports, name); return imports[name];
    } });
    const tree = exports.SwipeableChatCard({ readOnly, chat: { id: 'chat', name: 'Chat' },
        selectedIds: new Set(), selectMode: false, isSelected: false, isStreaming: false,
        onTogglePin: () => calls.push('pin'), onToggleArchive: () => calls.push('archive'),
        onDeleteChat: () => calls.push('delete'), onSelectChat: () => calls.push('select'),
        onContextMenu: () => calls.push('menu') });
    const nodes = [];
    function walk(node) {
        if (!node || typeof node !== 'object') return;
        nodes.push(node);
        for (const child of [node.props?.children].flat(Infinity)) walk(child);
    }
    walk(tree);
    return { nodes, calls, front: nodes.find(node => 'drag' in (node.props || {})) };
}

test('viewer has no swipe action controls but can still open a chat', () => {
    const h = card(true);
    assert.equal(h.front.props.drag, false);
    assert.equal(h.nodes.filter(node => ['button', 'hold'].includes(node.type)).length, 0);
    h.front.props.onContextMenu({ preventDefault() {} });
    h.front.props.onClick({});
    assert.deepEqual(h.calls, ['select']);
});

test('member retains pin, archive and delete controls', () => {
    const h = card(false);
    assert.equal(h.front.props.drag, 'x');
    const event = { stopPropagation() {} };
    for (const node of h.nodes.filter(node => node.type === 'button')) node.props.onClick(event);
    h.nodes.find(node => node.type === 'hold').props.onHold();
    assert.deepEqual(h.calls, ['pin', 'archive', 'delete']);
});
