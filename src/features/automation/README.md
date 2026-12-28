# Agents section (`src/features/automation/`)

The App's section for everything an AI uses: the global CLUAIZ.md, then Personal and each added project with the
folders of its `.agents/`, their automations, a chat that changes them, and what happened. It is reached from the
rail as "Agents"; the view id and the address stay `automation`.

## How it is laid out

The sidebar has two tabs, Menu and Chat (`components/layout/SidebarMenuChat.tsx`, the one of the website widget). Menu (SDK `SidebarNav`)
has the pages:

```text
Overview · Automations · Used in chat · Helper agents · Runs · Approvals · Connections
```

The agent files of Personal and of each project (`.agents/`) are in Work (`notebook/agents/`), which uses the parts described below.

## Chats of this section

`chat/AgentsChat.tsx` is the Chat tab: New chat, then the chats of this section with their place and time (`SideChats`). They are the App's own
chats and stay in the Chats list too; only a mark says that they belong here (`chat/agentsChats.ts`, `isAgentsChat`):

- `app.section = "agents"` in the chat's record, written with the first save of a chat that is started here;
- `app.automation`, which the Engine writes into a chat that an automation's step keeps.

An older chat without a mark is not listed, because its title proves nothing. The chat stays mounted behind Menu, so a draft is kept, and its id is
in the address (`c`), so a reload opens it again. A chat of an automation opens beside that automation; while it answers, the
open file is read every 2 seconds (`studio/useFollowChat.ts`), but never over unsaved changes. When an answer ends, the lists are read again.

**Automation and chat.** An automation lives in Personal or a project, never inside a chat. What the records prove is shown: the number of chats its
steps keep (`chat/keptChats.ts`) in its row, "This automation" in the editor's Chat tab (those chats, and the chats that started its newest 20
runs), and "Started by" with a link to the chat in the details of a run (`trigger.caller` of `automations.run_get`).

In a chat, the row of a tool call that ran an automation (`automation_<name>`) or saved one (`save_automation`, or a file written to
`.agents/automations/`) names it and has "Open in Agents" (`chat/toolRows.ts`). It is looked for in the place of the chat, because a chat is offered
only the automations of its own project. A command in a terminal that saves one is not recognised.

**What an automation has done** stands above the chats (`chat/histories.ts`, `chat/HistoryRows.tsx`), here and in the Automation tab of the Chats list: one
row for each automation with its last run and the number of runs. The Engine keeps this as a session of kind `automation` with one of kind `run` for
each run (`sessions.list` with these kinds). They have no messages (`last_seq` 0), so the list of chats leaves them out. Chats that a step keeps
have that session as `parent` and stand under it, not a second time below. A click opens the automation with its newest run in the logs; when the
file is gone, the Runs page shows its runs. The rows are not in "All", because they are no conversations: nothing can be read, pinned or
deleted there. The Engine names the default workspace `folder_…`; that is Personal (`homeOfSession`).

Tests: `test/chat_origins.test.ts`, `test/automation_histories.test.ts`, `test/automation_tool_rows.test.ts`.

## The list of automations

`workflows/WorkflowsPage.tsx` groups by where an automation lives (`workflows/flowGroups.ts`): Personal, then each project by name with its count,
in each its folders and then what is in none. With one place chosen, only its folders. A search or another order gives one flat list whose rows name
place and folder.

- **Open and closed** is remembered on this computer. Before the first click everything is open with up to 40 automations, else only Personal.
- **Projects without automations** (`workflows/EmptyPlaces.tsx`) are one closed group at the end of All places, each with New for that project. A
  project whose list is not read or failed is not called empty. A search for a name finds them too; another filter hides the group.
- **Read again:** when the section opens, a page of it is chosen, an answer of any chat ends, or the window is looked at again (at most every 5
  seconds). The Engine sends no event when an automation file changes.
- **Folders are read from the files** (`folders/flowFolders.ts`), because `automations.list` does not return `meta`: one call a file, four at a time,
  those of the open places first, shown while the others are read, and kept until the file's hash changes.
- **A row** (`home/WorkflowRow.tsx`) has the name, one line of text, how it starts, the last result and the switch. Below 700 px of the
  list the second line holds result and start instead of the description. Badges and a tree beside the list were dropped: they repeated the headings.

Tests: `test/automation_flow_groups.test.ts`.

## Places: Personal, a project, or all of them

An automation is kept in Personal or in one project, and cannot be anywhere else. The page bar has one place chooser
(`places/PlaceChooser.tsx`): All places, Personal, or a project. It is kept in the address with the filters of the page
(`automationRoute.ts`): `/automation?s=runs&home=all|personal|<project id>&status=failed`. A section, a place, a tab and an open
automation are steps for Back; a filter replaces the address. `from=all` says that the open automation was opened from the list of
all places, so closing it goes back there. An older `s=activity` opens the Activity tab of Runs, an older `s=chat` the Chat tab. An address with an automation and no
place is an older link: Personal.

- **All places** (`useFlows({ all, places })`). `automations.list` answers one place, so the lists are read four at a time and shown as
  they come (`fewAtOnce`); `automations.runs` without `project` and `personal` answers every place in one call (`EVERY_PLACE`). A place
  that fails is named with Try again and the others are shown. After an action, or when a run ends, only the list of its place is read again.
  The watch of a running run reads the runs only, not the lists.
- **Keys.** Two places can hold the same name, so rows, selection, busy state, folders and counts use `flowId` (place and name).
  A project's folder can be the folder open in the Engine, which then lists the same files as Personal's: such a file is shown once, as the
  project's. A run names its place by a folder (`placeOfRun`), compared without case, slashes and the `\\?\` start.
- **New** asks for the place first (`places/NewDialog.tsx`), beginning with the one on the page, then opens the canvas, the short form of an
  automation for chats, or the file picker, each saving to that place. The editor's bar names the place.
- **No move between places.** The Engine has no method for it. Saving in one place and deleting in the other are two calls: a failure
  between them leaves two copies, and the run history, state and links of other automations would be lost.
- `core/router.ts` clears the parameters of other views when the view changes. `q`, `status` and `tab` are used by more than one view, so
  the address that already shows a view keeps its own.

Tests: `test/automation_places.test.ts`.

## Runs and Activity

`runs/RunsPage.tsx` has two tabs, because both answer "what happened". It uses the SDK `DataTable`, a list of two lines below 720 px, and the
details beside the list from 1000 px, else in a panel over it. The open run is in the address (`run`), so Back closes it.

- **Who filters** (`runs/runFilters.ts`). The Engine filters by automation, place, status and first day (`name`, `project`, `status`,
  `since`), over every run it has. Words, what started the run, and the last day of a time are filtered here, because
  `automations.runs` has no field for them. Then 200 runs are read at a time, and the line under the table says how many of the runs read
  so far match and that older ones are not searched yet (`coverage`).
- **A row** says why a run failed: the step and its error, or what it waits for. One word for each status everywhere (`statusWord`).
- **Details** (`runs/RunDetail.tsx`): the steps with what went in and came out (the editor's `RunData`), Run again from the start or from a step
  (`automations.rerun_from`, which keeps the start data), and Stop for a run that goes on (its Engine task is cancelled).
- **The sidebar's counts** come from a call of their own (`runs/useLiveRuns.ts`: queued, running and waiting runs), since the list on the page can
  be narrowed. It is read again every 4 seconds only while a run goes on.
- **Activity** (`runs/ActivityTab.tsx`, `runs/activity.ts`): one day with every line of `activity.day`, or one month with the totals of
  `activity.month`. The Engine keeps its days in UTC, so a day of this computer is put together from the two UTC days that hold it; a month is the
  Engine's and the page says so. Only automation lines name a project: the other lines name a session, and the place and the chat's name come
  from the chat list. A line whose chat is gone has no place and shows only with All places. The Engine gives no lines for a month.

Tests: `test/automation_run_filters.test.ts`, `test/automation_run_pages.test.ts`.

## Approvals and Connections

- **Waiting** (`approvals/ApprovalsPage.tsx`, `approvals/asks.ts`). The requests of `approvals.list` that automations made, each with what it will do in
  plain words (`askText`), the exact request, who asks and until when. A request names its place only through its run, so the live runs are read
  for every place. A request whose place is not known is shown in every place, and the page says how many wait elsewhere: something that waits
  for a person must not be hidden by the place chooser. An approval step is a waiting run and a request too; it is one entry (before, it was
  counted twice). Runs that wait for a time or an event are not the person's work and are only named with a link to Runs.
- **History** shows requests that got no yes, read from failed runs (`refusalOf`: `error.kind` `approval_rejected`, or `timeout` with the
  question). For an approval step the Engine keeps who said no, the note and the time. For an HTTP or database call it keeps no more than "not
  approved". An approved request is only in the step records of its run, and no list of them exists, so the page says where they are.
- **Connections** (`connections/ConnectionsPage.tsx`) belong to one project, so the page works in one project; in Personal it says why and offers
  the projects. `tools.get_settings` gives back a name and whether a key is saved, so address, kind and methods cannot be shown, and there is no
  safe call to test a connection. "Used by" is read from the files of the project's automations (`useConnectionUse.ts`: four at a time, each once
  per change). Removing one names the automations that will fail.

