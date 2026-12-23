# Work project API

`projects.api.ts` uses CEP for listing, creating, linking, updating, opening and
removing projects. Updates pass the revision the App read. The adapter also
loads and saves the Engine's Work groups. The folder dialog uses
`fs.choose_folder`, which returns a path without changing the Engine workspace.

The Engine returns both `folder`, which stores the project's agent files, and
`work_dir`, which Work and the IDE use to browse the project contents.

`inProject.ts` runs a short piece of work while one project is the Engine's open
workspace and then opens the one from before. The Engine keeps and uses HTTP
connections only for the open workspace; `projects.open` does not change it, and
`tools.set_settings` takes no project. Calls run one after another (Web Locks across
the App's windows). A folder opened by somebody else meanwhile stays open. While the
work runs, a chat without a project works in that project's folder, so keep it to
one save or one request. Tests: `test/project_connections.test.ts`.
