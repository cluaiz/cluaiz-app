# Voice call adapter

`voice.api.ts` is the App's one place for the Engine's voice call methods (`voice.*` at `POST /v1/cep`).

- `voiceApi.available()` asks `rpc.discover` for the group `voice` and answers true only when all eight methods of a
  call are listed. The Engine leaves out methods the sign-in may not use, so false means "no calls for this sign-in".
  An Engine without `rpc.discover` (error -32601) has no calls either. Any other error is thrown, so a failed check is
  never shown as an old Engine. Asking for the methods was chosen over comparing version numbers: a version says
  nothing about what this sign-in may call.

- `start`, `events`, `input`, `played`, `interrupt`, `pause`, `resume` and `end` are the methods of an open call with the
  field names of the Engine's docs (`voice.types.ts`). They send one request and decide nothing: order, repeats and
  lost answers belong to the call (`features/chat/call`). `events` gives its request ten seconds more than `wait_ms`, so
  a waiting request is not taken for a lost one. `end` is sent with `keepalive`, so it goes out while the page closes.

- `takesHeard()` says whether this Engine's `voice.input` has the field `heard` (its parameters are in the same `rpc.discover`
  reply). It is sent only then, because an Engine refuses a field it does not know.

- `no_jobs` in the reply of `start` is only there when the voice of the call can give no work to agents: `reason`
  (`needs_2_slots`) and `message`. An Engine that does not know it leaves it out, as one whose calls can.

Tested in `test/call_refusal.test.ts` (all methods, an empty, partial or broken list, -32601, another error).

## Pending

| What | State |
|---|---|
| API explorer entries and the docs copy of `voice.*` | follow with `npm run sync:api` when the Engine's docs hold them |
| Run against a real Engine with voice models | open |
