# Artifacts adapter

`artifacts.api.ts` is the App's one place for the Engine's `artifacts.*` methods (`POST /v1/cep`), with the field names of the Engine.
It sends one request and decides nothing; when something is saved and what is shown belongs to `src/store/library`.

- `available()` asks `rpc.discover` for the group `artifacts`. False: an older Engine, or a sign-in that may not use it. An error is
  thrown, because a request that failed says nothing about the Engine.
- `describe` is `artifacts.get` with `content: false`: the item and its versions, without the text.
- `save` sends `id` only when the user asked from an open item. The Engine takes that id without comparing the type, so the caller sends
  it only for a block of the same kind.
- The files a user sent are no artifacts: `sessions.files` is in `api/engine/chat/chatHistory.api.ts`.

Tested in `test/artifacts_save.test.ts` and `test/library_list.test.ts` against `test/helpers/fakeArtifacts.ts`.
