<!-- name: src/features/website-widget/server
description: How the widget is saved to the connected server and read again: the shape, the version, drafts of this computer, addresses. -->

# Saving the widget on the server

The Studio keeps every change in `widget.json` on this computer. A website shows only what was sent to the server with Save. The shape of `widgets.upsert` and
`widgets.list` is in `cluaiz-widget/docs/server-methods.md`.

## Files

| File | Job |
|---|---|
| `widgetConfig.ts` | the App's settings to the server's configuration and back; what counts as saved |
| `widgetServer.ts` | reads, creates and saves; holds the state (`checking`, `problem`, `empty`, `ready`, saving, refused, changed by somebody else) |
| `useWidgetServer.ts` | joins it with the draft on this computer: which of the two is shown, and the copy of the other |
| `saveWords.ts`, `ServerNotice.tsx` | the badge in the bar, and the card that says what to do next |
| `addresses.ts` | websites and the server address: checks, and the three addresses of the snippet |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Save is a button, only the draft saves by itself | A half typed greeting or a slider on its way would be on the website at once |
| The server's version is shown when the two differ. The draft is copied to `widget-draft-<time>.json` first and offered with "Open my draft" | Silently taking either side loses work. When the copy cannot be written, nothing is replaced |
| `widget.json` remembers the id and version it was last the same as (`server`) | It tells edits that are only not saved yet from a draft that is older than the server |
| A save names the version it started from. After a refusal the user chooses which version stays | Taking the last save silently removes the work of the other person |
| A server without versions is asked for `updated_at` right before a save | It cannot refuse an old edit. Between the question and the save a small gap stays |
| Settings that the App does not edit (limits, retention, model, unknown keys) are sent back as they came | A save replaces the whole configuration |
| The server's own address is always added to `allowed_origins`, and shown as its own row | The chat window is a page of the server and writes to it with that origin |
| The public address is stored in `design.app.server_address`; without one the address of the App is used, with a note that it works only on this computer | The App cannot know the public address, and an invented one would be pasted into a website. It never changes the App's own connection |
| The level of Analytics is saved at once by `saveAnalytics`, on the newest version of the server and without the draft; it adds the time zone of the browser when neither the setting nor the office hours have one | It is a setting of the server. With Save, half finished edits of the Studio would go to the website with it |
| `saveSetting` writes one setting of the Settings page at once, on the version that was read, without the draft. After a refusal it reads again and writes once more, unless somebody changed the same setting: then theirs stays and the page says so | With Save, half finished edits of the Studio would go along. Writing over the same setting would remove a choice nobody saw |
| When somebody else saved in between and this computer has nothing unsaved, their version is taken without a question | There is nothing to choose between |
| A setting that is missing in the answer of the server is an error, not "saved" | An older server leaves out what it does not know and says nothing |
| `deleteWidget` leaves the draft on this computer | The widget can be made again from it |
| Pictures are sent apart, and only those the server does not have | The settings are read for every message of a visitor |
| The server's rules are not repeated here. Its message is shown, with words for its field names | Two copies of a rule drift apart |

## Tested

```bash
node --test test/widget_server_save.test.ts        # 10 tests: versions, two windows, a deleted widget, an older server, pictures, problems, addresses
node node_modules/esbuild/bin/esbuild test/widget_server_config.test.tsx --bundle --platform=node --format=esm --jsx=automatic \
  --alias:@cluaiz/ui=./packages/ui/src --alias:@cluaiz/page-builder=./packages/page-builder/src/index.ts --loader:.css=empty \
  --banner:js="import{createRequire as __c}from'module';const require=__c(import.meta.url);" \
  --outfile=node_modules/.cache/cluaiz-tests/widget_server_config.test.mjs
node node_modules/.cache/cluaiz-tests/widget_server_config.test.mjs   # 11 tests: every setting there and back, wrong values, forms, the server's checks on every element and template
node --test test/widget_settings.test.ts           # one setting at a time, a conflict, an older server, delete
```

2026-12-26: all pass. The pages were also used in Chrome against a stand-in server with these shapes, not yet against the real one.

## When something fails

- **No answer, no right, a refused value:** the card says which, the draft stays on this computer, and Save tries again.
- **The answer to a save is lost:** the next save is refused as changed elsewhere, because the server has the newer version. "Save mine instead" ends it.
- **Somebody deleted the widget:** the save says so and the next one makes it again with the same id, so the code on the website stays good.
- **An older server that drops the look:** the card on Installation says so. The look stays in `widget.json`.

## Pending

| What | Where |
|---|---|
| Rules for the AI are stored in `behavior`; the server's AI does not read them | `cluaiz-widget/server/host` |
| Saved replies are in `widget.json`, not in `widgets.canned_*` | `pages/inbox/SavedReplies.tsx` |
| Own CSS, "Show on URLs", "Hide on URLs" and webhook actions are stored and not used on the website | `cluaiz-widget/docs/server-methods.md` |
