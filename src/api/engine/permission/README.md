# Engine permissions, approvals and API keys

This folder owns the App's Engine settings, pending approvals and configurable API keys. It uses the existing authenticated client and selected HTTP/native transport. It does not implement an authorization policy or create a second approval registry.
Chat reads the optional `max_attachment_bytes` field from the engine section
of `config.get` for its per-file size display and upload check.

## Request flow

```mermaid
flowchart TD
    Settings[Existing Settings buttons] --> EngineStore[Engine settings store]
    EngineStore --> Store[Permission store: one action owner]
    Chat[Chat approval card] --> Store
    Store --> Facade[permissionApi]
    Facade --> Config[Shared config adapter]
    Facade --> Keys[tokens.ts]
    Facade --> Approvals[approvals.ts]
    Config --> CEP[callCep]
    Keys --> CEP
    Approvals --> CEP
    CEP --> Client[Existing API client: auth, transport, timeout]
    Client --> Engine[Engine CEP dispatcher]
    Engine --> Reply[Actual result or error]
    Reply --> Validate[Validate result identity and fields]
    Validate --> Apply[Apply current acknowledged state]
```

## Files and ownership

| File | Responsibility |
|---|---|
| `permission.api.ts` | Existing App facade; delegates wire operations to their owner |
| `tokens.ts` | API-key list, creation and revocation contracts; never logs key-bearing replies |
| `approvals.ts` | Pending records and decision acknowledgment; translates `request_id` to `approval_id` |
| `permission.store.ts` | Current settings/pending state, token selection, action locks and stale-response guards |
| `permission.types.ts` | Engine key/approval results and existing App settings types |
| `index.ts` | Public exports; retired REST endpoint constants have been removed |

## API reference

All operations below use the shared `POST /v1/cep` caller. Features call the facade; they do not construct JSON-RPC bodies or Engine URLs.

| App call | CEP method | Params/result |
|---|---|---|
| `getPermission(signal?)` | `config.get` | `section: "engine"`; existing App `permission` container |
| `updatePermission(patch, signal?)` | `config.set` | Engine-section patch; saved settings |
| `getPendingPermissions(signal?)` | `approvals.list` | `pending`, possibly empty; each record has id, principal, method, target, created_at, expires_at, status |
| `approvePermission(id, feedback?, remember?)` | `approvals.approve` | `approval_id`, optional feedback, and `remember: "chat"` for the chat card's "Allow in chat" (the Engine lets that tool run without asking in that chat for 60 minutes); matching `approval` with `approved` status |
| `rejectPermission(id, feedback?)` | `approvals.reject` | Same input; matching `approval` with `rejected` status |

Decision calls also accept the existing `{request_id, feedback?}` facade argument. The Engine timestamps stay RFC3339 strings; the App does not invent creation times. Decisions do not automatically retry the protected operation. A waiting chat call is resumed by the Engine; a generic CEP approval may require the original caller to retry with its approval metadata.

## API keys

`tokens.ts` is the only place that calls `tokens.*`: `listKeys`, `createKey`, `showKey`, `rotateKey` and `revokeKey`, by key name. `profileApi` passes them on, and one manager (`features/profile/ProfileAccountControls.tsx`, `ProfileKeys`) shows them on the Profile page and in Settings > Security. A list has names, hints and rules, never a key; an answer that does not fit is an error without the answer in it. The limit of keys is the Engine's (`auth.max_api_keys`).

| Decision | Why | Not taken |
|---|---|---|
| A new key never becomes the App's own | A key is its own user and not the owner: the App would lose the right to manage keys and the login | Saving the made key in the browser |
| The login switch is saved alone (`api_auth: {required}`) | The Engine keeps the keys | Sending the list each time. It is still sent to an Engine that shows full keys in `config.get`, because that one replaces the whole object and would delete them |
| Turning the login on in a browser without a key asks for a key first | The page would lock itself out | A warning only |
| A pasted key is checked (`connectKey.ts`) before it replaces the one in use | A typing mistake must not cost a working key | Set, try, clear |

## The key the App itself uses

The shared HTTP client (`api/client/http.ts`) keeps one key in the browser's storage, with the computer it was given for. It is not sent to an Engine on another computer; ports and loopback names of this computer count as the same one. The desktop App reads the session token of the Engine on this computer, which is new at every Engine start, and never sends it elsewhere.

After a 401 the rule in `permission.store.ts` decides once:

| Case | What happens |
|---|---|
| Desktop, and the session token on disk is another one | It is used, and the call is repeated |
| The key is refused, and the Engine answers without a key (login off) | The key is dropped, and the call is repeated without one |
| The key is refused, and the login is on | The key is dropped and a new one is asked for (`AuthTokenModal`). It is not sent again, because the Engine counts wrong keys and can make the address wait |
| The Engine cannot be asked | The key stays; the call fails with its own error |

At an App start with a saved key one small call (`users.me`) goes first and the others wait for it, so a dead key is sent once instead of once for each call. Another window that gets or drops a key changes this one through the `storage` event.

## Concurrency and errors

- The key manager runs one action at a time. A change of the connection ends a running call with `STALE_CONNECTION`.
- Each approval id has its own in-flight lock. Different decisions may complete independently; one failure cannot restore another request that was already approved.
- Pending requests remain visible until the Engine acknowledges their exact id and requested status. A failed decision throws to the existing caller.
- Version guards prevent old polls/settings reads from overwriting newer results. Reset or connection changes invalidate pending work; the previous Engine's result cannot update the current store or credential.
- A stale-result refusal does not undo an operation already accepted by the previous Engine. Refresh that Engine to see its saved state.
- Malformed replies, wrong acknowledgment ids/statuses and missing required fields are errors. Empty real lists remain valid.
- Authentication/401 resynchronization remains in the existing HTTP client with the native session-token callback. No separate authentication client is added here.

## Validation and boundaries

The existing chat approval card delegates decisions to this store. It disables both decision buttons while submitting, displays a real decision error inline and resolves the chat message only after acknowledgment. Changing request, session, Engine connection or unmounting prevents the old callback from resolving the currently displayed request. These guards do not cancel an already-dispatched server decision.

The chat SSE event currently carries no authoritative deadline. The card shows “Awaiting decision” instead of restarting a local countdown when rendered. Expired/missing approvals return the Engine error when answered; this change does not add background expiry synchronization or a new approval-center screen.

`test/cep_permission.test.cjs` exercises the actual adapters/stores at the shared-client boundary: pending/acknowledged decisions, stale polls, connection switches and the login switch. `test/api_keys.test.cjs` covers the key contract, every row of the table above, two windows, blocked storage and both kinds of Engine. `python test/api_keys_browser.py [folder]` does the same in the real page with a made-up Engine: make, copy, show, rotate, limit, login on and off, last key, Engine restart, hashed keys.

Native packaged acceptance and real model-driven chat resumption need separate acceptance runs. These adapter checks do not prove that every App API group has migrated. Engine authorization, approval lifetimes, protected-call retry and persistence remain Engine-owned.
