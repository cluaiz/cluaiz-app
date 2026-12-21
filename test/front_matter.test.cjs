const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require(require.resolve('typescript', { paths: [path.join(__dirname, '../app')] }));

function load() {
    const file = path.join(__dirname, '../src/features/notebook/editor/frontMatter.ts');
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports });
    return exports;
}
const { splitFrontMatter, joinFrontMatter, frontMatterFields, setFrontMatterField } = load();
const fields = front => Array.from(frontMatterFields(front), ({ key, value }) => `${key}=${value}`);

test('a file without front matter is all body, also when it starts with a rule line', () => {
    assert.equal(splitFrontMatter('# Title\n\nText').front, null);
    assert.equal(splitFrontMatter('---\nnot closed').front, null);
    assert.equal(joinFrontMatter(null, '# Title\n'), '# Title\n');
});

test('split and join keep the block and the body', () => {
    const text = '---\nname: release\ndescription: Cut a release\n---\n\n# Release\n\n---\n\nEnd\n';
    const { front, body } = splitFrontMatter(text);
    assert.equal(front, 'name: release\ndescription: Cut a release');
    assert.equal(joinFrontMatter(front, body), text);
});

test('only one-line text fields are offered; lists, blocks and comments stay as written', () => {
    const front = 'trigger: glob\nglobs:\n  - "*.ts"\ntags: [a, b]\nnote: |\n  long\ntitle: "a: b"\nold: \'it\'\'s\'\nx: y # why\nempty:';
    assert.deepEqual(fields(front), ['trigger=glob', 'title=a: b', "old=it's", 'empty=']);
    assert.equal(setFrontMatterField(front, 'trigger', 'manual'), front.replace('trigger: glob', 'trigger: manual'));
});

test('a value is quoted only when YAML needs it, and reads back the same', () => {
    assert.equal(setFrontMatterField('description:', 'description', 'Short answers'), 'description: Short answers');
    for (const value of ['a: b', '# not a comment', 'yes', '12', '- item', 'x #y', '*bold*', 'say "hi": now', 'ends ']) {
        const front = setFrontMatterField('description:', 'description', value);
        assert.deepEqual(fields(front), [`description=${value}`], front);
        assert.match(front, /^description: "/);
    }
});

test('a missing field is added at the end and an emptied one keeps its line', () => {
    assert.equal(setFrontMatterField('trigger: glob', 'globs', 'src/a.ts, src/b.ts'), 'trigger: glob\nglobs: src/a.ts, src/b.ts');
    assert.equal(setFrontMatterField('', 'name', 'x'), 'name: x');
    assert.equal(setFrontMatterField('name: x', 'name', ''), 'name:');
});
