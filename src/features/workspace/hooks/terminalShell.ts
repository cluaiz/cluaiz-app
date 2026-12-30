import { CepError } from '../../../api/client/cep';
import { getConfig, setConfig } from '../../../api/engine/config/config.api';

/** The Engine runs no command line until its owner allows it (`exec.allow_shell`, off by default) */
export const shellIsOff = (error: unknown): boolean => error instanceof CepError && error.code === -32602 && error.message.includes('exec.allow_shell');

/** Only the machine's owner may; the Engine refuses anyone else. Whether each command asks first stays as it is. */
export async function allowShell(): Promise<void> {
    const { exec } = await getConfig('engine') as { exec?: Record<string, unknown> };
    await setConfig('engine', { exec: { ...exec, allow_shell: true } });
}
