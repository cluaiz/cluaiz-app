# Websites & APIs (`src/features/sources/`)

What a project (or Personal) keeps from outside: websites, external APIs and links, each with a note, used by its chats.

## Files

| File | What it does |
|---|---|
| `record.ts` | the record of a source (`source.json`, format `cluaiz.source/1`), its check when read, names and folder names |
| `skillText.ts` | the SKILL.md a chat reads, and the front matter of a page copy |
| `disk.ts` | lists, reads, writes and removes sources with `fs.*` |
| `kinds.tsx` | each kind in the Add dialog: its fields, what is wrong with them, the record they make |
| `apiKey.ts`, `ApiFields.tsx` | an external API's form and its checks; saves its key in the Engine as a connection of the project |
| `ApiPage.tsx`, `EndpointTest.tsx` | one API: change its sign-in, its endpoints, and a test of one endpoint |
| `SourceDialogs.tsx` | Add, and Edit of name, note and folder |
| `SourcesPage.tsx` | the list, opened from the "Websites & APIs" card of `notebook/agents/AgentsFolder.tsx` |

## On disk

```text
<the home's own folder>/.agents/skills/sources/<id>/
  source.json      the record
  SKILL.md         made from the record on every change; an edit by hand is replaced
  pages/<page>.md  a website's copies
```

A linked project uses its folder in the Engine's workspace (`projects.list` `folder`), so nothing is written into the
user's own folder.

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| A source is a skill folder | the Engine already lists skills to a chat and reads grouped folders 4 deep, so chats find a source with no Engine change | `.agents/knowledge/`: the Engine reads nothing there |
| Website text stays in `pages/`, never in SKILL.md | the Engine heads a matching skill with "Follow them:"; text of a website must not stand there | one skill per page |
| Page titles are cut to one line of 80 characters and marked as information | they come from the website too | no titles: a chat could not pick a page from an address such as `/p/123` |
| A change reads the record again and changes run one by one | a refresh takes minutes; a note saved meanwhile must stay | writing the copy the screen holds |
| A key goes only to the Engine (`tools.set_settings`), and the record holds its reference | the Engine adds the key itself; no chat, file or screen gets it back | a key in `source.json` |
| Personal keeps APIs without a key only | the Engine keeps connections per project | a key saved for some project the user did not pick |
| Saving or using a key opens the project in the Engine for that call (`api/engine/projects/inProject.ts`) | `tools.set_settings` and `tools.call` use the open workspace and take no project | asking the user to open the project first |
| A test uses `tools.call` and the Engine's one-use question | an unsaved automation run is refused after the yes (`automation/host/src/approval.rs` checks a saved automation) | `automations.run` |
| Removing an API takes its key back first | a key without its API would stay in the Engine unseen | removing the folder only |
| A name is checked against every skill of the home when it is saved | the Engine keeps one skill per name; a second one would be hidden without a word | checking only the other sources |

## Tests

`test/project_sources.test.ts` (command in `test/README.md`) against an Engine in memory (`test/helpers/fakeSourcesEngine.ts`).

## Pending

| Item | Why open |
|---|---|
| Scheduled refresh | an automation can do it with `web_fetch` and its `refresh` object; no template yet |
