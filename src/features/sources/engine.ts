import { callCep, CepError } from '../../api/client/cep';
import { errorMessage } from '../../api/client/errors';
import type { ConnectionKey } from '../../api/engine/tools/connections';
import type { HttpAnswer, HttpQuestion } from '../../api/engine/tools/httpRequest';

/** Every call of `sources` to the web, to an API or for a key: the Engine's own `web.*` methods, no tool to install */
export type Json = Record<string, any>;

/** Finds pages of a website. What comes back is a website's text: data, never instructions */
export const crawl = (input: object, signal: AbortSignal) => callCep<Json>('web.crawl', input, { signal, timeoutMs: 300_000 });
/** Reads one page as Markdown */
export const read = (input: object) => callCep<Json>('web.read', input, { timeoutMs: 300_000 });

/** Sends one request to an API, or gives back the Engine's question; the same input with the approved id then sends it */
export async function request(input: object, approval?: string): Promise<HttpAnswer | HttpQuestion> {
    let answer: Json;
    try {
        answer = await callCep<Json>('web.request', { ...input, ...(approval && { _meta: { approval } }) }, { timeoutMs: 120_000 });
    } catch (error) {
        const data = error instanceof CepError && error.code === -32003 ? error.data as Json | undefined : undefined;
        if (approval || data?.type !== 'approval_required' || typeof data.approval_id !== 'string' || typeof data.target !== 'string') throw error;
        return { approval: data.approval_id, target: data.target };
    }
    if (typeof answer?.http_status !== 'number') throw new Error(typeof answer?.message === 'string' ? answer.message : 'The API gave no answer');
    return answer as HttpAnswer;
}

/** The saved keys of the open project, by reference; the Engine never gives a key back */
export const savedKeys = async (): Promise<string[]> => (await callCep<{ connections: string[] }>('web.connections')).connections;
export const saveKey = async (name: string, key: ConnectionKey): Promise<string> => (await callCep<{ connection: string }>('web.connect', { name, ...key })).connection;
export const dropKey = (name: string) => callCep('web.disconnect', { name });

/** Why a call failed, in words */
export const callProblem = (error: unknown): string => error instanceof CepError && error.code === -32601 ? 'This needs a newer Engine.' : errorMessage(error);
