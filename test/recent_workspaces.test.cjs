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
        assert.equal(name, '../../../../packages/sdk/src/icons/animated/named');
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
    assert.ok(nodes.includes('No recent workspaces. Click Open Folder to start.'));
    assert.ok(!nodes.some(node => node?.props?.onClick));
});
