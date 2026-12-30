import { useCallback, useEffect, useRef, useState } from 'react';
import { terminalKeyboard, startTerminal, stopTerminal, ticket, watchTerminal } from './terminalTasks';
import { allowShell, shellIsOff } from './terminalShell';
import { CepError } from '../../../api/client/cep';
import { useSystemStore } from '../../../api/engine/system/system.store';
import { usePermissionStore } from '../../../api/engine/permission/permission.store';
import { commandApproval } from '../../../api/engine/system/execution';
import { ApiError, errorMessage } from '../../../api/client/errors';
import type { CommandApproval } from '../../../api/engine/system/system.types';

interface Job {
    input?: (data: string) => void;
    id?: string; scope: string; controller: AbortController; approval?: CommandApproval; deciding: boolean;
    answer?: (id: string) => void; refuse?: (error: Error) => void;
}

/** Observe one command. Only an explicit acknowledged approval retries its exact payload once. */
export function useTerminalExecution(scope: string, key: string) {
    const current = useRef(scope); current.current = scope;
    const job = useRef<Job | null>(null);
    const [approval, setApproval] = useState<CommandApproval | null>(null);
    const [deciding, setDeciding] = useState(false);
    const [error, setError] = useState('');
    const [shellOff, setShellOff] = useState(false);
    const alive = (run: Job) => job.current === run && run.scope === current.current && !run.controller.signal.aborted;
    useEffect(() => {
        current.current = scope;
        setApproval(null); setDeciding(false); setError(''); setShellOff(false);
        return () => {
            const run = job.current;
            if (run) {
                run.controller.abort();
                run.refuse?.(new ApiError('Command observation ended; an already running process may continue', 409, 'COMMAND_OBSERVATION_ENDED'));
            }
            job.current = null;
        };
    }, [scope]);

    const execute = useCallback(async (command: string | null, write: (s: string) => void) => {
        if (job.current) throw new ApiError('A command is already pending', 409, 'COMMAND_BUSY');
        const run: Job = { scope, controller: new AbortController(), deciding: false };
        job.current = run; setError('');
        const request = async (approvalId?: string) => {
            let receipt;
            try {
                receipt = command === null ? ticket(key) : await startTerminal(key, command, approvalId);
            } catch (err) {
                // Old Engines reject the extra field before dispatch. Never replay a lost response.
                if (command && err instanceof CepError && err.code === -32602 && /unknown field .background/.test(err.message)) {
                    return useSystemStore.getState().executeCommand(command, undefined, { signal: run.controller.signal, approvalId });
                }
                throw err;
            }
            if (!receipt) throw Error('Terminal receipt not found.');
            run.id = receipt.id;
            const keyboard = terminalKeyboard(receipt.id, run.controller.signal, () => {
                if (alive(run)) setError('Input paused to prevent a partial command. Check the prompt and reopen the terminal, or stop the command.');
            });
            return watchTerminal(key, receipt, run.controller.signal, write, online => {
                run.input = online ? keyboard : undefined;
            });
        };
        try {
            try { return await request(); }
            catch (failure) {
                if (alive(run) && shellIsOff(failure)) { setShellOff(true); throw Error('Not run: command lines are switched off in the Engine.'); }
                const asked = commandApproval(failure);
                if (!asked || !alive(run)) throw failure;
                run.approval = asked;
                const id = await new Promise<string>((resolve, reject) => {
                    run.answer = resolve; run.refuse = reject; setApproval(asked);
                });
                if (!alive(run)) throw new ApiError('Command observation ended', 409, 'COMMAND_OBSERVATION_ENDED');
                // No loop: a second approval request or unknown transport outcome is never replayed automatically.
                return await request(id);
            }
        } finally {
            run.controller.abort();
            if (job.current === run) { job.current = null; setApproval(null); setDeciding(false); }
        }
    }, [scope, key]);

    const stop = async () => {
        const run = job.current;
        if (!run?.id || !alive(run)) return;
        try { await stopTerminal(run.id, run.controller.signal); }
        catch (failure) { if (alive(run)) setError(errorMessage(failure)); }
    };

    const decide = async (approved: boolean) => {
        const run = job.current;
        if (!run?.approval || !alive(run) || run.deciding) return;
        run.deciding = true; setDeciding(true); setError('');
        try {
            const permissions = usePermissionStore.getState();
            if (approved) await permissions.approvePermission(run.approval.id);
            else await permissions.rejectPermission(run.approval.id);
            if (!alive(run)) return;
            setApproval(null);
            if (approved) run.answer?.(run.approval.id);
            else run.refuse?.(new ApiError('Command rejected; it was not executed', 403, 'COMMAND_REJECTED'));
        } catch (failure) { if (alive(run)) setError(errorMessage(failure)); }
        finally { if (alive(run)) { run.deciding = false; setDeciding(false); } }
    };
    const allow = async () => {
        if (deciding) return;
        setDeciding(true); setError('');
        try { await allowShell(); if (current.current === scope) setShellOff(false); }
        catch (failure) { if (current.current === scope) setError(errorMessage(failure)); }
        finally { setDeciding(false); }
    };
    const keyboard = () => {
        const run = job.current;
        return run && alive(run) ? run.input : undefined;
    };
    return { execute, keyboard, stop, approval, deciding, error, decide, shellOff, allow };
}