Tests: `test/automation_asks.test.ts`.

## Overview

`home/AutomationHome.tsx` answers "what needs me" first. Its rules are in `home/overview.ts`.

- **Four counts**, each naming its time and opening the list behind it: waiting now, failed today, running now, worked today. Today begins at
  midnight of this computer, as "Today" does in Runs, so a count and its list agree. The runs come from one call for the last 24 hours, 200 at
  most; with more than that the count has a `+`.
- **Needs you**: the open requests with Approve and Deny, automations whose newest finished run of today failed (one that worked again
  since is left out; cancelled runs say nothing), and automations that cannot start: an error in the file, or a permission to give (Review
  opens the same question as the switch). The bars beside a failed one are its last results in these 24 hours, at most 10.
- **Running now** and **Next by schedule** (automations that are on, by the Engine's `next_at`), then the six automations changed last. Six,
  because each card reads its file for the picture of its steps (`home/FlowCard.tsx`); all of them are in Automations.

Tests: `test/automation_overview.test.ts`.

## Helper agents

A helper agent belongs to one chat: the Engine keeps it in that chat's folder and offers the chat's model the tool `agent_run` to give it a task
(`api/src/handlers/chat/agent_tool.rs`). It is not an automation, so it has a page of its own (`helpers/`).

- **One call for the list** (`useHelpers.ts`, `api/engine/agents/agents.api.ts`): an agent's conversation is a session of kind `agent` with the id
  `<chat>/agents/<name>`, so `sessions.list` with `agent` and `chat` gives every helper with the name and project of its chat. `agents.list`
  answers one chat only; with hundreds of chats that would be hundreds of calls. An Engine without the `kind` filter answers `-32602`; then every
  session is read and sorted here. It is read only while the page or the form is open, 5,000 sessions at most, and the page says how many are left out.
- **Place.** A helper's own header has no project; it is in the place of its chat. One whose chat is not in the chat list (a run of an automation can
  have agents) has no place and shows only with All places.
- **Details** come from `agents.get` for the opened one. An agent that the Engine made for a background task (`role: job`) is said to be one and
  cannot be changed here.
- **New and Change** use `agents.set`. It changes an agent that is already there, so a new one first reads that chat's agents and a taken name is refused.
  Tools are all or none: the Engine keeps a list of tools but only acts on `none` (`api/src/cep/methods/agents.rs`, `ask`).

Tests: `test/automation_helpers.test.ts`.

- **Paths** come from the Engine: `workspace.get` gives the Cluaiz home and the default workspace
  (`files/useAgentsPaths.ts`); a project's folder comes from `projects.list`. Nothing is guessed in the App.
- **Homes.** Personal or one added project is open (`store/workspace/useAgentsHome.ts`); every automation call
  names its project (`automationProject` in `api/engine/automation/flows.api.ts`).
  Runs follow the home too: a project's lists send its id, Personal's send `automations.runs` `personal: true` (only
  the current folder's runs; without it the Engine lists every project's runs). An Engine from before that field
  answers -32602 unknown field once per address; then the App keeps the runs whose `project` is the `workspace.get`
  folder, and shows the whole list when the folder cannot be read or a run names no project. Overview,
  Automations, Runs, Approvals (`useFlows.ts`) and an automation's own runs in the editor (`studio/useFlowRuns.ts`)
  use this call. The Engine answers 20 runs a page with a `next` cursor: the Runs page shows a "Show older runs"
  button (`runs/RunsPage.tsx`) and the editor's logs bar a History icon (`studio/RunLogs.tsx`). A click shows 20 runs more:
  the list counts how many runs it shows, and every read (a click, a refresh, the 2-second watch of a running run)
  reads that many again from the newest (`readRuns` in `runPages.ts`) in one `automations.runs` call with `limit` up to
  200 (the Engine's maximum; more than 200 follow `next`), and replaces the list. So the list never has a gap, a run
  further down shows when it ends and the watch then stops, and removed runs leave the list. Before, older pages were
  added once and kept: more than a page of new runs or a refresh during a click left runs that could never be loaded,
  a running run on an older page was watched for ever, and a home change during a click mixed two homes' runs; then
  every poll made one call per page shown (10 calls for 200 runs). An answer for another home or automation, or one
  overtaken by a later read, is dropped. A failed click takes its 20 runs back, so the next click adds 20, not 40.
  When the cursor's run was removed, the Engine starts again from the newest page: a page that repeats a run already
  read is dropped and the cursor stays at the last run read (before, a new run on top was put at the bottom and the
  cursor went back to the top). The button is gone when `next` is empty. Covered by
  `test/automation_run_pages.test.ts`. With an Engine from before `personal`, pages are filtered after the Engine cut
  them, so a page can come out short or empty with a `next`; the read goes on through such pages until it has the runs
  it wants or the Engine has no more (before, an empty page ended the list, so Personal runs further back never showed).
  A run whose `project` path is written differently from the `workspace.get` folder is left out; when the folder cannot
  be read or a run names no project, other projects' runs are shown too. Checked in Chrome with a stand-in Engine of 45 runs (port 8024,
  `*:8000` refused): Runs page 20, 40, 45 and the button gone; the editor sent `after` run_26 then run_06; the
  committed code before this showed 20 with no button. An open editor
  (`studio/FlowStudio.tsx`) keeps the home it was opened in: its reads, checks, saves, switches and runs go through
  `flowsIn(home)`. The editor's `key` holds the home and the automation, so Back or Forward to another home opens that
  home's editor (after the question about unsaved changes) and a save goes to the home in the address. The automation
  listed in a home keeps that home for every action on it (`homeOfFlow` in `useFlows.ts`): Remove (one or many), on
  and off (one or many, and the permission question), Run and Move to folder go to the home the list was read in, even
  when another home was chosen before the dialog was confirmed. Before, a Remove dialog opened in home A deleted the
  same-named automation of home B (`test/automation_home_actions.test.ts`: before `automations.delete` project `B`,
  after `A`). The automation
  named in that address is looked up only in the list read for its home (`readHomes` from `useFlows.ts`); before, Back
  from home A's list to home B's automation looked it up in A's list, still on screen, showed "Automation onlyB was not
  found" and dropped it from the address (Chrome, stand-in Engine, port 8024 with `*:8000` refused: before
  `afterBack ?home=B` and that toast; after `?home=B&flow=onlyB`, no toast, `automations.get onlyB` in B). Checked in
  Chrome with a stand-in for the Engine: a new and a saved automation, each with the address and the last chosen home
  different, Back between homes, and a refresh. The step panels read the same home (`studio/editorHome.ts`,
  `useEditorHome`, set by `FlowStudio`): the run step's project list and its automation's inputs, the events other
  automations send, the HTTP connections, the file body's `project_id` and the Chat tab. Before, they read the home
  chosen at that moment, so they could read another project's automations or write its id into the file. Checked in
  headless Chrome with a stand-in Engine on port 8023 (port 8000 refused): with Personal chosen and the editor's home
  P, a run step's inputs and the event list read automation files of P (before: Personal).
  Personal and each project are
  one row that opens its whole `.agents/` folder. Separate rows for AGENTS.md, Rules, Skills and Memory were dropped:
  they showed the same files the folder page shows. A project is added by the mark `app.agents = true`, saved with
  `projects.update` (`projects/useAgentsProjects.ts`); the + opens `projects/AddProjectDialog.tsx` (pick from the
  workspace, make a new project, or import a folder with `projects.link`).
- **Home page** (`notebook/agents/AgentsFolder.tsx`): a home opens on one card per fixed part of its `.agents/`
  (Instructions = AGENTS.md, Rules, Skills, Memory, Automations). There
  is no search, view, filter or + here, and the word `.agents` is not shown: the Engine reads nothing else in that
  folder, so the top is fixed. A part opens in the Work page's file browser (`notebook/disk/DiskFolder.tsx`) with
  only what fits it: Rules and Skills take folders, Memory does not (the Engine reads it flat). New files start from
  a template (`TEMPLATES`): a rule with `trigger` and `description`, a skill with `name`, `description` and steps,
  a fact with the fields `workspace/memory.rs` writes, AGENTS.md with headings.
- **Gear** (`settings/HomeSettings.tsx`): a project's Engine record (`project.json`) as fields, then the
  `agent_files.json` choices as switches, never as JSON.
