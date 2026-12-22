import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { EXTENSION_PACKS, extensionCreateSteps } from '../packages/extension-devkit/src/createSteps';
import { scaffold } from '../packages/extension-devkit/src/scaffold.mjs';

const root = process.cwd();

test('the shown create steps name the tarballs npm pack writes', () => {
    const npm = process.env.npm_execpath;
    for (const [key, workspace] of [['sdk', '@cluaiz/extension-sdk'], ['connect', '@cluaiz/connect'], ['ui', '@cluaiz/ui']] as const) {
        const args = ['pack', '--workspace', workspace, '--dry-run', '--json', '--ignore-scripts'];
        const out = npm ? execFileSync(process.execPath, [npm, ...args], { cwd: root, encoding: 'utf8' })
            : execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
        assert.equal(JSON.parse(out)[0].filename, EXTENSION_PACKS[key]);
    }
});

test('the shown create line scaffolds a project that declares the three packed packages', async t => {
    const steps = extensionCreateSteps('notes', 'author.notes').split('\n');
    assert.ok(steps.every(line => !line.startsWith('npx ')), 'no npx step: the CLI bin is not on npm');
    assert.ok(steps.includes('npm run build:extensions'));
    assert.ok(steps.some(line => line.startsWith('npm pack ') && ['@cluaiz/extension-sdk', '@cluaiz/connect', '@cluaiz/ui']
        .every(name => line.includes(`--workspace ${name}`)) && line.includes('--pack-destination ../packs')));
    const create = steps.find(line => line.startsWith('node packages/extension-devkit/src/cli.mjs create '))!;
    assert.ok(create);
    await fs.access(path.join(root, 'packages/extension-devkit/src/cli.mjs'));
    // Run the same options against fixture tarballs at the named paths
    const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'cluaiz-create-steps-'));
    t.after(() => fs.rm(temporary, { recursive: true, force: true }));
    const tokens = create.split(' ');
    const flag = (name: string) => tokens[tokens.indexOf(`--${name}`) + 1];
    await fs.mkdir(path.join(temporary, 'packs'));
    for (const name of ['sdk', 'connect', 'ui']) {
        assert.ok(flag(name).startsWith('../packs/'));
        await fs.writeFile(path.join(temporary, 'packs', path.basename(flag(name))), 'fixture');
    }
    const checkout = path.join(temporary, 'cluaiz-app');
    await fs.mkdir(checkout);
    const at = (value: string) => path.resolve(checkout, value);
    assert.equal(tokens[2], 'create');
    await scaffold(at(tokens[3]), { id: flag('id'), sdk: at(flag('sdk')), connect: at(flag('connect')), ui: at(flag('ui')) });
    const pkg = JSON.parse(await fs.readFile(path.join(temporary, 'notes/package.json'), 'utf8'));
    assert.equal(pkg.app.id, 'author.notes');
    assert.deepEqual(Object.keys(pkg.dependencies).filter(name => name.startsWith('@cluaiz/')).sort(),
        ['@cluaiz/connect', '@cluaiz/extension-sdk', '@cluaiz/ui']);
    assert.equal(steps[steps.indexOf(create) + 1], 'cd ../notes');
    // The folder step succeeds again when ../packs already exists
    const folderStep = steps.find(line => line.includes('mkdirSync'))!;
    assert.ok(folderStep && !steps.some(line => line.startsWith('mkdir ')));
    const script = folderStep.slice(folderStep.indexOf('"') + 1, folderStep.lastIndexOf('"'));
    for (let run = 0; run < 2; run++) execFileSync(process.execPath, ['-e', script], { cwd: checkout });
    assert.ok((await fs.stat(path.join(temporary, 'packs'))).isDirectory());
});
