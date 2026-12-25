# Agents adapter

`work.api.ts` is the App's one place for the Engine's `work.*` methods (`POST /v1/cep`): `available`, `list`, `start` and `cancel`, with the
field names of the Engine. It sends one request and decides nothing; when the list is read and what is shown belongs to `features/chat/jobs`.

- `available()` asks `rpc.discover` for the group `work`. False means an older Engine, or a sign-in that may not use it. An error is thrown: a call
  must not begin with the approval mode left out only because a request failed.
- `list` refuses a reply whose jobs have no `task_id` or `session_id`, so a broken reply is a failed read and not an empty list.
- `step` is a number (how many steps were made); the words of what an agent does now are in `text`.
- A yes or no to a waiting call goes through `api/engine/permission` (`approvals.approve`, `approvals.reject`).

Tested in `test/chat_jobs.test.ts` and `test/call_open.test.ts` (`available`).
