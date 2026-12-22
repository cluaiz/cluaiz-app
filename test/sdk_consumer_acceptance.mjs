import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import { testProcess } from './sdk_test_process.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.env.npm_execpath;
if (!npm || !path.isAbsolute(npm)) throw Error('Run through npm run test:sdk-consumer.');
if (process.argv.slice(2).some(arg => arg !== '--browser')) throw Error('Only --browser is supported.');
const output = path.join(root, 'node_modules/.cache/cluaiz-tests/sdk-consumer', randomUUID());
await fs.mkdir(output, { recursive: true });
const parent = await fs.realpath(os.tmpdir());
const work = await fs.mkdtemp(path.join(parent, 'cluaiz-sdk-consumer-'));
// Existing artifact runners are executables, not importable helpers. Keep their
// Node/npm invocation strategy without importing App source into the consumer.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_/i.test(key) && key !== 'INIT_CWD'));
if (process.platform === 'win32') {
    for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
    env.Path = [path.dirname(process.execPath), path.join(process.env.SystemRoot, 'System32'), process.env.SystemRoot].join(path.delimiter);
}
async function command(binary, args, cwd, label, childEnv = env, timeout = 180000) {
    return testProcess(binary, args, { cwd, env: childEnv, log: path.join(output, `${label}.log`), timeout });
}
const npmRun = (args, cwd, label) => command(process.execPath, [npm, ...args], cwd, label);
const title = 'SDK package acceptance';
try {
    const packs = {};
    for (const name of ['extension-sdk', 'connect', 'ui']) {
        const packed = JSON.parse(await npmRun(['pack', path.join(root, 'packages', name), '--ignore-scripts', '--json', '--pack-destination', work], root, `pack-${name}`));
        assert.equal(packed.length, 1);
        assert.equal(packed[0].filename, path.basename(packed[0].filename));
        packs[name] = path.join(work, packed[0].filename);
        assert.ok(packed[0].files.some(file => file.path === 'LICENSE'));
        assert.ok(!packed[0].files.some(file => file.path.includes('node_modules/') || file.path.endsWith('.env')));
        await fs.copyFile(packs[name], path.join(output, packed[0].filename));
    }
    const bootstrap = path.join(work, 'tools');
    await fs.mkdir(bootstrap);
    await fs.writeFile(path.join(bootstrap, 'package.json'), JSON.stringify({ name: 'sdk-author-tools', private: true,
        dependencies: { '@cluaiz/extension-sdk': 'file:' + packs['extension-sdk'].replaceAll(path.sep, '/') } }));
    await npmRun(['install', '--prefer-offline', '--no-audit', '--no-fund'], bootstrap, 'install-tools');
    const project = path.join(work, 'project');
    await npmRun(['exec', '--offline', '--', 'cluaiz-extension', 'create', project, '--id', 'fixture.sdk-consumer',
        '--name', title, '--sdk', packs['extension-sdk'], '--connect', packs.connect, '--ui', packs.ui], bootstrap, 'create');
    const original = await fs.readFile(path.join(project, 'package.json'));
    await npmRun(['install', '--prefer-offline', '--no-audit', '--no-fund'], project, 'install-consumer');
    assert.deepEqual(await fs.readFile(path.join(project, 'package.json')), original);
    for (const name of ['extension-sdk', 'connect', 'ui']) {
        const installed = await fs.realpath(path.join(project, 'node_modules/@cluaiz', name));
        assert.ok(installed.startsWith((await fs.realpath(project)) + path.sep));
        // The generated project installs the same version that this repository builds.
        const source = JSON.parse(await fs.readFile(path.join(root, 'packages', name, 'package.json'), 'utf8')).version;
        assert.equal(JSON.parse(await fs.readFile(path.join(installed, 'package.json'), 'utf8')).version, source);
    }
    assert.match(await fs.readFile(path.join(project, 'src/main.tsx'), 'utf8'), /from '@cluaiz\/connect'/);
    for (const name of ['extension-devkit']) {
        await assert.rejects(fs.stat(path.join(project, 'node_modules/@cluaiz', name)), { code: 'ENOENT' });
    }
    await npmRun(['exec', '--offline', '--', 'tsc', '--noEmit', '--skipLibCheck', 'false'], project, 'strict-types');
    for (const task of ['check', 'build', 'pack']) await npmRun(['run', task], project, task);
    const artifacts = (await fs.readdir(path.join(project, 'artifacts'))).filter(name => name.endsWith('.tgz'));
    assert.equal(artifacts.length, 1);
    const artifact = path.join(project, 'artifacts', artifacts[0]);
    const document = await fs.readFile(path.join(project, 'dist/index.html'), 'utf8');
    assert.match(document, /src="data:text\/javascript;base64,/);
    assert.doesNotMatch(document, /src="\.\/assets\//);
    await command(process.execPath, ['--input-type=module', '-e',
        "import {cluaiz} from '@cluaiz/connect'; let denied=false; try { await cluaiz.connect(); } catch { denied=true; } if (!denied) throw Error('Standalone connection unexpectedly succeeded');"], project, 'no-endpoint');
    await fs.copyFile(artifact, path.join(output, artifacts[0]));
    const receipt = { project, artifact, title, output };
    const receiptPath = path.join(output, 'receipt.json');
    await fs.writeFile(receiptPath, JSON.stringify(receipt));
    const result = { passed: true, platform: process.platform, arch: process.arch, node: process.version,
        generatedDependenciesUnmodified: true, privatePackagesAbsent: true, strictTypes: true, build: true, pack: true,
        standaloneEndpointDenied: true, artifact: artifacts[0], sha256: createHash('sha256').update(await fs.readFile(artifact)).digest('hex'), browser: false };
    if (process.argv.includes('--browser')) {
        const browserEnv = { ...process.env, SDK_TEST_NODE: process.execPath };
        await command(process.env.SDK_TEST_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
            [path.join(root, 'test/sdk_consumer_browser.py'), receiptPath], root, 'browser', browserEnv, 900000);
        assert.equal(JSON.parse(await fs.readFile(path.join(output, 'browser-result.json'), 'utf8')).passed, true);
        result.browser = true;
    }
    await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ ...result, evidence: output }, null, 2));
} finally {
    const actual = await fs.realpath(work);
    if (path.dirname(actual) !== parent || !path.basename(actual).startsWith('cluaiz-sdk-consumer-')) throw Error('Refusing cleanup outside owned test directory.');
    await fs.rm(actual, { recursive: true, force: true });
}
