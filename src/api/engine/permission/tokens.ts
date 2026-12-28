import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';
import type { ApiKeyDirectory, ApiKeyEntry, ApiKeyRule, IssuedKey } from '../profile/security.api';

function invalid(method: string): never {
  // Never attach a token-bearing response to errors or logs.
  throw new ApiError('Engine returned an invalid API-key acknowledgment', 200, 'INVALID_TOKENS_RESPONSE', method);
}

/** The Engine's key list: names, hints and rules, never a key */
function directory(value: unknown, method: string): ApiKeyDirectory {
  const result = value as ApiKeyDirectory | null;
  if (!result || !Array.isArray(result.tokens) || typeof result.api_auth_required !== 'boolean'
    || !result.tokens.every((key: ApiKeyEntry | null) => key && typeof key.name === 'string' && key.name.trim())
    || new Set(result.tokens.map(key => key.name)).size !== result.tokens.length) invalid(method);
  return result;
}

function issued(value: unknown, name: string, method: string): IssuedKey {
  const key = value as IssuedKey | null;
  if (!key || typeof key.token !== 'string' || !key.token.trim() || key.name !== name) invalid(method);
  return { token: key.token, name: key.name, user: key.user };
}

function named(name: string, method: string): string {
  if (typeof name !== 'string' || !name || name !== name.trim()) {
    throw new ApiError('An API key name is required', 400, 'INVALID_TOKEN_REQUEST', method);
  }
  return name;
}

export async function listKeys(signal?: AbortSignal): Promise<ApiKeyDirectory> {
  return directory(await callCep('tokens.list', {}, { signal }), 'tokens.list');
}

/** The full key is in this reply; the App itself keeps the access it has and never starts to use the new key. */
export async function createKey(name: string, rules: ApiKeyRule = {}): Promise<IssuedKey> {
  const method = 'tokens.create';
  const value = await callCep(method, { name: named(name, method), ...rules });
  if (!directory(value, method).tokens.some(key => key.name === name)) invalid(method);
  return issued(value, name, method);
}

export async function showKey(name: string): Promise<IssuedKey> {
  const method = 'tokens.show';
  return issued(await callCep(method, { token: named(name, method) }), name, method);
}

export async function rotateKey(name: string): Promise<IssuedKey> {
  const method = 'tokens.rotate';
  return issued(await callCep(method, { token: named(name, method) }), name, method);
}

export async function revokeKey(name: string): Promise<ApiKeyDirectory> {
  const method = 'tokens.revoke';
  const value = await callCep<{ revoked?: string }>(method, { token: named(name, method) });
  const left = directory(value, method);
  if (value.revoked !== name || left.tokens.some(key => key.name === name)) invalid(method);
  return left;
}
