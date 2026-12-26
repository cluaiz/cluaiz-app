const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function card(readOnly, { more = {}, state } = {}) {
    const calls = [];
    const hooks = { useState: value => [state && value === false ? state : value, () => {}], useRef: () => ({ current: null }), useEffect: () => {} };
    const jsx = (type, props) => ({ type, props });
    const parts = { HoldButton: 'hold', Input: 'input', ChatRibbon: 'ribbon', useScrollReveal: () => ({}) };
    const icons = new Proxy({}, { get: (_, key) => key });
    const imports = {
        react: hooks,
        'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
        'framer-motion': { motion: { div: 'motion' }, useMotionValue: () => ({ get: () => 0 }), animate: () => {} },
        '../hooks/useScrollReveal': parts, '../button': parts, '../input': parts, '../display/ChatRibbon': parts,
        '../icon/lucide': icons, '@cluaiz/ui/icon': icons,
    };
    // The card of the App with the row of the SDK that it draws
    const load = file => {
        const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
        const exports = {};
        vm.runInNewContext(code, { exports, require: name => {
            assert.ok(name in imports, name); return imports[name];
        } });
        return exports;
    };
    const rows = imports['@cluaiz/ui/chat'] = load('packages/ui/src/chat/ChatSwipeRow.tsx');
    const exports = load('src/components/layout/SwipeableChatCard.tsx');
    const tree = exports.SwipeableChatCard({ readOnly, chat: { id: 'chat', name: 'Chat' },
        selectedIds: new Set(), selectMode: false, isSelected: false, isStreaming: false,
        onTogglePin: () => calls.push('pin'), onToggleArchive: () => calls.push('archive'),
        onDeleteChat: () => calls.push('delete'), onSelectChat: () => calls.push('select'),
        onContextMenu: () => calls.push('menu'), ...more });
    const nodes = [];
    function walk(node) {
        if (!node || typeof node !== 'object') return;
        if (typeof node.type === 'function') { walk(node.type(node.props)); return; }
        nodes.push(node);
        for (const child of [node.props?.children].flat(Infinity)) walk(child);
    }
    walk(more.corner ? { type: rows.ChatSwipeRow, props: { title: 'Chat', text: '', onOpen() {}, startActions: [{ id: 'pin', label: 'Pin', icon: 'i', onAct() {} }], ...more } } : tree);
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

test('what comes on hover goes away while a row is being slid or is open to a side', () => {
    const more = { corner: { type: 'dots', props: {} }, trailing: { type: 'plus', props: {} } }, there = nodes => ['dots', 'plus'].map(type => nodes.some(node => node.type === type));
    assert.deepEqual(there(card(false, { more }).nodes), [true, true]);
    assert.deepEqual(there(card(false, { more, state: true }).nodes), [false, false]);
    // The card of the App hands its own hover slot to the same row
    const plus = { trailing: more.trailing };
    assert.deepEqual(there(card(false, { more: plus }).nodes), [false, true]);
    assert.deepEqual(there(card(false, { more: plus, state: true }).nodes), [false, false]);
});
