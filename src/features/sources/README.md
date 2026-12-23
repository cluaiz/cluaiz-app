# Websites & APIs (`src/features/sources/`)

What a project (or Personal) keeps from outside: websites, external APIs and links, each with a note, used by its chats.

## Files

| File | What it does |
|---|---|
| `record.ts` | the record of a source (`source.json`, format `cluaiz.source/1`), its check when read, names and folder names |
| `skillText.ts` | the SKILL.md a chat reads, and the front matter of a page copy |
| `disk.ts` | lists, reads, writes and removes sources with `fs.*` |
| `kinds.tsx` | each kind in the Add dialog: its fields, what is wrong with them, the record they make |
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
| A name is checked against every skill of the home when it is saved | the Engine keeps one skill per name; a second one would be hidden without a word | checking only the other sources |

## Tests

`test/project_sources.test.ts` (command in `test/README.md`) against an Engine in memory (`test/helpers/fakeSourcesEngine.ts`).

## Pending

| Item | Why open |
|---|---|
| Scheduled refresh | an automation can do it with `web_fetch` and its `refresh` object; no template yet |
