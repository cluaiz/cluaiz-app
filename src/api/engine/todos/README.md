# Tasks of a person (`todos.*`, `planned.between`)

The typed adapter for what a person has to do. `tasks.*` of the Engine is something else: its background jobs.

| Name | What it is |
|---|---|
| `todosApi` | `todos.list`, `get`, `create`, `update`, `delete`, `restore`, `complete`, `move`, `snooze`, `missed`, `missed_seen` and `planned.between` |
| `todosApi.available` | asks `rpc.discover` whether the Engine has them; an older Engine has none |
| `dueReminder` | reads the data of the event `todo.due` |

The Engine owns the time: which day a repeating task falls on, when it is due and when a reminder is sent. The App shows its answer and
never works out a repeat. `version` goes back with each change, so a change on an old copy is refused.
