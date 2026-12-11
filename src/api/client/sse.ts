import { ApiError, retryAfterSeconds } from './errors';
import { http } from './http';
import { engineFetch } from './transport';
import { callCep } from './cep';

export interface SseOptions {
  authToken?: string;
  onToken?: (token: string) => void;
  onReasoning?: (reasoning: string) => void;
  onEvent?: (rawEvent: unknown) => void;
  onDone?: () => void;
  onError?: (error: ApiError) => void;
  onBusyRetry?: (message: string) => void;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface SseChunkDelta {
  content?: string;
  reasoning_content?: string;
  role?: string;
}

export interface SseChoice {
  index: number;
  delta: SseChunkDelta;
  finish_reason: string | null;
}

export interface SseCompletionChunk {
  id?: string;
  choices?: SseChoice[];
  created?: number;
  model?: string;
  [key: string]: unknown;
}

function waitForRetry(seconds: number, signal?: AbortSignal) {
  return new Promise<void>(resolve => {
    if (signal?.aborted) return resolve();
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, seconds * 1000);
    signal?.addEventListener('abort', finish, { once: true });
  });
}

/**
 * Robust SSE Stream Reader for Cluaiz Engine completions
 */
export async function streamSse(
  path: string,
  body: unknown,
  options: SseOptions = {}
): Promise<void> {
  const baseUrl = http.getBaseUrl();
  const url = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream',
    ...(options.headers || {}),
  };

  if (options.authToken !== undefined && (!options.authToken.trim() || /[\r\n]/.test(options.authToken))) throw new ApiError('Invalid scoped Engine credential', 400, 'INVALID_CREDENTIAL');
  const token = options.authToken ?? http.getToken();
  if (token) {
    headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await engineFetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: options.signal,
    }, options.authToken);
  } catch (err: unknown) {
    const isAbort = (err as Error)?.name === 'AbortError';
    if (isAbort) {
      options.onDone?.();
      return;
    }
    const apiErr = new ApiError(
      isAbort ? 'Chat stream cancelled by user' : `Failed to connect to stream: ${(err as Error)?.message || String(err)}`,
      0,
      isAbort ? 'CANCELLED' : 'OFFLINE',
      url
    );
    options.onError?.(apiErr);
    throw apiErr;
  }

  if (!response.ok) {
    let errorMsg = `Stream failed with status ${response.status}: ${response.statusText}`;
    let busy = false;
    try {
      const errJson = await response.json();
      busy = response.status === 429 && errJson?.error?.code === 'busy';
      if (errJson?.message) errorMsg = errJson.message;
      else if (errJson?.error) errorMsg = typeof errJson.error === 'string' ? errJson.error : (errJson.error.message || JSON.stringify(errJson.error));
    } catch {
      // Non-JSON response
    }
    if (busy) {
      const header = response.headers.get('Retry-After');
      let seconds = header && /^\d+$/.test(header) && Number.isSafeInteger(Number(header)) ? Number(header) : undefined;
      if (seconds === undefined && !header && !options.signal?.aborted && options.authToken === undefined) {
        // Older Engines send this header without exposing it to cross-origin browser clients.
        // The admission handler derives the same value from the saved queue timeout.
        try {
          const { serving } = await callCep<{ serving: { queue_timeout_seconds: number } }>(
            'config.get', { section: 'serving' }, { signal: options.signal },
          );
          if (Number.isFinite(serving.queue_timeout_seconds)) seconds = Math.max(1, Math.min(60, serving.queue_timeout_seconds));
        } catch { /* The Engine busy response remains the primary error. */ }
      }
      errorMsg = seconds === undefined ? 'Busy, retry later' : `Busy, retry in ${seconds} s`;
      if (options.authToken === undefined && options.onBusyRetry && seconds !== undefined && seconds <= 2_147_483 && !options.signal?.aborted) {
        options.onBusyRetry(errorMsg);
        await waitForRetry(seconds, options.signal);
        if (options.signal?.aborted) { options.onDone?.(); return; }
        if (http.getBaseUrl() === baseUrl && http.getToken() === token) {
          return streamSse(path, body, { ...options, onBusyRetry: undefined });
        }
      }
    }
    const apiErr = new ApiError(errorMsg, response.status, busy ? 'busy' : response.statusText, url, undefined,
      response.status === 429 ? retryAfterSeconds(response.headers.get('Retry-After')) : undefined);
    options.onError?.(apiErr);
    throw apiErr;
  }

  if (!response.body) {
    const apiErr = new ApiError('Response body is null', response.status, 'EMPTY_BODY', url);
    options.onError?.(apiErr);
    throw apiErr;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // Keep incomplete trailing fragment in buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;

        const dataStr = trimmed.slice(5).trim();
        if (dataStr === '[DONE]') {
          return;
        }

        let parsed: SseCompletionChunk;
        try {
          parsed = JSON.parse(dataStr) as SseCompletionChunk;
        } catch {
          // If raw text chunk rather than JSON
          if (options.onToken) {
            options.onToken(dataStr);
          }
          continue;
        }
        options.onEvent?.(parsed);
        const delta = parsed.choices?.[0]?.delta;
        if (delta?.reasoning_content) options.onReasoning?.(delta.reasoning_content);
        if (delta?.content) options.onToken?.(delta.content);
      }
    }
    throw new Error('Engine stream ended before [DONE]');
  } catch (readErr: unknown) {
    if ((readErr as Error)?.name === 'AbortError') {
      return;
    }
    const apiErr = new ApiError(
      `Stream read error: ${(readErr as Error)?.message || String(readErr)}`,
      0,
      'STREAM_ERROR',
      url
    );
    options.onError?.(apiErr);
    throw apiErr;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
    options.onDone?.();
  }
}