- **Page editor** (`notebook/editor/MarkdownFileEditor.tsx`): Markdown opens in the Work page editor and saves itself
  800 ms after a change. Front matter shows as fields; what is not a one-line text stays as written. A file whose
  words would change in the page editor (a comment, raw HTML) opens as text instead.
- **A linked project** shows the `.agents/` of the folder it links. The one Cluaiz keeps for it holds only
  `project.json` and its automations, and the `automations` folder already opens those; a switch between the two
  folders was dropped because it showed `project.json` with no meaning for the user.
- **Info button** (`home/AgentsGuide.tsx`) at the top of every page: the folder tree, the five parts, what a chat
  gets, the templates, and what not to make (other folders, a SKILL.md in a grouping folder, folders in memory). Each line is what the
  Engine does today; change it when the Engine changes.
- **Code editor**: a file that is not Markdown opens in the SDK `CodeEditor` (`notebook/disk/DiskFileView.tsx`),
  in Work too.
- **Ask AI** opens the App chat beside the files with the open file in its message box; a change the AI makes shows in
  the open page.
- **An open automation** (`studio/FlowStudio.tsx`) puts its nodes panel (`studio/NodePalette.tsx`) in the App
  sidebar in place of the section menu; the toolbar's back arrow brings the menu back. On a phone an automation opens on its
  canvas; a + shows the nodes in its place, and a chosen node or Close goes back to the canvas. The bar leaves out Redo and Tidy up there, so that Save fits.
  With a finger (`pointer: coarse`, end of `canvas/flowTheme.css`) every control has 40 px of the screen at the usual zoom, without areas that overlap; when a large
  automation is drawn below about 70%, the areas of its dots get narrower with it, so that cards stay free to tap. A tapped card shows its buttons, a tapped line its + and remove, a tapped model or tool under a card its remove button, which stands beside that round card: a second tap on it removes nothing. The panel has a search box and
  category tabs, grouped the way n8n's nodes panel groups its nodes: All, Triggers, AI (`ask`, `agent`), Flow (branches,
  loops, `wait`, `run`, `emit`, `return`, `fail`), Data (`set`, `code`), Human (`approve`), Tools (installed tools) and
  Engine (methods from `automations.nodes`). A click adds the node after the selected step (or where + was pressed);
  a drag drops it onto the canvas. Tabs that do not fit go into the SDK `Tabs` "More" menu. Without a sidebar the panel
  floats over the canvas behind the toolbar's +, as before. Check: `CLUAIZ_ACCEPTANCE_EXE=<cluaiz.exe> node
  .agent/automation-nodes-browser.cjs` (29 checks on 2026-12-20, isolated home and port; screenshots in
  `.agent/automation-nodes-proof/`).
- **Dropping a node** (`canvas/FlowCanvas.tsx`). While a palette item is dragged, the drag image is the step card
  itself (`NodePreview` in `canvas/FlowNodes.tsx`); over a line that can take a step, the line lights up. Let go on a line,
  the step goes into the file at that line's place (between the two steps) and the layout places it. Let go on empty
  canvas, the step stays where it was let go (its place is written to `ui.cluaiz.positions`, as a moved node's is) and
  goes into the file after the nearest step above it, or first when no step is above. n8n leaves such a node
  unconnected; a flow file has no unconnected steps, so it joins the order instead. The line is found with
  `document.elementsFromPoint` (the edge's wide hit path or its "+"), not by measuring paths.
- **No jump after a change.** ELK lays the graph out asynchronously. Before, a new node was drawn at 0,0 until the
  answer came and every node then jumped. Now a new node starts where it was dropped, else under the node before it,
  and when the layout answers every node slides there (none with reduced motion). The slide eases in and out
  (smoothstep) and lasts 220 ms, longer for a long move (`settleFor`: up to 600 ms), so its fastest frame moves about
  60 px (`STEP_PX`). The cubic ease-out it used before covered 40% of the way in the first 34 ms frame: a 288 px move
  leapt 114 px in one frame, and the browser check failed on some runs (99, 114 px; limit 100). Worst case with every
  frame at 34 ms, old and new: 200 px move 79 / 46 px, 400 px 158 / 59 px, 1000 px 396 / 85 px. The browser check
  records node places every frame after a click-add: on 2026-12-22 the largest move in one frame was 39 px over 8
  frames, and no node was drawn at 0,0. The slide sends the next places only when the last ones are drawn (`draws`),
  and counts a slow frame as 34 ms, so it never runs on unseen. The slide's clock starts
  at its first frame: a frame's time can be older than the change, which gave a negative step and drew a node far
  behind its start for one frame (seen after a drop: 181 -> 166 -> 184).
- **Moving nodes.** A dragged node follows the pointer exactly and goes onto the 8 px grid (`GRID` in
  `model/layout.ts`) when let go, sliding there. React Flow's own `snapToGrid` was dropped: it snaps the pointer and then
  the node, so a node trailed the pointer by up to 1.5 cells. ELK places land on the same grid. Every node a drag moved
  (a whole box selection, Shift and drag) is written in one change; before, only the node under the pointer was
  written and the others jumped back.
- **Lines** (`studio/flowActions.ts`). A line on the canvas is what the file says: a step waits for the step above it,
  for the steps in its `needs`, or for nothing with `needs: []` (Engine `run/step.rs`: then it starts with its list,
  and is drawn from the trigger). A line goes from any output to any step (`link`), but the Engine's format holds a step
  in one list and lets it wait only for steps of that list, with no circle (`validate/graph.rs`), so what is written
  depends on where the two are:

  | The line goes | What the file gets |
  |---|---|
  | from a plain output (or a loop's "done") to a step of the same list | the step waits for that one too (`needs`) |
  | from a branch output or a trigger to a step of the list it starts | the step starts with that list (`needs: []`) |
  | from a step kept apart to a step in the flow | nothing the Engine reads: the line is kept in `ui.cluaiz.lines` and drawn fainter; it becomes a real one when a line reaches the step it comes from (`wakeLines`) |
  | from any other output, such as a branch or a step inside one | the step and those after it move behind that output; the old line goes and a note says so |

  A line between two steps kept apart is kept the same way, and a line that goes with another one is always said in a
  note (`link`'s note, `wakeLines`' `tell`, `removalNote`). Removing a step joins the steps around it, as n8n does
  (`removeNodes`). A step whose only line is removed goes apart; until 2026-12-21 it kept `needs: []`, which the start leads to.

  Only the line that was drawn appears. Until 2026-12-21 a line from a step kept apart also started that step with the
  run, a card moved near an output joined it, and the last step written led to the "+" though another step waited for
  it, so lines came up that nobody drew. A "+" now waits for every end of the list (`InsertAt.waits`), and `return`
  and `fail` have no output, as the run ends there (`endsRun`; with a `when` they can be passed, so they have one).

  Refused, each with its reason in a note: a circle, a line from a step inside a container to that container, a line
  that is there already. Before 2026-12-21 every line of the last row was refused without a word: of the 42 card pairs of
  an automation with a branch and a loop, 3 could be joined; now 23 can, and the other 19 are the refusals above.
  Joining lists by copying the step into both was not taken: two copies drift apart.
- **Pulling lines.** A line can be let go anywhere on a card, and can be pulled backwards from an input: then it starts at
  the output nearest to the pointer. The arrow end of a drawn line can be pulled onto another card (`relink`, one undo
  step) or let go on empty canvas, which removes it. Let go on a note, a closed group, the "+" or outside the canvas it
  stays, and a note says why (`landed`): a line removed by a small miss takes steps out of the run. n8n has no pulling of a
  drawn line; only the arrow end takes it here, so a pull next to an output still draws a new line.
- **Removing lines.** A click selects one line; Delete, or its remove button on hover, removes it (`removeEdge`): a `needs`
  entry goes, or the step and the steps that follow it go apart; steps of that list that do not follow it stay, and so
  does one that waits for another step too (its line from the removed step is kept in `ui.cluaiz.lines`). So pulling the
  arrow of a -> b onto x in a -> b -> x changes that line only: b -> x is still drawn, fainter. Of two branches
  that meet in a step, the other one keeps the step. A card left without a line stays where it is drawn (`stayPut`), and
  when more steps than the one the line led to leave the run, a note names them. The "When the run fails" card stays when
  its last step is taken away (`on_error: []`, which the Engine accepts), so the step can be drawn back. A
  loop's way back is the loop itself: it stays, and a note says so. The file keeps `needs` only when it says
  more than no `needs` does, so drawing a removed line again gives back the same text. Every change is one undo step.
  A step that waits for a branching step is drawn from the ends of its branches, for a loop from "done".
  n8n removes lines only from the hover toolbar; Delete there removes nodes only (`Canvas.vue` `onDeleteSelection`).
  Check: `CLUAIZ_ACCEPTANCE_EXE=<cluaiz.exe> node .agent/automation-canvas-browser.cjs` (sections 1-6 on 2026-12-20:
  zoom 1.2 and pan, then drag: largest slip 0.5 px over 26 moves, no frame off the path after letting go; line made,
  circle refused, select, Delete, Ctrl+Z, Ctrl+Y; save, Engine validation, reload with the same places and lines).
  The same script against the code before (`CANVAS_SOFT=1`) gave 9 passed and 10 failed.
- **Selection.** The selection is React Flow's own (click, Ctrl+click, Shift and drag, Ctrl+A); the studio's one
  `selected` id (for the node window) replaces it only when it changes from outside, such as a new step from the panel.
  Before, every redraw set "selected" from that one id, so a Ctrl+click or box selection was lost at the next frame.
  Delete removes every selected step and trigger as one undo step. The browser script's section 7 checks this
  (34 checks in all on 2026-12-20).
- **A line let go on empty canvas** (`FlowCanvas` `onConnectEnd`, `flowActions.placeAfter`) readies the nodes panel:
  its note says "Adding after <step>" and its search takes the keyboard, as n8n opens its node creator for the
  connecting node (`Canvas.vue` `onConnectEnd` → `NodeView.vue` `onCreateConnectionCancelled`). The picked step goes
  at the end of the source's list with `needs: [source]` and stays where the line was let go; the alternative, right
  after the source, would make the step that followed it wait for the new one and change its order. From the last
  step no `needs` is written (it waits for the step above anyway); from a trigger it is `needs: []`. Escape or a click
  on empty canvas cancels. n8n shows a "+" only on an output with no line (`CanvasHandleMainOutput.vue`
  `v-if="!isConnected"`); here every free output already runs to the end "+" node, so no extra "+" was added.
  The browser script's section 8 checks this (42 checks in all on 2026-12-20; the same script on the code before:
  39 passed, 3 failed). After a pick the search is emptied, as n8n's node creator starts empty each time.
- **Copy, cut, paste, duplicate** (`FlowCanvas` clipboard listeners, `flowActions.copyText` / `pasteEdit`). Ctrl+C and
  Ctrl+X put the selected steps and triggers on the clipboard as a piece of flow YAML (`on:`, `steps:`), in file order;
  Ctrl+V reads that, a bare list of steps, or a whole flow file, and puts the steps after the selected step (else at the
  end of `steps`) and the triggers at the end of `on`; Ctrl+D does both at once for the selection, after its last step.
  Every copy gets a new id; `needs` and `steps.<id>` references inside the copied group follow the new ids, and `needs`
  on steps outside the group are left out (n8n keeps only the connections inside a copied group). The step that
  followed the paste place has its wait written out (`needs: [the step above]`, or `needs: []` for the first), so no
  line already drawn changes. Copy and paste use the page's `copy` / `cut` / `paste` events, as n8n's `useClipboard`
  reads a paste (n8n writes with `navigator.clipboard`): no clipboard permission is asked, and copying text in a field
  or from the page is left alone. Each is one undo step. Browser script section 9 (59 checks on 2026-12-20; on the code
  before, 4 failed: Ctrl+D copied one node, Ctrl+C copied nothing, Ctrl+V and Ctrl+X did nothing).
- **Zoom keys**, without Ctrl and not while typing, as n8n's canvas keymap: `=` or `+` zooms in, `-` zooms out, `0`
  goes back to 100 %, `1` fits the flow (padding 0.2, at most 100 %). Browser script section 10.
- **Arrow keys** move the canvas, 80 px a press, also while a card is selected; not while a list, tab, menu, dialog or
  the settings panel has the focus, as those use them, nor when the focus and the pointer are both outside the canvas. With Ctrl they walk the lines (`model/traverse.ts`): left and
  right to the node before and after, up and down through the nodes that share one; Shift with left or right selects
  everything before or after. n8n walks with the plain arrows; here they are what the wheel is, a way to look around.
  React Flow's own arrow nudge (5 px per press) is off (`disableKeyboardA11y`): it moved a node without writing it.
- **F2 or the menu's Rename** (`studio/RenameDialog.tsx`, `flowDoc.renameId`) gives a step a new id everywhere the file
  names it: its `id`, every `needs` entry, every `steps.<id>` in a text and its moved place, comments kept; only whole
  names change (`steps.b`, not `steps.bb`). The Engine's id rule (`format/check.rs`) and a name used twice are refused
  as it is typed. A trigger gets its `id`. One undo step. Browser script section 11 (70 checks on 2026-12-20; on the
  code before, 5 failed, among them the 5 px nudge).
- **Moved and laid-out nodes never cover each other** (`model/layout.ts` `clearOf`). ELK does not know where nodes
  were moved by hand, so a laid-out node could sit on a moved card. A laid-out node that would cover a moved one now
  goes below it (24 px room beside, 64 px below, the layout's own room between layers), and the nodes under it make
  room in turn. Moved nodes stay where they were put; two moved nodes may cover each other, as in n8n. A line let go on
  empty canvas gets the same treatment for its new step, as n8n places it (`useCanvasOperations.ts`
  `resolveNodePlacement` -> `nodeViewUtils.ts` `getNewNodePosition`); a node dropped from the panel stays exactly
  where it was let go, as n8n keeps a dropped node's place (`normalize: false`). The browser script checks that no
  node covers another after the drags, a cut, a reload and the let-go steps (49 checks on 2026-12-20; on the code
  before, 4 of those failed: b under c, b under the end +, a under the new step).
- **A card's toolbar and the right-click menus**, as n8n's `CanvasNodeToolbar.vue` and `useContextMenu.ts`. A hovered
  card shows its toolbar above it (`canvas/FlowNodes.tsx` `NodeBar`). A right-click on a card opens
  Open, Run again from here, Rename, Copy, Cut, Duplicate, Move up/down, Select all, Clear selection and Delete; on one
  of several selected cards (or on the selection box) the menu acts on all of them ("Delete 2 selected"). A right-click
  on empty canvas offers Add a step here (the nodes panel waits, and the step stands where the canvas was clicked, moved
  down only if it would cover a card), Paste, Select all, Clear selection and Tidy up. The menu's Copy and Paste use
  `navigator.clipboard`; when the WebView refuses it a message asks for Ctrl+C or Ctrl+V. Browser script section 12
  (84 checks on 2026-12-20; on the code before, section 12 stopped at its first check: no toolbar existed).
- **n8n's node look and direction** (2026-12-20). The flow runs left to right (ELK `RIGHT`); a step or trigger is a
  100 px square with its kind's icon, its name, subtitle and marks under it, outside the box (`LABEL_ROOM` keeps room),
  as `CanvasNodeDefault.vue`. A trigger is round on its left with a bolt before it; a turned-off node is faded with a
  line through it. Lines are curves forward and square-cornered going back (`FlowEdge.tsx`).
- **Card toolbar**: Run (again from this step when a run is shown, else the whole automation), Turn off/on (a step
  gets `when: false`, which the Engine skips; a trigger `enabled: false`; a step with its own `when` is left alone),
  Delete, Ask the chat (the file and the step go to the chat beside, the `insert-chat-context` event), More actions.
- **Mouse as n8n on a desktop**: a drag on empty canvas draws a selection box; the middle button, or a drag while Ctrl
  or Space is held, moves the canvas (the pointer turns into a hand); the wheel moves it up and down, with Shift left and
  right, a trackpad every way (`panOnScroll`), and with Ctrl it zooms; the pointer is the plain arrow
  on empty canvas. Ctrl + = - 0 and Ctrl + wheel over the canvas zoom the canvas, not the App: `core/appZoom.ts` leaves
  `[data-own-zoom]` alone. A card's toolbar shows on hover only; the box around selected cards keeps 12 px of room.
- **Selection bar** (`canvas/FlowGroups.tsx` `SelectionBar`), as n8n's `CanvasSelectionToolbar.vue`: over two or more
  selected cards, Group nodes, Move to a new automation (a name, then Copy into it or Move into it: a new file with those
  steps, a manual trigger when none was picked, `needs` cut to the steps that came along; Move takes them out only once
  the save worked), Delete, Ask the chat about them.
- **Groups**, as n8n's `CanvasNodeGroupTitleBar.vue`: kept in the file's `ui.cluaiz.groups` (name, icon or emoji from
  the App's picker, a description shown under the name, closed or open, member ids; a step rename renames it there too). A group is a card behind its
  members: a title bar over a dashed box that fits the cards and their names. The title bar drags the whole group, a
  click on it (or the chevron) closes or opens it, a double-click changes name and icon; Ungroup, Move to a new
  automation and Ask the chat show over it on hover only. A closed group is a card as tall as a step whose title bar
  stays exactly where it was (moving it to the box's middle looked like a jump and the next click landed elsewhere); under
  the bar a row shows each member's icon, and during a run the running member pulses, finished ones turn green or red
  and the group gets the running ring. Its cards fade out, their lines go to it, and a "+" after them stands right after
  it. A card leaves its group from its menu (Remove from group) or by being dragged wholly out of the box; a card
  dropped inside another group's box joins it; a group left empty goes away. Its size and handles are given to React Flow, not measured: a node given again without them loses its
  measured handles, which dropped every line to a closed group.
- **Adding a step stands where it was asked for**: the "+" pressed (the step takes its place and the "+" moves on), the
  middle of the line whose "+" was pressed, right of the selected step (n8n `getNewNodePosition`) when the nodes panel
  is used with no "+", or right of the last step. Before, the step went where the layout put it, far from cards the
  owner had moved.
  A node without a place of its own stands from the node before it (`model/layout.ts` `aroundPinned`), and only a place
  the pointer chose is written to the file. Before, each added step was pinned while the others were laid out again,
  which drew rows broken diagonally. The helper cards have ids no step can have (`flow:start`, `flow:add`,
  `flow:failure`): a step named `start` used to take the start card's place and vanish.
- **A run started here plays step by step** (`studio/runPlayback.ts`): steps in the order they started, one at a time
  shown running for 450 ms (card spins, a light moves along the line into it), then its real result; lines the run
  passed turn green; the running card has a light turning around its border (n8n's running ring) and a finished one a
  short green pulse; the Run button says Running with a spinner meanwhile. A run picked from the list shows its results
  at once. The run is read every 400 ms while it goes. Toolbar icons are plain (the animated ones grew on hover). A
  line let go anywhere on a step's card joins it, not only on its input dot. The pointer is the plain arrow over cards
  and a pointing hand over a group's title bar (a click closes or opens it); the closed hand shows only while held.
  Context actions and the run status map are memoized so a run poll or a drag does not redraw every card and the
  nodes panel (headless run: 56 fps, worst frame 67 ms, before 53 fps and 117 ms). Browser script sections 15 to 22
  (114 checks on 2026-12-20).
- **Steps kept apart, as n8n's unconnected nodes** (`ui.cluaiz.loose` in the file, `LOOSE` in `model/flowDoc.ts`): the
  format has no step that nothing reaches (every step in `steps` runs), so a step with no line in lives in the App's
  part of the file, which the Engine does not read, and does not run. It gets there when a palette item is let go away
  from every output, when it is added from the canvas menu, or when a line into a step is removed (that step and the
  steps that follow it go apart as one chain, written as they were, comments kept; no step left waits for them).
  A line drawn to a step of the chain moves it back in after that output
  (`link`, also from a branch output: it starts with that branch). The card says "not connected". Chosen over
  `when: false` with `needs: []`, which still ran as a skipped step and was drawn from the trigger.
- **Drop preview** (`canvas/DropPreview.tsx`): while a palette item is dragged, the output it would join (the nearest it
  is right beside: 24 to 200 px right, 80 px above or below) gets a dashed line to a dashed card, and a note says
  "Joins after X" or "No connection: it does not run until you draw a line to it"; let go, it is made so. A card that
  is only moved never joins anything.
- **Inputs of a step** (`model/slots.ts`, drawn by `Slots` in `canvas/FlowNodes.tsx`), as n8n's AI agent has inputs
  besides its line (`Agent/V2/utils.ts` `getInputs`). An `agent` has Model, Tools (needed), Data and Answer; an `ask`
  Model, Tools, Data and Answer; an `approve` Notify; other kinds none. Each is one field the Engine already reads (`model`,
  `tools`, `with`, `output_schema`, `notify`), so the file has nothing new and the settings panel shows the same
  values. What an input holds stands under the card as a round card with a button that takes it out. They are part of
  the step's card, not nodes of the graph: they have no place, line or run of their own to keep right. The layout
  gives such a card the room of its whole row (`slotRoom`). An `ask` has Tools too (up to 3 rounds, `ask.md`). The
  chat a step keeps its exchange in (`session`) is a field of the node window, not an input: it is one chat.
- **The nodes panel shows what fits** (`NodePalette` `only`), as n8n's creator opened from an input
  (`openNodeCreatorForConnectingNode`): the "+" of an input lists only its own kind (models, tools, what this step can
  read, answer shapes); a "+" on a line everything but triggers. A model or tool let go on a card goes into the input
  it fits. A model step added after a step reads that step's output (`readsBefore`): in n8n the line carries the data,
  here `with` names it. As the first step of a
  branch it reads what the step around it waits for, in a loop's body the item, in error steps the error (`readFrom`):
  the Engine refuses the step around it there. That value follows the line (`followReads`): when a line or a step goes and
  the step can no longer read it, it names the step waited for now, or goes. A value written in any other form stays.
  Changes in an input are written in place: comments between tools stay, a `with: *alias` gets a copy of its own first.
- **Mini map and search by the zoom buttons**: the map shows while the canvas or a card moves and goes 1.5 s after
  (n8n: 1 s), or while the pointer is in its corner; under the pointer it stays. Its button turns it off, and then it
  never shows; the choice is kept (`cluaiz_flow_map`). Ctrl+F over the canvas or the search button finds cards by
  name, id, kind or detail, dims the rest, Enter and Shift+Enter step through, Escape closes. The buttons' icons are
  line icons (React Flow fills its own svgs; ours are kept unfilled).
- **Logs under the canvas** (`studio/RunLogs.tsx`, `studio/RunData.tsx`, as n8n's `LogsPanel.vue` and `RunData.vue`):
  pick a run; its result and time; each step it reached in start order with its time from the start, how long it took,
  its rounds (×N) and retries; the picked step's input and output side by side, each as a table, JSON or schema, with a
  search that marks what it finds, an item count and copy; a click on a field copies how the next step reads it
  (`${{ steps.<id>.output.<field> }}`); loops show each round; errors show in full with their tries. A step opens its
  settings or runs again from it (`automations.rerun_from`); arrow keys walk the steps; the top edge drags the height,
  a button makes it tall. A run started here opens it. The run picker moved here from the toolbar.
- **A run is read whole** (`api/engine/automation/flows.api.ts` `runGet`): `automations.run_get` gives at most 1000 step
  records a call (200 when not asked) and a `next` cursor; the App follows it to the end (at most 50 calls), so a loop of
  250 rounds shows all 250 (the first page alone stopped at 200). The run's `trigger` (what the trigger brought) shows in
  the Output of the trigger that started it: by its id, or, for a run started with Run (no id, `by: cep`), in the first
  trigger of that kind; the other triggers list what they would bring. Quick-wins browser script sections 2 and 3.
- **Nodes panel as the API Explorer's list** (`studio/NodePalette.tsx`, SDK `AccordionGroup`): filter tabs, then folding
  groups with counts (Triggers; AI (`ask`, `agent`); Tools
  with each MCP connector's tools, skills and each plugin's tools from `automations.nodes` `source`; Flow; Data; Human;
  Engine methods by namespace). Compact folds all; folds are remembered. Enter in the search adds the first match.
  Under the list, Details shows what the pointed row adds (its step as written, its own fields first); it is drawn on
  its own after a 90 ms rest so the
  list is not drawn again on every hover, and its chevron folds it away.
- **Ready steps (presets)** (`model/presets.ts`): one item that adds one or a few steps written with the Engine's own
  kinds, so nothing new is needed in the Engine and the file shows what runs. Files and projects: Read a file
  (`fs.read`), Read a folder or project (a `set` with the folder, `fs.list` with `root`, then `each` over the files with
  `fs.read`; `each` takes `{ expr: … }`, a bare `{ filter: … }` is read as an object), List a folder, Write a file, List
  the projects, Project rules, skills and memory (`workspace.index` with `path`), Search by meaning
  (`embeddings.search`). Data: Filter, Sort, Limit, Remove duplicates, Keep some fields, Field values, Count, Sum, Join
  lists, as `set` steps on the list operators, each reading the step it is put after (`steps.<before>.output`, the
  trigger at the start). Automations: every other automation of the project as a `run` step. Tested on a test Engine
  (port 8011): every data preset, a folder of 2 files read, a file read, `workspace.index` on a folder, and a run of
  another automation giving back its output. Unit tests in `automation_canvas_lines.test.cjs`.
- **Node window** (`nodes/`), as n8n's node details view (`NodeDetailsView.vue`: a dialog over the editor with INPUT,
  the node's parameters and OUTPUT). A double-click, Enter or the menu's Open shows it in the middle at 70% of the
  screen (SDK `Dialog`, panes in SDK `SplitView`s you can resize), so the canvas shows around it; the button beside the
  close button makes it the whole screen (`size="full"`) and back, and the size is kept for the next node
  (`localStorage`). Escape closes it, also while a field has the cursor. The canvas waits behind it and every change goes
  into the file at once, so Ctrl+Z on the canvas takes it back. Before, the settings were a 340 px panel at the right of the
  canvas with one generic form for every kind.
  - **Input** (`NodePanes.tsx`): what the steps this one can read gave in the run shown (`model/hints.ts`
    `readableIds`), one step at a time, as table, JSON or schema (`studio/RunData.tsx`; JSON is the App's code editor,
    read only, with colours and folding; the pane's search marks matches in it). A field dragged from it into a
    setting writes its reference. Without a run it lists the names the step can read and offers "Run up to here".
  - **Middle**: Parameters (the node's own form, then the kind's other fields from the Engine's schema, then the step's
    input `with`), Settings (when it runs; retry on fail and on error always in sight, as n8n's Settings tab; timeout,
    approval first and the other shared fields under "more"; then the lines it takes, `ports.ts`) and YAML (it refuses a change of the step's `id`, which Rename does with the
    steps that read it, and the loss of the kind's field, which would make the node another thing). Typing `${{` lists
    what the step can read (`studio/ExpressionHints.tsx`).
  - **Typed text stays as typed** (`fields.tsx` `TextField`): a value field shows what is typed while it has the cursor
    and the file keeps what it means, so `0.0` on the way to `0.01`, `1.` on the way to `1.5` and `-` on the way to `-5`
    can be typed. A Set row keeps the type picked while its value is typed; a name another row has is not taken (two
    rows would become one in the file). Custom on Schedule stays open while a cron line is typed.
  - **Output**: this step's record in the run shown (each round of a loop), its output or the input it got, its error,
    and Pin. A trigger's lists what a run started by that kind reads (`model/hints.ts` `TRIGGER_FIELDS`): a schedule
    has no `trigger.body`.
  - **One folder per node with its own form** (`forms.ts` maps kind to form; `owns` names the fields the form draws, the
    rest still comes from the schema, so a field the Engine adds is never lost): `if/` (condition rows: value, operator,
    value, all or any, ignore case, written as the Engine's JSON expressions by `if/conditions.ts`; an expression the rows
    cannot show is edited as YAML, never rewritten), `switch/` (cases by rules or by matching one value; a case's steps
    stay when it changes), `set/` (name, type, value rows), `wait/` (a time, until a time, an event with a filter, or a
    call), `ai/` (`ask` and `agent`: instruction, model, system text, tools), `schedule/` (every few minutes or hours,
    every day, week or month, or a cron line, `schedule/cron.ts`; Every takes a duration), `webhook/` (the address with
    copy, the secret's environment variable, also listed in the automation's `secrets` because the Engine refuses a
    secret the file does not list (`unknown_secret`; a webhook added from the nodes panel lists its `FLOW_SECRET` too),
    header or HMAC proof, methods, answer at once or with the result, body limit,
    a curl line), `file/`, `events/`, `tool/` (tool and method), `run/`, `approve/`. Kinds without a folder (code, each,
    parallel, repeat, return, fail, the plain triggers) get the form made from the schema. New node: a folder and one line
    in `forms.ts`.
  - **Ask and agent go through the App's own chat** (`ai/AiForm.tsx`; Engine `docs/automation/steps/ask.md`): Tools
    (ask: up to 3 rounds; agent: required list, and "Find more tools" for `tool_search`), Chat (`session`: one of the
    App's chats by id, or a typed name the Engine makes into a chat of this automation on the first run, with `parent`
    the automation's session and `app: {source: automation, automation: <name>}`), and Attachments (paths, http(s)
    URLs or `${{ }}` file references, sent as the chat's content parts). The chat list keeps chats only
    (headers of `kind` chat or none, sorted in the App so Engine 0.3.0 still answers; an automation's session, its runs
    and agents are sessions too, and showed as chats before), and the editor's Chat tab has "This automation" beside "All chats" (`studio/FlowChats.tsx`, from the
    chat's `app.automation`). Check: `node --test test/chat_automation_sessions.test.cjs`.
  - **The model** is the App's model picker (`features/chat/components/ModelChoice.tsx` with
    `features/chat/hooks/useChatModelChoices.ts`): the chat's Local and Cloud tabs and logos, the API Explorer's
    picker too. A cloud model is written as `<provider>/<model>`, as the Engine reads it; a model id can also be typed
    (`typed`), for a provider set up only on the machine that runs the automation. Before, automation had its own
    list of installed models only (no cloud models) and a Models folder in the nodes panel; both were removed, and the
    Model input under an AI card opens this window.
  - **Pickers** (`pickers.tsx`): a `run` step picks the automation and gets a form from its `inputs` (and shows its
    `outputs`); a file step's path takes a folder from the computer's picker, a project's folder, or a file of the
    chosen folder. A picked folder goes into `permissions.folders` when the file does not list it, because a run
    reaches only those folders (`automation/host/src/engine.rs` `principal`); saving asks to allow it.
  - **Lines** (`ports.ts`): what each kind takes in and gives out, and what is never drawn (into a trigger, out of
    Return or Fail, back except through a loop). The canvas draws and refuses lines on its own (`model/flowGraph.ts`,
    `studio/flowActions.ts` `link`); `test/automation_ports.test.cjs` checks that both say the same for every kind.
- **Nodes and Chat tabs in the sidebar** (`studio/FlowChats.tsx`, tabs in `studio/studioPane.tsx`): the tabs take
  the sidebar title's row (`useStudioPane`, read by `SidebarContent` and its flyout), so the panel has one row less.
  That row then has the nodes panel's 12px padding: the tabs have 12px left, above and below, and the close icon
  12px on the right (measured by `.agent/back-spacing-browser.cjs`, 2026-12-22). The toolbar is a 40px bar with
  12px padding (the page-bar rule in `packages/ui/FOUNDATION.md`), so its back arrow has about 12px on every side. Chat lists the home's chats (the project's, or
  Personal ones), opens straight into the chat when there is one or none, and makes new chats; the list is the shared `SideChats` (`features/chat/components`); the window is the
  App's own `ChatWorkspace`. "Ask the chat" on a card or a selection opens this tab (and the sidebar, when folded) and
  puts the card into its message box. Before, the card was sent to a chat window that was not on screen while an
  automation was open, so nothing happened. Only one chat window is drawn (sidebar, or its flyout while folded), so a
  card is never put in twice.
- **Sticky notes** (`model/notes.ts`, `canvas/FlowNotes.tsx`): kept in `ui.cluaiz.notes` (`id`, `text`, `x`, `y`,
  `width`, `height`, `color` 1 to 7), so a note changes no run (the Engine's `ui` field is open and never read). As
  n8n's sticky (`CanvasNodeStickyNote.vue`): 240 x 160 when made, never smaller than 150 x 80, markdown text, a
  double-click writes in it (Escape or a click outside ends that), the sides resize it, the bar over it changes its
  colour with the SDK's picker (`ColorPicker`) or deletes it; Shift+S (n8n's `shift_s`) or the canvas menu's "Add sticky note" makes one, above the cards it
  would cover. n8n's seven colours are the picker's quick picks and are kept by number; any other colour is kept as
  `#rrggbb`. The note mixes 16% of it into the theme's background, so the text reads in light and dark. The colour is
  written 200 ms after the picker rests, and one picking is one undo step. A note is drawn
  behind the cards and is no obstacle when a new step is placed. Notes are copied, cut, duplicated and deleted with the
  selected cards; a pasted one gets a new id and moves off the one it was copied from.
- **References as you type** (`model/hints.ts`, `studio/ExpressionHints.tsx`): in any text field of the settings
  panel, `${{` lists what a reference can read there, one level at a time (`st` gives `steps`, `steps.` each step,
  `steps.a.` its `output`, `status`, `error`, `attempts`, `ms`, `tokens`), as the Engine reads them (`run/context.rs`
  `read_path`): `inputs` with their descriptions, `trigger` with the fields of the file's trigger kinds, `vars` from
  `set` steps, `run`, `now`, inside an `each` its item name, `index` and `items`, in a `repeat` its `round`, in error steps
  `error`. Only steps that finish before this one are listed (`model/reach.ts`, the rule of the Engine's
  `validate/graph.rs`): a name the save would refuse as `not_reachable` is not offered. Output fields come from the run shown,
  three levels deep, a list by its first item. Arrow keys move, Enter or Tab takes one and closes the reference.
  The SDK form is not changed: the list listens to the fields under it and writes as typing would. Near the bottom of the
  window it opens above the field.
- **A field dragged from the logs** (`studio/RunData.tsx`): a field of a step's output drags as
  `${{ steps.<id>.output.<field> }}` and a settings field takes it at its caret (the settings' fields are outlined
  while a field is dragged), as n8n maps a field onto a parameter. The input pane gives values, not references: no
  step can refer to another step's input (the Engine's step record has `output`, `status`, `error`, `attempts`,
  `tokens`), so the old `steps.<id>.input` copy was a reference to nothing.
- **Pinned outputs** (`model/pins.ts`): the logs' pin button, the menu's "Pin output" or P (n8n's `p`) keeps the output
  the run shown gave a step in `ui.cluaiz.pins`; the card shows a pin. Runs started here send pins as the run's
  `mocks`, so those steps give that output and do not run (the step record says `mocked`). A trigger's run never
  reads `ui`, so it runs every step, as n8n uses pinned data only in the editor. Renaming a step moves its pin; deleting
  it takes its pin, place and group entry away (`forgetSteps`), or the next step that got its id would use the old
  output. Not pinned (`pinProblem`): a secret output (the run holds `***`), a step in a loop (one output would stand for
  every item), an output over 200 KB (the Engine reads files up to 1 MB, and each change reads the whole file: 0.5 s at
  579 KB).
- **Run up to here** (`studio/runActions.ts`, the step menu), as n8n's "Execute step": the file is saved, then a copy
  with this step and the steps it waits for is started by hand, without the file's outputs and error steps
  (`automations.run` with `automation` and `permissions_confirmed`; the save before it asks for any new permission). In a
  branch or a loop the same holds inside it and the other branches are empty, so no step after or beside it runs. Steps
  before it give the output they gave in the run shown; pins win; a `set` (it keeps `vars`) and a step with a secret
  output run again. A step in a branch runs only when its condition is true, as in a whole run.
- **Stop** (toolbar, while the run shown is queued, running or waiting): every run is an Engine task, so the App
  cancels the run's `task_id` (`tasks.cancel`); the step going ends as cancelled and no later step runs.
- **Event names** (`EventPicker`): an `emit` step lists the names other automations start or wait on, and the names
  sent already; an `event` trigger lists the names other automations send, with who sends them. A new name can be typed.
- **Read a document's text** (preset, `call: ingest`): the text of a PDF, DOCX, DOC or text file through the Engine's
  ingest route, with the same file picker as Read a file. The Engine lets a step read only files inside the
  automation's `permissions.folders` (`automation/host/src/ingest.rs`).
- **Search a folder by meaning** (preset): a few steps made of Engine methods: list the folder, find the index by its title
  in the sessions or make it, read each file (`ingest`) and put its text in (`embeddings.put_document`), wait until it is
  embedded, search (`embeddings.search`). Run again, it uses the same index. An empty folder or no embedding model
  ends the run with a message that says so. Live on a test Engine (2026-12-21, debug build): 5.5 s the first time, 3.2 s
  the second.
- **Folders typed by hand** (`nodes/pickers.tsx`) are granted when the field is left, not while typing: half of
  `C:/Users/...` granted the whole drive.
- **Permissions are asked in one way** (`permissionsAsked`, `yesTo`, `agreed`, `sendAsking` in `api/engine/automation/flows.api.ts`): turning on, saving in
  the editor and as text, saving picked steps, a new agent, and running a copy that is not saved. A folder that is a link is shown with the place it leads
  to (`PermissionsText.tsx`), and the yes sends that place back (`folders_lead_to`). When the Engine then names another place, it is asked again: a link can
  change between the question and the yes. Sending the yes without the places was not chosen, because it would count for a place nobody has seen. The field
  is sent only when the Engine named places, so an older Engine gets the call it knows.
- **An automation that waits for a permission says so** (`home/TriggerNotes.tsx`, `triggerNotes` in `home/homeText.ts`): "Waiting for your permission" with the
  Engine's reason and "Review and allow", on its row, its card and its agent. It opens the same question as turning on. A trigger in that state has no next
  run, so no time is shown for it. A state this App does not know is shown in its own word.
- **After a save the file is read back** (`useFlowDocument.ts`): the Engine writes the confirmed permissions into it, and
  the canvas went on showing them as a problem. Text typed during the save stays.
- **Menus in n8n's look**: no header, no icons, shortcuts as key caps (SDK `ActionListMenu` `keys`). N opens the nodes
  panel after the selected step; Shift+Alt+T tidies.
- **A click only selects; a double-click or Enter opens the node window**, as n8n (`CanvasNodeDefault.vue`
  `@dblclick` -> activate, keymap `enter`). A click used to open the panel over the canvas each time. The menu's Open does
  the same. Browser script section 13.
- **Keys and the on/off switch, as n8n's keymap** (`studio/FlowStudio.tsx`, `studio/StudioToolbar.tsx`): Ctrl+Enter runs
  the automation (the toolbar's Run, with its checks); D turns every selected card off or back on in one change
  (`toggleOff`); the right-click menu has Deactivate or Activate, for one card or several ("Deactivate 2 nodes"); Ctrl+G
  asks a name for a group of the selected cards. The toolbar's switch turns the saved automation on or off
  (`automations.enable` / `disable`); permissions it still needs are confirmed in the same dialog a save uses
  ("Confirm and turn on"), and a later save keeps the state, because the save sends the switch's value. A paste selects
  every pasted card (`pasteEdit` returns their ids; `FlowCanvas` `alsoSelected`), as n8n. Check: `CLUAIZ_ACCEPTANCE_EXE=<cluaiz.exe>
  node .agent/automation-quickwins-browser.cjs` (23 checks on 2026-12-21) and the canvas script's paste section.
- **Web and data nodes** (`model/webNodes.ts`, the "Web and data" group and "Web" tab of `studio/NodePalette.tsx`):
  HTTP request (`plugin:http-request/http_request`), Read a web page, Find links and Crawl a site (`plugin:web-search/`
  `web_fetch`, `web_discover`, `web_crawl`), Browser (`mcp:browser/agent_browser_*`), SQL query
  (`mcp:sql-database/execute_sql`, or `mcp:sql-database-write` for Write) and MongoDB (`mcp:mongodb/find` and the other
  operations). Each is a plain tool step; the YAML each adds is checked in `test/automation_web_nodes.test.cjs`.
  Installed comes from `tools.list` (`studio/useInstalledTools.ts`), not from `automations.nodes`, because an MCP tool
  lists its operations only after it has started once (`agents/src/mcp/client.rs`, the `.cache/tools_list.json` file).
  A tool that is not installed shows "Install X in Toolkit" in the panel and the node window, and the Engine refuses to
  save the step, so the node window shows that one note and not the Engine's "not installed" line as well. A failed
  `tools.list` shows its error instead of calling a tool not installed; the list is read again when a panel opens and
  when the window gets the focus back. Each node has its own name and icon (`model/webViews.ts`) in the panel, on the
  canvas and as the node window's title. Alternative not taken: hiding those nodes; then nobody learns that they exist.
- **Sections over the tool's form** (`nodes/web/WebInput.tsx`, pure parts in `nodes/web/webFields.ts`): HTTP has
  Request (method, address), Connection, Query rows and a Body (None, JSON, Text, Form, File from the project) shown
  only for POST, PUT, PATCH and DELETE; a move to GET, HEAD or OPTIONS drops the body. The Request says it asks for
  approval whenever the Engine will ask: a write, or any call with a connection or a file (`agents/src/plugins/http.rs`
  `protected`). Read a web page has What to read (selector, attribute, format) and Fields rows (name of 1 to 64
  characters, selector, attribute; up to 12, only with a selector, text or csv and no attribute, as `selection.rs`
  checks); Fields set before a change that the tool refuses stay on screen with a warning, so nothing typed is lost.
  Browser and MongoDB have an Operation picker over the operations the Engine lists; a change keeps only the fields the
  new operation takes, in one undo step. MongoDB always writes `connectionId: preconfigured`, which a write must send
  (`agents/src/mcp/database_guard.rs`). SQL has Read and Write, which switch the tool. The tool's other fields and the
  step's own `settings` share one "Options" list. Rows that are half typed stay on screen (`nodes/web/Rows.tsx`); the file gets only filled rows.
- **Run step in another project** (`nodes/run/RunForm.tsx`): a Project picker (this project by default, then the
  registered projects), that project's automations and "Wait for it to finish". It writes the step's `project`
  (`automation/core/src/format/tables.rs`). The other project's automation must list this one in `run_from`; the save
  asks to allow the target in this automation's `projects`.
- **Connections** (`nodes/http/Connections.tsx`, adapter `api/engine/tools/connections.ts`, page
  `connections/ConnectionsPage.tsx` in the sidebar): "New connection" in the HTTP node asks name, address, kind
  (bearer, API key header, basic, API key in the query), allowed methods and the secret, checked as the Engine checks
  them (`agents/src/plugins/connection.rs`), and saves one key with `tools.set_settings` on `http-request`. The step
  names it as `connection:PROJECT_ID:NAME`. The Engine saves and lists connections for the project open in the Engine
  (`Scope::owner`, the workspace `workspace.set` chose) and a run reads them for the run's own project
  (`automation/host/src/http.rs`), so the App offers connections only for the automation's own project (its home) and
  opens that project in the Engine just for the call that lists, saves or removes one (`api/engine/projects/inProject.ts`);
  a Personal automation says it cannot use one. Lists show only
  the name and "set": `tools.get_settings` never returns the secret. Remove asks first.
- **Approvals of HTTP requests and database writes** (`approvals/RunApprovals.tsx`): Approvals lists the open
  requests of automations (`approvals.list`) with the method, address, connection and body size the Engine wrote
  (`automation/host/src/http.rs`), with Approve and Deny (`approvals.approve` / `approvals.reject`). The run's logs bar
  shows the request of that run while it runs, and the Approvals menu item counts these requests with the waiting runs
  (such a run stays `running`). Check: `CLUAIZ_ACCEPTANCE_EXE=<cluaiz.exe> node .agent/automation-web-nodes-browser.cjs`
  (107 checks on 2026-12-22: Deny ends the run with `approval_rejected`; Approve lets it go on to the call, which then
  fails because the fixture tool has no code; screenshots in `.agent/automation-web-nodes-proof/`).
- **Cards keep their measured size between file changes** (`canvas/FlowCanvas.tsx`, the node list effect). React Flow
  hides a node whose size it does not know (`@xyflow/system` `adoptUserNodes`); the node list was rebuilt without it on
  every change, so after a drag every card and line vanished for 3 frames. The "+" at the end of a list stays under its
  step when that step is moved by hand. Browser script section 2 and 2b (on the code before: 5 cards hidden and 0 lines
  for 3 frames; the "+" stayed behind, 112 px became 248 px).
- **Automations** is the automation list (`workflows/WorkflowsPage.tsx`). Its status "Needs attention" is an error in the file, a trigger that
  cannot start, or a last run that failed.
- **New chat** in the Chat tab is the App's own chat window (`ChatWorkspace`, as Work's project chats use
  it), as a new draft in the open home's project; its file tools change that home's `.agents/`.
- **The "/" list** (`chat/useSlashItems.tsx`): Personal and the added projects; each opens its AGENTS.md, automations,
  rules, skills and memory. A pick puts that file in the message. Before the first message the chat moves to the home
  of the picked file. Installed tools are only in the "@" list.
- **agent_files.json** (Settings tab) (`settings/LoadingSettings.tsx`) changes the Engine's `agent_files.json` with `config.set`
  (section `agent_files`): files per place, Personal files in one project, and when each skill may be used. Each
  choice is saved at once and holds from the next message.
- The header of a project has **Open project**, which opens the project in Work. A project is
  renamed or deleted there, not here, since it may be a folder imported from elsewhere. The theme is in the App's
  own Settings, not in this section.

## Decisions

- The pages follow the folders, not the Engine's index: `workspace.index` merges installed tool skills, plugins
  and MCP servers into its skills for the AI, which is right for the model and wrong for a file manager.
- Workflows (`.agents/workflows/`) were removed in the Engine; written steps are a skill, so there is no
  Workflows page.
- Every screen is built from `@cluaiz/ui` (rule in the App `AGENTS.md`).
- The added projects are kept in the Engine, not in App storage, so another App or client shows the same homes.

## Tests

`node --test test/cep_flows.test.cjs` (calls name the chosen home), `node --test test/cep_project_agent.test.cjs`
(agent files of a project folder). `test/automation_permissions.test.ts` (9 cases on 2026-12-23: each way a permission is asked, link places, a changed place, a no,
and the notes of a waiting trigger; run as in `test/README.md`). `node --test test/front_matter.test.cjs` (front matter fields).
`node --test test/automation_*.test.cjs` (88 tests on 2026-12-21: lines, flow model, inputs of a step, references, notes,
pins, run up to here, the condition rows and schedule form (`automation_node_forms`), the lines of every kind
(`automation_ports`)); 96 tests on 2026-12-22 with `automation_web_nodes` (the YAML of each web and data node, body and
fields rows, the connections adapter and its checks). Full run:
`node --test test/*.test.cjs test/*.test.mjs` (515 of 520 pass on 2026-12-21; the failing tests are in the CEP
methods documentation, the extension services and the extension build, not this folder). Browser scripts (git-ignored,
`CLUAIZ_ACCEPTANCE_EXE=<cluaiz.exe> node .agent/<script>`): `automation-node-window-browser.cjs` 47 checks (values typed key by key: 1.5, 0.01, a cron line, a clashing name; 70% window, Escape, whole-screen button, JSON in the code editor, the
window over the whole screen, If, Set, Schedule, Webhook address and secret, the agent's model dropdown, the Model input,
`automations.validate` on the saved file, a POST to the shown address: 202 with the secret, 401 without), `automation-nodes-browser.cjs` 47 checks,
`automation-canvas-browser.cjs` 126, `automation-lines-browser.cjs` 59 (lines drawn, pulled and removed with a real mouse),
`automation-slots-browser.cjs` 32 (inputs, the filtered nodes panel, no line nobody drew, map, arrow keys, wheel), `automation-extras-browser.cjs` 48 (notes, references and a field dragged from the node window's Input, pins, run up to here, groups,
document text), all passing on 2026-12-21.

`node .agent/lines-kept-fuzz.cjs <seed>` (git-ignored, 25 s) draws, removes and deletes at random, with cards kept apart, and stops at a
line that goes or comes without a note, a lost step, a `needs` that names no step or a file that does not read.

`node .agent/lines-fuzz.cjs <seed>` (git-ignored, 20 s) draws, removes and pulls every line it can in random automations and
stops at the first result that loses a step, lacks the line or breaks the Engine's rules for `needs`.

## Pending

| Item | Why open |
|---|---|
| The chat that made an automation | the Engine stores no maker with an automation (`automations.save`); it would have to keep the calling chat's session id |
| All chats that started runs | the caller is only in `automations.run_get`, one call a run, so the newest 20 are read; `automations.runs` does not return it |
| Folders without reading each file | `automations.list` does not return `meta` |
| Helper agents of a project or of Personal | the Engine keeps agents only inside a chat session today |
| Only some tools for a helper agent | `agents.set` keeps the list, but a run does not limit the agent to it |
| Templates page | the Engine has no template methods |
| Origin and methods of a saved connection in the lists | `tools.get_settings` returns only the name and "set" (`agents/src/plugins/connection.rs`) |
| HTTP file body picked from the project | the File body is typed as `project_id`, `path` and `sha256`; no file picker computes the hash yet |
| Database connection strings in a dialog | set in the tool's settings in Toolkit; the nodes do not ask for them |
| Connections in Personal | the Engine keeps a connection only for a registered project |
| A web or database step run for real in a browser check | the browser script uses tool fixtures without code; an HTTP write is checked up to its approval and Deny |
| Folders inside memory | the Engine reads only facts directly in that folder; rules and skills can be grouped in folders |
| Old parts (`home/HomeSide.tsx`, `home/Bars.tsx`) | no longer used; remove after the owner's look |
| One step reached from two branches that do not meet there | the format holds a step in one list; a drawn line moves the step. It needs a change of the Engine's format |
| Live run events pushed to the App | the run is read every 400 ms; the Engine's run events are read with `tasks.get`, which is asked for again and again too |
| Chat, Attachments and Tools of a model step in a browser check | the fields and the chat filter are checked by unit tests and the Engine's live runs (a test provider, not a real model); no browser script opens them yet |
| A step written after Return or Fail in the same list is drawn with a line from it | the run ends at Return or Fail, so that step never runs; the canvas keeps the line so the step is not shown apart (`flowGraph.ts`, "keeps its output dot"). Showing it apart needs a decision |
| n8n nodes the Engine has another way or not yet | there as expression operators: filter, sort, limit (`slice`), remove duplicates (`unique`), date and time (`add_time`, `format_time`, ...) and basic sums (`automation/core/src/expr/mod.rs`); error workflow: an `engine: automation.failed` trigger; HTTP: the `http-request` tool, where a POST, PUT, PATCH or DELETE, and any call with a connection or a file, waits for the owner's approval of that call (`agents/src/plugins/http.rs` `protected`, `automation/host/src/http.rs`). Not there: group by, merge by a matching field, JavaScript or Python code (only WebAssembly), Chat and Form triggers |
| The YAML tab writes each key it changed again | comments inside a changed key are lost (`setValue` makes a new node); keys left alone keep theirs. No check covers this yet |
| Webhook: a test address that listens once, response code and headers, IP allow list | the Engine's webhook has none of them (`format/tables.rs` `TRIGGERS`) |
