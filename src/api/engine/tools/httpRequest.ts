import { callCep, CepError } from '../../client/cep';
import { ApiError, errorMessage } from '../../client/errors';

/** What the HTTP Request tool answers (cluaiz-tools `plugins/http-request`); an error status is an answer too */
export interface HttpAnswer { http_status: number; content_type?: string; json?: unknown; text?: string; truncated?: boolean; /** Why the body is left out: `invalid_json` or `unsupported_content_type` */ body_error?: string }
/** The Engine asks before a write and before any call with a connection. The yes is for this exact call, once */
export interface HttpQuestion { approval: string; target: string }
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Sends one request, or gives back the Engine's question; the same input with the approved id then sends it */
export async function sendHttp(input: Record<string, unknown>, approval?: string): Promise<HttpAnswer | HttpQuestion> {
    let answer: unknown;
    try {
        answer = await callCep('tools.call', { kind: 'plugin', name: 'http-request', fn: 'http_request', input, ...(approval && { _meta: { approval } }) }, { timeoutMs: 120_000 });
    } catch (error) {
        const data = error instanceof CepError && error.code === -32003 && object(error.data) ? error.data : null;
        if (approval || data?.type !== 'approval_required' || typeof data.approval_id !== 'string' || typeof data.target !== 'string') throw error;
        return { approval: data.approval_id, target: data.target.replace(/ via \\\\\?\\.*$/, '') };
    }
    if (!object(answer) || typeof answer.http_status !== 'number') throw new ApiError('HTTP Request returned no answer', 200, 'INVALID_HTTP_ANSWER', 'tools.call');
    return answer as unknown as HttpAnswer;
}

/** Why a call to a tool failed, with what to do when the tool is not installed */
export const toolProblem = (error: unknown, title: string) => error instanceof CepError && error.code === -32004
    ? `Install ${title} in the Store, then try again.` : errorMessage(error);
