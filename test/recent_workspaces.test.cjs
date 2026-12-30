const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const path = require('node:path').join(__dirname, '../src/features/workspace/components/RecentWorkspaces.tsx');
const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const exportsObject = {};
const jsx = (type, props) => ({ type, props });
vm.runInNewContext(source, {
    exports: exportsObject,
    require(name) {
        if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
        assert.equal(name, '@cluaiz/ui/icon');
        return { Loader2: 'spinner' };
    },
});

function flatten(value) {
    if (Array.isArray(value)) return value.flatMap(flatten);
    if (value && typeof value === 'object') return [value, ...flatten(value.props.children)];
    return [value];
}

test('recent workspaces show the selected pending path and open the clicked workspace', () => {
    const opened = [];
    const nodes = flatten(exportsObject.RecentWorkspaces({
        workspaces: [{ id: 'a', path: '/a', name: 'Alpha' }, { id: 'b', path: '/b', name: 'Beta' }],
        openingPath: '/a',
        onOpen: (...args) => opened.push(args),
    }));
    const rows = nodes.filter(node => node?.props?.onClick);
    assert.equal(rows.length, 2);
    assert.ok(flatten(rows[0]).includes('Loading...'));
    assert.ok(!flatten(rows[1]).includes('Loading...'));
    rows[1].props.onClick();
    assert.deepEqual(opened, [['b', '/b']]);
});

test('an empty recent list shows the folder prompt and no row actions', () => {
    const nodes = flatten(exportsObject.RecentWorkspaces({
        workspaces: [], openingPath: null, onOpen: () => assert.fail('Unexpected open'),
    }));
    assert.ok(nodes.includes('Recent Projects'));
    assert.ok(nodes.includes('No recent projects. Click Open Folder to start.'));
    assert.ok(!nodes.some(node => node?.props?.onClick));
});

test('keyboard opens the exact project when two folders share a name', () => {
    const opened = [];
    const nodes = flatten(exportsObject.RecentWorkspaces({
        workspaces: [{ id: 'a', path: '/a/pdf', name: 'pdf' }, { id: 'b', path: '/b/pdf', name: 'pdf' }],
        openingPath: null, onOpen: (...args) => opened.push(args),
    }));
    const rows = nodes.filter(node => node?.props?.role === 'button');
    assert.equal(rows.length, 2);
    let prevented = 0;
    for (const [row, key] of [[1, 'Enter'], [0, ' '], [1, 'Tab']]) {
        assert.equal(rows[row].props.tabIndex, 0);
        rows[row].props.onKeyDown({ key, preventDefault() { prevented++; } });
    }
    assert.equal(prevented, 2);
    assert.deepEqual(opened, [['b', '/b/pdf'], ['a', '/a/pdf']]);
});
