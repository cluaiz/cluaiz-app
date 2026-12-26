# Items of the Library

`useArtifactItems.ts` holds everything the AI made that the Engine keeps: the items, the versions of those that were looked at, and why a
block was not saved. The chat cards, the side bar, the Artifacts page and the Library read this one list.

| Decision | Reason | Not taken |
|---|---|---|
| `artifactsOffered` asks the Engine once | An Engine without artifacts gets no other call, so nothing fails on the screen | Comparing version numbers |
| The whole list is read once, 500 at a time, and then follows the events `artifact.*` | Search, tabs and counts work without a request | A request for each filter |
| A card finds its item by message, extension and size of its versions | The Engine does not give the key back, and no chat message has to be read | Saving again when a chat is opened |
| A save that reaches no Engine is tried again after 2, 10 and 30 seconds, also when the list was forgotten meanwhile (`owner`, not `epoch`) | A restart of the Engine must not lose a page; another address or sign-in ends the tries | Keeping unsaved pages on disk |
| `same` holds the item the Engine named for a page it had already | The Engine keeps the first message on it, so the card of the later answer finds it only here; after a reload its view has Save, which changes nothing in the Engine | Reading every version's text |
| `epoch` grows with another Engine or another user, and everything is forgotten | An item of one user must not be shown to, or saved for, another | |

A chat that the Engine does not keep saves nothing and says nothing. Every other refusal puts "Not saved" on the card; its view has Save.

Tested in `test/artifacts_save.test.ts` (21 tests) and `test/library_list.test.ts` (12 tests) on 2026-12-26.
