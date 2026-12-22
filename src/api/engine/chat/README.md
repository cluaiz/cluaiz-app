# Component: chat generation, controls and context

`createCompletion` accepts optional trusted request options after its timeout.
The installed extension adapter uses these to forward its own Engine key.
Streaming takes the same explicit credential through `SseOptions.authToken`.
Ordinary App calls omit both and retain their existing authentication behavior.

## Technical specification

- **Purpose:** one chat-domain adapter for existing App/extension consumers, sharing transport and SSE parser owners.
- **Generation:** POST /v1/chat/completions retains its dedicated JSON/SSE API; it is not moved into CEP.
- **Session creation:** `chatHistory.api.ts` calls `sessions.create`. The returned header supplies the ID used for storage and inference.
- **Chat list:** `chatRecordsApi.list` keeps only headers whose `kind` is `chat` or missing (`isChat`). The Engine also keeps each automation, its runs and agents' own conversations as sessions; without this they showed in the chat list as chats. The sorting is done in the App, not with `sessions.list`'s `kind` parameter: Engine 0.3.0 refuses that unknown field and the whole list failed to load (seen 2026-12-22; the same request against 0.3.0 gives `-32602 unknown field kind`, without it the list loads). A chat an automation's step keeps is a chat (`parent` its automation's session, `app.automation` its name) and stays in the list. Check: `node --test test/chat_automation_sessions.test.cjs`.
- **Organization chats:** The same adapter filters saved sessions by organization and writes sharing through `sessions.set_header`. An organization draft passes its ID to `sessions.create`.
- **Storage:** `chatStorage.api.ts` maps the store configuration, media status
  and cleanup, storage rules, and the Engine tasks for switching, copying, and
  syncing. New store connection checks happen inside `storage.set_store`.
- **Controls/context:** chat.cancel, chat.skip_reasoning and chat.telemetry use authenticated callCep. Features do not construct envelopes or retired URLs.
- **Saved Engine history & conversation memory:** `history.ts` and `history.types.ts` own `chatHistoryApi` over CEP `sessions.*`: `getEvents` (`sessions.events`), `getIndex` (`sessions.index`), `search` (`sessions.search`), `getItem` (`sessions.item`), `exportChat` (`sessions.export`), `importChat` (`sessions.import`), `getGrants` (`sessions.grants`), `revokeGrants` (`sessions.revoke_grants`), and `deleteSession` (`sessions.delete`). `sessions.search` normalizes both per-chat card hits (`scope: 'chat'`) and cross-chat formatted text (`scope: 'workspace' | 'all'`), while `sessions.item` checks that `m:<position>` matches `card.pos`. `sessions.import` is an external-mode RAM replacement (`storage: 'external'`, max 50,000 events); default App chats use `storage: 'engine'` so the Engine persists event logs and `NoteStore` entries durably on disk. Session history is stored by the Engine; `kv.delete` remains the cache-only control in `chatMemoryApi`.
- **Context inspection & idle jobs:** `context.api.ts` and `context.types.ts` own `contextApi` over CEP `context.*`: `preview` (`context.preview`), `listReports` (`context.reports`), `getReport` (`context.report`), and `getJobs` (`context.jobs`). `context.preview` is a deliberate dry-run preflight that can load the model for tokenization without generating a response; retained context reports (`context.reports` / `context.report`) live in Engine RAM (newest 20 per chat) until restart.
- **Transport:** explicit HTTP or desktop native IPC remains below this module. No speed, shared-memory or packaged-desktop claim follows from migration.

## Architectural flow

```mermaid
flowchart TD
    UI["Existing chat UI / store / extension service"] --> A["chatApi"]
    A --> G["Dedicated completions / existing SSE parser"]
    G --> ID["One domain stream-id decoder"]
    ID --> O["Request-owned controller and actual Engine id"]
    O --> C["Cancel / skip through chatApi"]
    C --> P["Shared callCep / transport"]
    A --> T["Context response validation"]
    T --> P
    P --> E["Engine controls / tool context query"]
    UI --> H["chatHistoryApi / sessions.*"]
    H --> P
    UI --> X["contextApi / context.*"]
    X --> P
```

