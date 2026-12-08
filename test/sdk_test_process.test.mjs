import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { testProcess } from './sdk_test_process.mjs';

test('test-command failure retains its error output', async t => {
    const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'cluaiz-sdk-process-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const log = path.join(root, 'failure.log');
    await assert.rejects(testProcess(process.execPath, ['-e', "console.error('controlled rejection');process.exit(7)"], { cwd: root, env: process.env, log }));
    assert.match(await fs.readFile(log, 'utf8'), /controlled rejection/);
});

test('timeout stops the owned parent and its running child', async t => {
    const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'cluaiz-sdk-process-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const log = path.join(root, 'timeout.log');
    const source = "const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});console.log(JSON.stringify({parent:process.pid,child:c.pid}));setInterval(()=>{},1000);";
    await assert.rejects(testProcess(process.execPath, ['-e', source], { cwd: root, env: process.env, log, timeout: 2000 }));
    const output = await fs.readFile(log, 'utf8');
    assert.match(output, /timed out/);
    const ids = JSON.parse(output.split('\n')[0]);
    for (const pid of [ids.parent, ids.child]) {
        // POSIX children can briefly remain zombies until their adopter reaps them.
        let live = true;
        for (let attempt = 0; attempt < 30 && live; attempt++) {
            try { process.kill(pid, 0); await new Promise(resolve => setTimeout(resolve, 100)); }
            catch (error) { assert.equal(error.code, 'ESRCH'); live = false; }
        }
        assert.equal(live, false, `Owned test process ${pid} still exists`);
    }
});

test('an already exited parent does not leave its piped child running', async t => {
    const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'cluaiz-sdk-process-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const log = path.join(root, 'early-exit.log');
    const source = "const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:['ignore','inherit','inherit']});console.log(JSON.stringify({child:c.pid}));process.exit(7);";
    await assert.rejects(testProcess(process.execPath, ['-e', source], { cwd: root, env: process.env, log, timeout: 20000 }));
    const { child } = JSON.parse((await fs.readFile(log, 'utf8')).split('\n')[0]);
    let live = true;
    for (let attempt = 0; attempt < 30 && live; attempt++) {
        try { process.kill(child, 0); await new Promise(resolve => setTimeout(resolve, 100)); }
        catch (error) { assert.equal(error.code, 'ESRCH'); live = false; }
    }
    assert.equal(live, false, 'Owned descendant survived the early parent exit');
});

test('output overflow is bounded and stops its owned child', async t => {
    const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'cluaiz-sdk-process-'));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const log = path.join(root, 'overflow.log');
    const source = "const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:['ignore','inherit','inherit']});console.log(JSON.stringify({child:c.pid}));process.stdout.write('x'.repeat(9*1024*1024),()=>process.exit(7));";
    await assert.rejects(testProcess(process.execPath, ['-e', source], { cwd: root, env: process.env, log, timeout: 20000 }));
    const output = await fs.readFile(log, 'utf8');
    assert.match(output, /output exceeded/);
    assert.ok(Buffer.byteLength(output) < 8 * 1024 * 1024 + 256);
    const { child } = JSON.parse(output.split('\n')[0]);
    let live = true;
    for (let attempt = 0; attempt < 30 && live; attempt++) {
        try { process.kill(child, 0); await new Promise(resolve => setTimeout(resolve, 100)); }
        catch (error) { assert.equal(error.code, 'ESRCH'); live = false; }
    }
    assert.equal(live, false, 'Owned descendant survived bounded output failure');
});
