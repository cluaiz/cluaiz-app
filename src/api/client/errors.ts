/**
 * Standardized API Error for Cluaiz Engine & App Network Layers
 */
export class ApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly endpoint: string;
  public readonly details?: unknown;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number = 0,
    statusText: string = 'UNKNOWN_ERROR',
    endpoint: string = '',
    details?: unknown,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.statusText = statusText;
    this.endpoint = endpoint;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  public isOffline(): boolean {
    return this.status === 0 || this.statusText === 'OFFLINE' || this.message.includes('offline');
  }

  public isUnauthorized(): boolean {
    return this.status === 401;
  }

  public isNotFound(): boolean {
    return this.status === 404;
  }
}

/** HTTP Retry-After accepts a nonnegative integer or an HTTP date. */
export function retryAfterSeconds(header: string | null, now = Date.now()): number | undefined {
  if (!header?.trim()) return undefined;
  const value = header.trim();
  const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - now) / 1000;
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : undefined;
}

/**
 * Extracts a human-friendly error string from any thrown exception.
 */
export function errorMessage(error: unknown): string {
  if (!error) return 'An unknown error occurred';
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}