## API contract

| App call | Contract |
|---|---|
| createCompletion / streamCompletion | Existing messages/request; stream false/true on dedicated route |
| streamCompletion.onStreamId | Actual SSE id/stream_id; one decoder serves core and domain store |
| cancelStream | chat.cancel; validate matching id and cancelled acknowledgement |
| skipReasoning | chat.skip_reasoning; matching id/skip_requested, or real refusal |
| getContextTelemetry | chat.telemetry; App session_id maps once to chat_id; optional model/signal |
| chatHistoryApi.getEvents / getIndex / search / getItem / exportChat / getGrants / revokeGrants / deleteSession | sessions.events, sessions.index, sessions.search, sessions.item, sessions.export, sessions.grants, sessions.revoke_grants, sessions.delete |
| contextApi.preview / listReports / getReport / getJobs | context.preview, context.reports, context.report, context.jobs |

- **Identity:** no active Engine id until one arrives. Earlier cancellation only aborts its owned local request; no timestamp-generated id is sent.
- **Ownership:** superseded domain-store callbacks/finalizers cannot replace newer stream content/id/controller. Core uses the same decoder.
- **Cancellation:** local abort is immediate; Engine acknowledgement is separate. stream_not_found may mean completion raced the control. Other domain-store failures remain visible. Acknowledgement is not a native cancellation-latency benchmark.
- **Reasoning:** native reasoning control must be enabled/supported. Thinking-off/unsupported streams return reasoning_unavailable; no fake skipped success.

## Context and async boundaries

- **Shared types:** context/item/group DTOs live in chat.types.ts and are re-exported by the UI hook for existing imports, not duplicated in both layers.
- **Validation:** model/chat/session identity, nested telemetry, integer counts, percentages, groups/items and byte measurement are checked. Invalid data does not become plausible empty success. Wire item names supply the existing UI id.
- **Zero:** zero context/tokens remain zero; touched paths no longer invent4096/32 fallbacks or flatten results into retired max_context/current_usage fields.
- **Measurements:** chat.telemetry computes tool context without supplied prompt/history. Its message counts are not a measured transcript. Existing local text-length estimates remain estimates; explicit later SSE totals are retained over an older query.
- **Lifecycle:** new reads abort predecessors; session/model/connection and snapshot versions guard late replies. Unmount aborts its read. Catalog enrichment uses the shared components API.

## Files, failure and remaining work

- **chat.api.ts:** shared control validation, context projection and stream-id callback; original code/data errors propagate.
- **chat.endpoints.ts:** dedicated generation URL only; retired control/context URLs removed.
- **chat.store.ts:** domain stream/context state. Core/send hooks retain their existing session/message responsibilities; no new persistence system is introduced.
- **History failure boundary:** deletion is sequential across Engine and App stores. A failed reply can follow partial Engine cleanup; do not replay automatically or claim rollback. Shared Engine blobs stay by contract. The adapter validates the Engine acknowledgment, not physical erasure of every underlying ledger/report file. Real Engine deletion acceptance remains separate from controlled adapter tests.
- **Remaining:** packaged-native/other-OS acceptance and broader API acceptance. Pre-existing presentation heuristics/local estimates are not certified as exact tokenization. Not every App API is migrated by this change.

## Verification

```text
node --test test/chat_deletion.test.cjs test/cep_chat.test.cjs test/cep_tools.test.cjs
```

Actual adapters/store tests cover dedicated generation, real ids, control acknowledgement/refusal, malformed/zero context, abort and supersession. Existing chat/send/extension-stream/native-transport regressions run through the documented test bundling workflow. An isolated browser exercises the real React hook with controlled transport.

Live proof uses one bounded temporary request, no saved chat id/config writes, and controls only the id returned for its own stream. It verifies cancellation acknowledgement and unsupported-reasoning refusal, not all models, another OS, cancellation latency or packaged native UI acceptance.
