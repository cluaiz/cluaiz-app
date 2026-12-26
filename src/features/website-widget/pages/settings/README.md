<!-- name: src/features/website-widget/pages/settings
description: The Settings page of the website widget: what each tab writes, where it is kept, and who may change it. -->

# Settings of the website widget

Five tabs: General, Alerts, Replies and labels, Privacy, Protection. A change is saved at once and "Saved" is said after the server has answered.
What visitors see and how the AI answers is set in Widget Studio only; General links there.

## Files

| File | Job |
|---|---|
| `SettingsPage.tsx` | the bar, the tabs, and what stands there while the server is read, does not answer or has no widget |
| `GeneralTab.tsx` | pause, time zone, links to the Studio, delete the widget |
| `AlertsTab.tsx` | the choices of one person on one computer; the work is in `../../alerts/` |
| `RepliesTab.tsx` | saved replies, labels, steps of a lead |
| `PrivacyTab.tsx`, `findPeople.ts` | how long chats stay, forms that were not sent, export and delete one visitor |
| `ProtectionTab.tsx` | limits, blocked visitors |
| `settingsShape.ts` | which key of the configuration each setting is, limits, time zones, reading a number |
| `settingsHost.ts` | the widget of the server or the sample one, behind the same two functions: save and remove |
| `SettingParts.tsx` | rows, the number field, `useSave` |

## Where a setting is kept

| Setting | Place |
|---|---|
| Pause, time zone, days, unsent forms, limits | the widget on the server, through `saveSetting` (`../../server/README.md`) |
| Saved replies | `widget.json` on this computer, the same list as in the Inbox |
| Labels | on the chats; there is no list of labels on the server |
| Alerts | this browser store, for each person |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Each change writes its own key and sends the rest back as it came | The page does not know every key of a newer server |
| A row is missing when the server has no such setting | A switch that keeps nothing would be untrue |
| Fewer days for chats asks first and names how many chats are older | It deletes chats for the whole team. More days asks nothing |
| Delete widget and delete visitor need a long press; the question says what is lost and what stays | One press is too easy. The text says that the button stays on the website until its code is taken out, because the code on the website draws it |
| A visitor is found by name, phone, email or words, also in archived and blocked chats | The former page asked for an id that nobody knows |
| Somebody whose chat was deleted and whose lead is left is shown with both buttons off and the reason | The server finds a person only by the chat |
| Only an owner or admin changes server settings; others see them with the reason beside | The server refuses them anyway |
| Enter in a number field does not reach the question that it opens, and a field asks once | The same key press answered "Cancel" in the new window |
| The steps of a lead are read only | The server has no method to change them |

## Tested

`node --test test/widget_settings.test.ts`: 14 tests, with the alerts. On 2026-12-26 the page was also used in Chrome against a stand-in server: pause, a limit
over a newer version, a refused save, fewer days with cancel and yes, delete a visitor and the widget with the pointer and with the keyboard, viewer and member.
Looked at in 1440, 1024 and 400 px.

## When something fails

- **A save is refused:** the message says why and the old value comes back.
- **Somebody changed the same setting:** theirs stays and is shown; the next change counts.
- **No answer from the server:** the tab says so with "Try again". Alerts and saved replies work without it.

## Pending

| What | Where |
|---|---|
| A name of the widget for the team, one name or colour of a label for all chats, messages used today | needs methods of the widget server |
| Changing the steps of a lead | needs a method of the widget server |
| Export and delete of a lead whose chat is gone | needs a method of the widget server |
| "New label" opens the list of labels first | `LabelModal` in `packages/ui` |
