import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';
import type {
  ConversationCard,
  ConversationEpisode,
  ConversationEvent,
  ConversationEventsParams,
  ConversationEventsResponse,
  ConversationExportResponse,
  ConversationGrantsResponse,
  ConversationImportResponse,
  ConversationIndexResponse,
  ConversationItemResponse,
  ConversationSearchParams,
  ConversationSearchResponse,
  ConversationTask,
  RevokeGrantsResponse,
} from './history.types';

const MAX_IMPORT_EVENTS = 50000;

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const count = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const refPattern = /^m:\d+$/;
const searchScopes = new Set(['chat', 'workspace', 'all']);
const invalid = (method: string) =>
  new ApiError('Engine returned an invalid conversation memory response', 200, 'INVALID_HISTORY_RESPONSE', method);
const inputError = (message: string, code = 'INVALID_HISTORY_INPUT') => new ApiError(message, 400, code);

function sessionIdOf(value: string): string {
  if (!text(value)) throw inputError('A session id is required', 'INVALID_CHAT_ID');
  return value;
}

function eventRecord(value: unknown, sessionId: string, method: string): ConversationEvent {
  if (!object(value) || !count(value.seq) || value.seq < 1 || !text(value.kind)
    || (value.session !== undefined && value.session !== sessionId)
    || (value.id !== undefined && !text(value.id))
    || (value.ts !== undefined && (!text(value.ts) || !Number.isFinite(Date.parse(value.ts))))) {
    throw invalid(method);
  }
  return value as unknown as ConversationEvent;
}

function cardRecord(value: unknown, method: string): ConversationCard {
  if (!object(value) || !count(value.pos) || !text(value.role)
    || (value.tokens !== undefined && !count(value.tokens))
    || (value.trivial !== undefined && typeof value.trivial !== 'boolean')
    || (value.keywords !== undefined && (!Array.isArray(value.keywords) || !value.keywords.every(k => typeof k === 'string')))
    || (value.tools !== undefined && (!Array.isArray(value.tools) || !value.tools.every(t => typeof t === 'string')))
    || (value.files !== undefined && (!Array.isArray(value.files) || !value.files.every(f => typeof f === 'string')))) {
    throw invalid(method);
  }
  return value as unknown as ConversationCard;
}

function episodeRecord(value: unknown): ConversationEpisode {
  if (!object(value) || !text(value.id) || !count(value.first_pos) || !count(value.last_pos)
    || value.last_pos < value.first_pos || !text(value.start) || !text(value.end) || !count(value.messages)
    || typeof value.title !== 'string' || !Array.isArray(value.keywords) || !Array.isArray(value.files)
    || !Array.isArray(value.tools) || !Array.isArray(value.key_moments) || !value.key_moments.every(count)) {
    throw invalid('sessions.index');
  }
  return value as unknown as ConversationEpisode;
}

function taskRecord(value: unknown): ConversationTask {
  if (!object(value) || !text(value.id) || !text(value.title) || !text(value.stage)
    || !count(value.from_pos) || !count(value.to_pos) || value.to_pos < value.from_pos
    || !Array.isArray(value.files) || !Array.isArray(value.tools)
    || typeof value.checkpoint !== 'string' || !text(value.source)) {
    throw invalid('sessions.index');
  }
  return value as unknown as ConversationTask;
}

