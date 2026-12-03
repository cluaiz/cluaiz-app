# Work project API

`projects.api.ts` uses CEP for listing, creating, linking, updating, opening and
removing projects. Updates pass the revision the App read. The adapter also
loads and saves the Engine's Work groups. The folder dialog uses
`fs.choose_folder`, which returns a path without changing the Engine workspace.

The Engine returns both `folder`, which stores the project's agent files, and
`work_dir`, which Work and the IDE use to browse the project contents.
