import fs from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

/** A bounded test command owns its process tree; no shell or global process kill. */
export function testProcess(binary, args, { cwd, env, log, timeout = 180000 }) {
    return new Promise((resolve, reject) => {
        const started = new Date().toISOString();
        const child = spawn(binary, args, { cwd, env, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
        const stdout = [], stderr = [];
        let bytes = 0, failure, cleanupFailure, stopping, exited, exitTimer;
        const windowsChildren = async () => {
            const script = "$ErrorActionPreference='Stop'; $parentId=[uint32]$env:SDK_TEST_PARENT; $start=[datetime]::Parse($env:SDK_TEST_START).ToUniversalTime(); $end=[datetime]::Parse($env:SDK_TEST_END).ToUniversalTime(); Get-CimInstance Win32_Process -Filter ('ParentProcessId = ' + $parentId) | Where-Object { $_.CreationDate.ToUniversalTime() -ge $start -and $_.CreationDate.ToUniversalTime() -le $end } | ForEach-Object { & taskkill.exe /PID ([string]$_.ProcessId) /T /F | Out-Null }";
            await execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
                windowsHide: true, timeout: 15000,
                env: { ...process.env, SDK_TEST_PARENT: String(child.pid), SDK_TEST_START: started, SDK_TEST_END: exited },
            });
        };
        function stop(error, rootExited = false) {
            failure ??= error;
            if (stopping || !child.pid) return;
            stopping = (async () => {
                // Kill the tree while its root is still alive on Windows.
                if (process.platform === 'win32' && !rootExited) {
                    try { await execute('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 10000 }); }
                    catch (error) { if (exited) await windowsChildren(); else throw error; }
                } else if (process.platform === 'win32') {
                    // The root can exit before its piped descendants. Admit only its
                    // direct children created during this command's measured lifetime.
                    await windowsChildren();
                }
                else { try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; } }
            })();
            stopping.catch(error => {
                cleanupFailure = error;
                // A surviving descendant can hold the inherited pipes open even
                // after the cleanup command fails. Let close publish the failure.
                child.stdout.destroy();
                child.stderr.destroy();
                if (!exited) child.kill();
            });
        }
        function capture(target, chunk) {
            bytes += chunk.length;
            if (bytes <= 8 * 1024 * 1024) target.push(chunk);
            else stop(Error('Test command output exceeded 8 MiB.'));
        }
        child.stdout.on('data', chunk => capture(stdout, chunk));
        child.stderr.on('data', chunk => capture(stderr, chunk));
        child.on('error', error => { failure = error; });
        child.on('exit', code => {
            exited = new Date().toISOString();
            if (code !== 0) stop(Error(`Test command exited with ${code}.`), true);
            else if (process.platform !== 'win32') stop(undefined, true);
            else exitTimer = setTimeout(() => stop(Error('Test command left output pipes open after exit.'), true), 200);
        });
        const timer = setTimeout(() => stop(Error('Test command timed out.')), timeout);
        child.on('close', async code => {
            clearTimeout(timer);
            clearTimeout(exitTimer);
            try {
                try { await stopping; } catch (error) { cleanupFailure = error; }
                // exit/timeout already starts the owned group cleanup. Killing its
                // numeric id again after close can target a retired group on macOS.
                const text = Buffer.concat(stdout).toString();
                const diagnostic = error => error ? '\n' + JSON.stringify({ message: error.message, code: error.code, syscall: error.syscall }) : '';
                await fs.writeFile(log, text + Buffer.concat(stderr).toString() + diagnostic(failure) + diagnostic(cleanupFailure));
                if (failure || cleanupFailure || code !== 0) throw Error(`Test command failed (${code}); see ${log}`, { cause: failure ?? cleanupFailure });
                resolve(text);
            } catch (error) { reject(error); }
        });
    });
}
