# Tasks

One page for everything that has to be done, wherever it comes from. In the sidebar of Projects it is the line **Tasks**; its number
is what waits for the person or is overdue. A project and Personal have the same page with only their own tasks (button Tasks on their page).

| Kind | Read from | What can be done in its row |
|---|---|---|
| own task | `todos.*`, `planned.between` | tick off (one day of a repeating one), change in place, move, delete, undo |
| automation | `planned.between`, `automations.list`, `automations.runs` | open, run again after a failure, run now when it was missed, stop |
| agent | `work.list` | open its chat, stop |
| question | `approvals.list` and runs that stopped at an approval | approve, deny |

## Files

| File | What it does |
|---|---|
| `tasksStore.ts` | reads the five sources, again after an event of the Engine, and only while something shows them |
| `taskRows.ts` | turns the answers into rows; Today, List and Calendar are three selections of them. Pure, no React |
| `TasksPage.tsx`, `TasksPlace.tsx` | the page; the address (`workView=tasks:calendar`, or `workArea=tasks` inside a project) names the view |
| `TaskLine.tsx`, `TaskForm.tsx`, `TimeField.tsx`, `TaskList.tsx`, `FinishedList.tsx`, `CalendarView.tsx` | one row, the form, a time of the day, groups, what is over, the calendar |
| `days.ts` | days of the calendar's grid, written as the Engine writes them |
| `taskNavigation.ts` | opens a view of the page and reads it from the address |
| `taskActions.ts` | every change: does it, offers Undo, reads what changed |
| `taskAlerts.ts`, `alertWords.ts` | reminders and messages, on every page of the App |
| `TasksSettings.tsx`, `taskSettings.ts` | Settings > Tasks |
| `chat/taskCalls.ts`, `chat/ChatTaskCard.tsx` | the card under the tool row of an answer that made or changed a task |

## Decisions

- **The Engine owns the time.** The App never works out on which day a repeat falls, whether a task is late or when it reminds. The form writes
  the rule (RFC 5545) and shows what the Engine answers. Two owners would disagree at a change of the clock or in another time zone.
- **`day` names a time, `date` is where it stands.** After one day of a repeating task was moved, every call still names the day of the rule.
- **No task is kept in the App.** With an Engine that has no `todos.*` the page shows automations, agents and questions, and says that own tasks
  need a newer one. A second list in the browser would never remind and would be lost with it.
- **The same thing is one row.** Runs of one automation with the same end are one line a day with their number, a run that waits for a yes stands
  only under "Waiting for you", and an automation that runs more than three times a day is one line on that day of the calendar.
- **What a chat did to a task is a card, not only a sentence.** Title, day, time, repeat and reminder stand under the tool row, with Edit (the same
  form, in place), Done and Delete, so a wrong day is seen and put right where it was said. The card reads the task as it is now (`todos.get`) and
  follows its events; of several calls on one task only the last has a card. An Engine that cannot say the state gets the answer as it was, without
  buttons. The card belongs to the tool row, so the setting that hides tool rows hides it too.
- **A repeat the form cannot show is shown in the words of the Engine** (`repeat_text_parts`), and without them as the rule itself. A guess would be wrong.
- **A failed source does not empty the page.** Its last answer stays, with a line that says what could not be read.
- **Reminders come as events** (`todo.due` of `system.events`), so they come once and also when no page with tasks is open. In front they are a message
  with Done and Later that stays until it is closed; behind another window the system shows it with the same buttons. More than three at one
  moment are one message. What came due while the App was closed is told once (`todos.missed`, `todos.missed_seen`).
- **Quiet hours** stop the sound and the notification of the system. The message still stands in the App, so nothing is lost.
- **When to remind is a setting of the Engine** (`config.set`, section `todos`), because the Engine sends the reminder. Sound, quiet hours, snooze
  length, first day of the week and what is told about runs belong to this App and are kept in its browser storage.

## Failure and recovery

A change sends only the fields edited since the form opened; if the same field changed on the Engine meanwhile, it is refused and the newest state is shown. Open forms stay in place with typed text when a task moves to another day elsewhere. A brief lock after answering a question keeps a double click from answering the next one. When the Engine comes back or restarts, `todos.*` availability and missed reminders are checked again. A single shared watcher polls every 15 s while work runs and every minute when quiet.

## Tests

`test/tasks.test.ts` (rows, repeats, words, settings, calendar weeks) and `test/tasks_browser.py` (the real App against a made-up Engine). How to run
them is in `test/README.md`.

## Pending

| What | State |
|---|---|
| Notification of the system on macOS and Linux | The App uses the web notification, which the window of Windows has. For the others `tauri-plugin-notification` has to be added to `app/src-tauri` (Cargo.toml, `.plugin(...)`, the permission `notification:default`); it gives the page the same `Notification`. Until then the message, the sound and the number in the App are what is there |
| With the real Engine | Checked against a made-up one that follows the contract |
| "Let the AI do it" | Not made yet: it makes an automation with the trigger `once` from the task and links both |
