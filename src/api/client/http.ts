import { ApiError, retryAfterSeconds } from './errors';
import { engineFetch } from './transport';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import type { RequestOptions, AuthTokenSyncHandler } from './types';
export type { RequestOptions, AuthTokenSyncHandler };
type StopCause = 'connection' | 'cancelled' | 'timeout';
const TOKEN = 'cluaiz_api_token', TOKEN_HOST = 'cluaiz_api_token_host';
const LOCAL = 'this computer';
/** The computer an Engine address points to; every loopback name is the same one */
const computerOf = (address: string) => {
  const name = new URL(address).hostname.toLowerCase();
  return ['127.0.0.1', 'localhost', '[::1]', '0.0.0.0'].includes(name) ? LOCAL : name;
};
interface AuthSynchronization { connection: number; credential: number; handler: number; task: Promise<string | null>; }

/**
 * HTTP Transport Client
 * 
 * Strict Architecture Laws:
 * 1. ZERO hardcoded URLs or endpoint strings.
 * 2. Dynamic BaseURL resolution from connection settings.
 * 3. Dynamic Bearer token injection.
 * 4. Pluggable 401 token sync handler (injected by Auth/Permission domain).
 */
class HttpClient {
  private cachedToken: string | null = null;
  /** The computer the key was given for: a key never goes to another one */
  private tokenHost: string | null = null;
  private authTokenSyncHandler: AuthTokenSyncHandler | null = null;
  /** A key read from storage was not used in this run yet; it is checked once before other calls send it */
  private restored = false;
  private checking: Promise<void> | null = null;
  /** The credential version at which a refused key was dropped because the Engine answers without one */
  private droppedAt = -1;
  private connectionVersion = 0;
  private credentialVersion = 0;
  private handlerVersion = 0;
  private authSynchronization: AuthSynchronization | null = null;
  private readonly observations = new Set<(cause: StopCause) => void>();
  private readonly defaultTimeoutMs = 10000;

  constructor() {
    useConnectionStore.subscribe((current, previous) => {
      if (current.protocol !== previous.protocol || current.host !== previous.host || current.port !== previous.port) {
        ++this.connectionVersion;
        for (const stop of this.observations) stop('connection');
      }
    });
    // Another window of the App connected with a new key, or dropped a refused one
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('storage', event => {
      if (event.key !== null && event.key !== TOKEN) return;
      this.cachedToken = null;
      ++this.credentialVersion;
      this.tellIdentity();
    });
  }

  /**
   * Registers a domain-level token synchronization callback for 401 retries
   */
  public setAuthTokenSyncHandler(handler: AuthTokenSyncHandler | null): void {
    ++this.handlerVersion;
    this.authTokenSyncHandler = handler;
  }

  /**
   * The App starts with many calls at once. Sent with a key that stopped working, each would count as a wrong key,
   * and the Engine raises an alert or makes this address wait. So one small call goes first, and the others wait for it.
   */
  private checkRestored(): Promise<void> | null {
    if (this.checking || !this.getToken() || !this.restored) return this.checking;
    this.restored = false;
    const done = () => { this.checking = null; };
    this.checking = this.request('/v1/cep', { method: 'POST', timeoutMs: 5000,
      body: { jsonrpc: '2.0', id: 1, method: 'users.me', params: {} } }).then(done, done);
    return this.checking;
  }

  private synchronizeAuth(handler: AuthTokenSyncHandler): Promise<string | null> {
    const current = this.authSynchronization;
    if (current && current.connection === this.connectionVersion && current.credential === this.credentialVersion
      && current.handler === this.handlerVersion) return current.task;
    const synchronization = { connection: this.connectionVersion, credential: this.credentialVersion,
      handler: this.handlerVersion, task: Promise.resolve().then(() => handler()) };
    this.authSynchronization = synchronization;
    const finish = () => { if (this.authSynchronization === synchronization) this.authSynchronization = null; };
    void synchronization.task.then(finish, finish);
    return synchronization.task;
  }

