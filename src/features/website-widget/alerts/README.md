<!-- name: src/features/website-widget/alerts
description: Tells a person on every page of the App that a visitor waits, wrote or left a lead. -->

# Alerts of the website widget

`App.tsx` calls `startWidgetAlerts` once. It follows `widgets.events` while the App is open and shows a message in the corner, with a sound. The choices are on the
Alerts tab (`../pages/settings/AlertsTab.tsx`) and hold for one person on one computer.

## Files

| File | Job |
|---|---|
| `alertSettings.ts` | the choices, their usual values, quiet time, the store |
| `alertWatch.ts` | what is told and when; knows no screen |
| `startWidgetAlerts.ts` | joins it with the person who is signed in, the messages, the sound and the page that "Open" leads to |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Begins for a person after they opened the widget once on this computer | Everybody else would hold a connection to the server for nothing |
| One more long question to the server beside the one of the Inbox | The Inbox asks only while it is open. One shared question would tie the alerts to that page |
| Who waits is asked each minute, not only heard | A visitor who was there before the App was opened would be missed |
| Waiting visitors come through in quiet time; the message stays until somebody takes the chat | A person is needed now |
| A message of an own chat is not told while the Inbox is in front | It is seen there |
| Name and text are off at first | Others may see the screen |
| A follow-up is told once on its day | The server keeps a day and no hour |
| Several of one kind are one message | Twenty chats would be twenty messages |
| No notification of the operating system | The App's present way reaches Windows only. An alert has to work on Windows, macOS and Linux alike |

## Tested

`node --test test/widget_settings.test.ts`: quiet time, own and other chats, muted chats, several at once, restart, follow-ups, an older server. In Chrome on
2026-12-26: the message appears for a waiting visitor and "Open" opens that chat.

## When something fails

- **No connection:** it asks again after 5 s, then slower, at most each 60 s.
- **A server without `widgets.events`:** news is not told; who waits is still asked each minute.

## Pending

| What | Where |
|---|---|
| Notification of the operating system on all three systems | a notification plugin in `app/src-tauri` |
| Quiet outside the office hours | the widget server has to say whether the office is open |
| "Every new chat" misses a visitor who opened the chat before the App was started and wrote after | `widgets.events` |
