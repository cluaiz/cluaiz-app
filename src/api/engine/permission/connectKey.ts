import { callCep, CepError } from '../../client/cep';
import { ApiError } from '../../client/errors';

/** A pasted key without the spaces, quotes or `Bearer` that came along */
export const cleanKey = (text: string) => text.trim().replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '').trim();

/** Asks the Engine with this key only; the key the App uses now stays as it is. Throws when the key does not work. */
export async function checkKey(key: string): Promise<{ owner: boolean }> {
  try {
    const me = await callCep<{ user?: { id?: string } }>('users.me', {}, { authToken: key });
    return { owner: me?.user?.id === 'u_owner' };
  } catch (error) {
    // The Engine took the key and refused only this method: a key limited to some methods works too
    if (error instanceof CepError) return { owner: false };
    throw error;
  }
}

/** Why a key could not be used, and what to do */
export function connectProblem(error: unknown, address: string): string {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : 'The key could not be checked.';
  const code = (error.details as { code?: string } | undefined)?.code;
  if (error.status === 401 && code === 'token_expired') return 'This key has expired. Rotate it in Settings > Security, or use another key.';
  if (error.status === 401) return 'The Engine does not know this key. It may be revoked or replaced, or belong to another Engine. A session token changes at every start of the Engine.';
  if (error.status === 403 && code === 'source_not_allowed') return 'This key works only on the computer that runs the Engine.';
  if (error.status === 403 && code === 'app_access_off') return 'This Engine does not let the App connect (setting auth.app_access). Its owner can turn that on with the cluaiz command.';
  if (error.status === 429) return `Too many tries. Wait ${error.retryAfterSeconds ?? 60} seconds and try again.`;
  if (error.status === 0) return `No answer from the Engine at ${address}. The key was not checked: see that the Engine runs and the address and port are right.`;
  return error.message;
}