  /**
   * Retrieves the stored or in-memory Bearer token
   */
  public getToken(): string | null {
    const host = computerOf(this.getBaseUrl());
    if (this.cachedToken) return this.tokenHost === host ? this.cachedToken : null;
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(TOKEN);
        if (stored && stored.trim()) {
          this.cachedToken = stored.trim();
          // A key saved before its computer was written down belongs to the Engine in use
          this.tokenHost = localStorage.getItem(TOKEN_HOST) ?? host;
          this.restored = true;
          return this.tokenHost === host ? this.cachedToken : null;
        }
      } catch {
        // Safe fallback in restricted environments
      }
    }
    return null;
  }

  /**
   * Sets or clears the active token in memory & storage
   */
  public setToken(token: string | null): void {
    ++this.credentialVersion;
    this.cachedToken = token?.trim() || null;
    this.restored = false;
    this.tokenHost = this.cachedToken && computerOf(this.getBaseUrl());
    if (typeof window !== 'undefined') {
      try {
        if (this.cachedToken && this.tokenHost) {
          localStorage.setItem(TOKEN_HOST, this.tokenHost);
          localStorage.setItem(TOKEN, this.cachedToken);
        } else {
          localStorage.removeItem(TOKEN);
          localStorage.removeItem(TOKEN_HOST);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  /**
   * Resolves the active base URL dynamically from connection configuration
   */
  public getBaseUrl(): string {
    return useConnectionStore.getState().getBaseUrl();
  }

  /** The App asks again who it is: another key, or none, can be another user */
  private tellIdentity(): void {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('engine-credential-changed'));
  }

  /** Whether the Engine runs on this computer: only then is its session token the desktop App's to send */
  public isLocalEngine(): boolean {
    return computerOf(this.getBaseUrl()) === LOCAL;
  }

  /**
   * Builds standardized request headers with Content-Type and Authorization Bearer token
   */
  public getHeaders(customHeaders: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }
    return headers;
  }

  /**
   * Core request dispatcher with timeout, token injection, and pluggable 401 retry
   */
  public async request<T = unknown>(
    path: string,
    options: RequestOptions & { method?: string; body?: unknown } = {}
  ): Promise<T> {
    const version = this.connectionVersion;
    const baseUrl = this.getBaseUrl();
    let url = /^https?:\/\//.test(path) ? path : baseUrl + (path.startsWith('/') ? path : '/' + path);
    if (options.params) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options.params)) if (value !== undefined) params.append(key, String(value));
      if (params.size) url += (url.includes('?') ? '&' : '?') + params.toString();
    }
    // Capture the payload/headers once. A 401 retry must not reserialize a mutated caller object.
    const { body: payload, params: _params, timeoutMs: _timeout, skipAuth, authToken, signal: caller, ...requestOptions } = options;
    if (authToken !== undefined && (!authToken.trim() || /[\r\n]/.test(authToken))) {
      throw new ApiError('Invalid scoped Engine credential', 400, 'INVALID_CREDENTIAL', url);
    }
    const body = payload === undefined ? undefined : JSON.stringify(payload);
    const headers = { 'Content-Type': 'application/json', ...((options.headers as Record<string, string>) || {}) };
    const timeout = options.timeoutMs ?? this.defaultTimeoutMs;
    if (!Number.isFinite(timeout) || timeout < 0) throw new ApiError('Use a nonnegative request timeout', 400, 'INVALID_TIMEOUT', url);
    const controller = new AbortController();
    let cause: StopCause | undefined;
    let openResponse: Response | undefined;
    let rejectStopped: (error: ApiError) => void = () => {};
    const stopped = new Promise<never>((_, reject) => { rejectStopped = reject; });
    void stopped.catch(() => {});
    const failure = () => cause === 'connection'
      ? new ApiError('Engine connection changed; request observation ended', 409, 'STALE_CONNECTION', url)
      : cause === 'timeout'
        ? new ApiError('Request timed out after ' + timeout + 'ms: ' + url, 0, 'TIMEOUT', url)
        : new ApiError('Engine request cancelled', 0, 'CANCELLED', url);
    const stop = (reason: StopCause) => {
      if (cause) return;
      cause = reason;
      controller.abort();
      rejectStopped(failure());
    };
    const guard = () => {
      if (version !== this.connectionVersion && !cause) stop('connection');
      if (cause) throw failure();
    };
    const wait = async <R,>(task: Promise<R>): Promise<R> => {
      try { const value = await Promise.race([task, stopped]); guard(); return value; }
      catch (error) { guard(); throw error; }
    };
    const discard = (value: Response | undefined) => {
      if (value?.body && !value.bodyUsed) void value.body.cancel().catch(() => {});
    };
    const onAbort = () => stop('cancelled');
    this.observations.add(stop);
    caller?.addEventListener('abort', onAbort, { once: true });
    if (caller?.aborted) stop('cancelled');
    const timer = timeout > 0 ? setTimeout(() => stop('timeout'), timeout) : undefined;
    try {
      if (!skipAuth && authToken === undefined) {
        const check = this.checkRestored();
        if (check) await wait(check);
      }
      // Only one retry, and only after an actual 401. No replay on network/5xx/unknown outcomes.
      for (let attempt = 0; attempt < 2; ++attempt) {
        guard();
        const credential = this.credentialVersion;
        const attemptHeaders: Record<string, string> = { ...headers };
        const token = authToken ?? (skipAuth ? null : this.getToken());
        if (token) attemptHeaders.Authorization = token.startsWith('Bearer ') ? token : 'Bearer ' + token;
        let response: Response;
        try {
          response = await wait(engineFetch(url, { ...requestOptions, headers: attemptHeaders,
            signal: controller.signal, body }, authToken).then(value => {
              if (cause || version !== this.connectionVersion) { discard(value); guard(); }
              return value;
            }));
          openResponse = response;
        } catch (error) {
          guard();
          throw new ApiError('Engine connection failed (' + url + '): ' + ((error as Error)?.message || String(error)),
            0, (error as Error)?.name === 'AbortError' ? 'CANCELLED' : 'OFFLINE', url);
        }

        if (!response.ok) {
          let message = 'HTTP Error ' + response.status + ': ' + response.statusText;
          let details: unknown;
          try {
            details = await wait(response.json());
            const data = details as { message?: string; error?: unknown } | null;
            if (data?.message) message = data.message;
            else if (data?.error) message = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
          } catch { guard(); /* Empty/non-JSON errors retain their actual HTTP status. */ }
          const denied = new ApiError(message, response.status, response.statusText, url, details,
            response.status === 429 ? retryAfterSeconds(response.headers.get('Retry-After')) : undefined);
          if (response.status === 401 && attempt === 0 && !skipAuth && authToken === undefined) {
            // A manually replaced key wins over a delayed refresh for this same connection.
            if (credential !== this.credentialVersion) {
              if (this.getToken() || this.droppedAt === this.credentialVersion) continue;
            } else if (this.authTokenSyncHandler) {
              const handler = this.handlerVersion;
              const refreshed = await wait(this.synchronizeAuth(this.authTokenSyncHandler));
              guard();
              if (refreshed === '' && handler === this.handlerVersion && credential === this.credentialVersion) {
                this.setToken(null);
                this.droppedAt = this.credentialVersion;
                this.tellIdentity();
                continue;
              }
              if (handler === this.handlerVersion && credential === this.credentialVersion && refreshed?.trim()) {
                this.setToken(refreshed);
              }
              if ((credential !== this.credentialVersion || (handler === this.handlerVersion && refreshed?.trim())) && (this.getToken() || this.droppedAt === this.credentialVersion)) continue;
            }
          }
          throw denied;
        }
        if (response.status === 204) return undefined as T;
        const contentType = response.headers.get('content-type') || '';
        return await wait(contentType.includes('application/json') ? response.json() as Promise<T> : response.text() as Promise<T>);
      }
      throw new ApiError('Engine authentication retry ended', 401, 'UNAUTHORIZED', url);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      caller?.removeEventListener('abort', onAbort);
      this.observations.delete(stop);
      discard(openResponse);
    }
  }

  public get<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  public post<T = unknown>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  public put<T = unknown>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  public del<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  public delete<T = unknown>(path: string, options?: RequestOptions & { body?: unknown }): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const http = new HttpClient();
