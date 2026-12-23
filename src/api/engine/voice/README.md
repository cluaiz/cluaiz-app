# Voice call adapter

`voice.api.ts` is the App's one place for the Engine's voice call methods (`voice.*` at `POST /v1/cep`).

- `voiceApi.available()` asks `rpc.discover` for the group `voice` and answers true only when all eight methods of a
  call are listed. The Engine leaves out methods the sign-in may not use, so false means "no calls for this sign-in".
  An Engine without `rpc.discover` (error -32601) has no calls either. Any other error is thrown, so a failed check is
  never shown as an old Engine. Asking for the methods was chosen over comparing version numbers: a version says
  nothing about what this sign-in may call.

Tested in `test/call_refusal.test.ts` (all methods, an empty, partial or broken list, -32601, another error).

## Pending

| What | State |
|---|---|
| `voice.start`, `input`, `events`, `played`, `interrupt`, `pause`, `resume`, `end` | not called by the App |