/** Engine-owned conversation memory (`sessions.*`); saved-KV-only controls remain in chatMemoryApi. */
export const chatHistoryApi = {
  getEvents: async (params: ConversationEventsParams, signal?: AbortSignal): Promise<ConversationEventsResponse> => {
    const sessionId = sessionIdOf(params.session_id);
    if ((params.from_seq !== undefined && (!count(params.from_seq) || params.from_seq < 1))
      || (params.limit !== undefined && (!count(params.limit) || params.limit < 1 || params.limit > 5000))) {
      throw inputError('Invalid event pagination parameters');
    }
    const result = await callCep<unknown>('sessions.events', {
      session_id: sessionId,
      ...(params.from_seq !== undefined && { from_seq: params.from_seq }),
      ...(params.limit !== undefined && { limit: params.limit }),
    }, { signal });
    if (!object(result) || result.session_id !== sessionId || !count(result.total) || !count(result.skipped_lines)
      || (result.next_from_seq !== null && (!count(result.next_from_seq) || result.next_from_seq < 1))
      || !Array.isArray(result.events)) {
      throw invalid('sessions.events');
    }
    const events = result.events.map(item => eventRecord(item, sessionId, 'sessions.events'));
    if (params.from_seq !== undefined && events.some(item => item.seq < params.from_seq!)) throw invalid('sessions.events');
    if (params.limit !== undefined && events.length > params.limit) throw invalid('sessions.events');
    return { session_id: sessionId, total: result.total, skipped_lines: result.skipped_lines, next_from_seq: result.next_from_seq, events };
  },

  getIndex: async (sessionId: string, signal?: AbortSignal): Promise<ConversationIndexResponse> => {
    sessionIdOf(sessionId);
    const result = await callCep<unknown>('sessions.index', { session_id: sessionId }, { signal });
    if (!object(result) || result.session_id !== sessionId || !Array.isArray(result.cards)
      || !Array.isArray(result.episodes) || !Array.isArray(result.tasks) || !object(result.graph)) {
      throw invalid('sessions.index');
    }
    const graph = result.graph;
    if ((graph.nodes !== undefined && (!Array.isArray(graph.nodes) || !graph.nodes.every(n => object(n) && text(n.id) && text(n.kind))))
      || (graph.edges !== undefined && (!Array.isArray(graph.edges) || !graph.edges.every(e => object(e) && text(e.from) && text(e.to) && text(e.kind))))) {
      throw invalid('sessions.index');
    }
    return {
      session_id: sessionId,
      cards: result.cards.map(item => cardRecord(item, 'sessions.index')),
      episodes: result.episodes.map(episodeRecord),
      tasks: result.tasks.map(taskRecord),
      graph: graph as ConversationIndexResponse['graph'],
    };
  },

  search: async (params: ConversationSearchParams, signal?: AbortSignal): Promise<ConversationSearchResponse> => {
    const sessionId = sessionIdOf(params.session_id);
    const query = typeof params.query === 'string' ? params.query.trim() : '';
    const scope = params.scope ?? 'chat';
    if (!query || !searchScopes.has(scope)
      || (params.limit !== undefined && (!count(params.limit) || params.limit < 1 || params.limit > 50))
      || (params.within_hours !== undefined && (!count(params.within_hours) || params.within_hours < 1))
      || (params.from !== undefined && !text(params.from))
      || (params.to !== undefined && !text(params.to))) {
      throw inputError('Invalid conversation search query or filter');
    }
    const result = await callCep<unknown>('sessions.search', {
      session_id: sessionId,
      query,
      ...(params.scope !== undefined && { scope: params.scope }),
      ...(params.limit !== undefined && { limit: params.limit }),
      ...(params.from !== undefined && { from: params.from.trim() }),
      ...(params.to !== undefined && { to: params.to.trim() }),
      ...(params.within_hours !== undefined && { within_hours: params.within_hours }),
    }, { signal });
    if (!object(result) || result.session_id !== sessionId || result.query !== query) throw invalid('sessions.search');
    if (scope === 'workspace' || scope === 'all') {
      if (result.scope !== scope || typeof result.text !== 'string') throw invalid('sessions.search');
      return { session_id: sessionId, query, scope, results: [], text: result.text };
    }
    if (!Array.isArray(result.results)) throw invalid('sessions.search');
    const results = result.results.map(hit => {
      if (!object(hit) || !text(hit.ref) || !refPattern.test(hit.ref) || typeof hit.score !== 'number'
        || !Number.isFinite(hit.score) || !Array.isArray(hit.why) || !hit.why.every(w => typeof w === 'string')) {
        throw invalid('sessions.search');
      }
      const card = cardRecord(hit.card, 'sessions.search');
      if (`m:${card.pos}` !== hit.ref) throw invalid('sessions.search');
      return { ref: hit.ref, score: hit.score, why: hit.why as string[], card };
    });
    return { session_id: sessionId, query, scope: 'chat', results, text: null };
  },

  getItem: async (sessionId: string, ref: string, signal?: AbortSignal): Promise<ConversationItemResponse> => {
    sessionIdOf(sessionId);
    if (!text(ref) || !refPattern.test(ref)) throw inputError('A message reference must look like m:<position>');
    const result = await callCep<unknown>('sessions.item', { session_id: sessionId, ref }, { signal });
    if (!object(result) || result.session_id !== sessionId || result.ref !== ref || typeof result.text !== 'string') {
      throw invalid('sessions.item');
    }
    const card = cardRecord(result.card, 'sessions.item');
    if (`m:${card.pos}` !== ref) throw invalid('sessions.item');
    return { session_id: sessionId, ref, card, text: result.text };
  },

  exportChat: async (sessionId: string, signal?: AbortSignal): Promise<ConversationExportResponse> => {
    sessionIdOf(sessionId);
    const result = await callCep<unknown>('sessions.export', { session_id: sessionId }, { signal });
    if (!object(result) || result.format !== 'cluaiz-session-export' || result.version !== 1
      || result.session_id !== sessionId || !Array.isArray(result.events) || !Array.isArray(result.cards)) {
      throw invalid('sessions.export');
    }
    return {
      format: 'cluaiz-session-export',
      version: 1,
      session_id: sessionId,
      events: result.events.map(item => eventRecord(item, sessionId, 'sessions.export')),
      cards: result.cards.map(item => cardRecord(item, 'sessions.export')),
    };
  },

  /**
   * Loads client-owned events for a chat into the Engine's external-mode RAM store
   * and rebuilds its Chat Map (`sessions.import`).
   * Note: This registers the chat as `storage: "external"` in Engine RAM; default
   * App chats use `storage: "engine"` so the Engine persists event logs on disk.
   */
  importChat: async (
    sessionId: string,
    events: ConversationEvent[],
    signal?: AbortSignal,
  ): Promise<ConversationImportResponse> => {
    sessionIdOf(sessionId);
    if (!Array.isArray(events)) throw inputError('Events array is required for sessions.import');
    if (events.length > MAX_IMPORT_EVENTS) {
      throw inputError(`sessions.import accepts at most ${MAX_IMPORT_EVENTS} events`);
    }
    const validatedEvents = events.map(item => eventRecord(item, sessionId, 'sessions.import'));
    const result = await callCep<unknown>(
      'sessions.import',
      { session_id: sessionId, events: validatedEvents },
      { signal },
    );
    if (
      !object(result) ||
      result.session_id !== sessionId ||
      result.storage !== 'external' ||
      !count(result.events) ||
      result.events !== validatedEvents.length ||
      !count(result.cards)
    ) {
      throw invalid('sessions.import');
    }
    return {
      session_id: sessionId,
      storage: 'external',
      events: result.events,
      cards: result.cards,
    };
  },

  getGrants: async (sessionId: string, signal?: AbortSignal): Promise<ConversationGrantsResponse> => {
    sessionIdOf(sessionId);
    const result = await callCep<unknown>('sessions.grants', { session_id: sessionId }, { signal });
    if (!object(result) || result.session_id !== sessionId || !Array.isArray(result.grants)) throw invalid('sessions.grants');
    const grants = result.grants.map(grant => {
      if (!object(grant) || !text(grant.tool) || !count(grant.minutes_left)) throw invalid('sessions.grants');
      return { tool: grant.tool, minutes_left: grant.minutes_left };
    });
    if (new Set(grants.map(g => g.tool)).size !== grants.length) throw invalid('sessions.grants');
    return { session_id: sessionId, grants };
  },

  revokeGrants: async (sessionId: string, tool?: string, signal?: AbortSignal): Promise<RevokeGrantsResponse> => {
    sessionIdOf(sessionId);
    if (tool !== undefined && !text(tool)) throw inputError('Tool name cannot be empty when revoking a grant');
    const result = await callCep<unknown>('sessions.revoke_grants', {
      session_id: sessionId,
      ...(tool !== undefined && { tool: tool.trim() }),
    }, { signal });
    if (!object(result) || result.session_id !== sessionId || !count(result.removed)) throw invalid('sessions.revoke_grants');
    return { session_id: sessionId, removed: result.removed };
  },

  deleteSession: async (sessionId: string, signal?: AbortSignal): Promise<void> => {
    sessionIdOf(sessionId);
    const result = await callCep<Record<string, unknown>>('sessions.delete', { session_id: sessionId }, { signal });
    const events = result?.events as { files?: unknown; bytes?: unknown } | undefined;
    if (!result || result.session_id !== sessionId || result.ledger !== true || typeof result.saved_kv !== 'boolean'
      || typeof result.folder_removed !== 'boolean' || !events
      || ![events.files, events.bytes].every(n => Number.isSafeInteger(n) && Number(n) >= 0)) {
      throw new ApiError('Engine returned an invalid chat deletion acknowledgment', 200, 'INVALID_HISTORY_RESPONSE');
    }
    if (!result.folder_removed) throw new ApiError('Engine chat folder remains; cleanup is incomplete', 200, 'PARTIAL_CHAT_DELETE');
  },
};
