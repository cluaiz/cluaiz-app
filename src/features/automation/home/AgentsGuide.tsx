import type { ReactNode } from 'react';
import { Dialog } from '@cluaiz/ui/overlay';

/** Every place the Engine reads agent files from, as a tree; each line is what the Engine does today */
const TREE = `~/.cluaiz/
├─ CLUAIZ.md                    global: read first in every chat, Personal and every project
├─ config/agent_files.json      which files each chat gets (Settings, and the gear on each home)
└─ workspace/.agents/           Personal: chats and automations with no project
   ├─ AGENTS.md                 Instructions: read in every chat here
   ├─ rules/                    one .md file per rule; folders inside to group them
   ├─ skills/<name>/SKILL.md    one folder per skill; its other files sit next to SKILL.md
   ├─ memory/                   one .md file per fact, saved after your yes; no folders
   └─ automations/              automation files, run by the Engine

<project folder>/.agents/        a project: the same five parts
<project folder>/AGENTS.md       also read, as are AGENTS.md files in folders down to the open one
~/.cluaiz/workspace/<id>/.agents/project.json
                                 the Engine's record of a project: shown in its settings, never as a file`;

const Part = ({ title, children }: { title: string; children: ReactNode }) =>
    <section className="space-y-xs"><h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <div className="space-y-xs text-sm leading-relaxed text-[var(--text-secondary)]">{children}</div></section>;

/** How the agent files work: where each lives, what it does, what to make and what not to */
export function AgentsGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
    return <Dialog open={open} size="lg" title="How agent files work" onClose={onClose} actions={[{ label: 'Close', onClick: onClose }]}>
        <div className="space-y-lg">
            <pre className="overflow-x-auto rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-md font-mono text-xs leading-relaxed text-[var(--text-primary)]">{TREE}</pre>
            <Part title="The five parts">
                <p>Every home (Personal and each project) has the same five: Instructions, Rules, Skills, Memory and Automations. They are fixed: the Engine reads nothing else in this folder, so another folder here would never reach the AI.</p>
            </Part>
            <Part title="Websites & APIs">
                <p>Websites, external APIs and links you add for the chats of a home. Cluaiz keeps each one as a skill in <code>skills/sources</code>, with the copies of a website's pages beside it. Change them on their own page: a change by hand to their SKILL.md is replaced.</p>
            </Part>
            <Part title="What a chat gets">
                <p>CLUAIZ.md first, then the Instructions from the project root down to the open folder, then the rules, skills and memory of that project. A nearer file wins over a farther one with the same name.</p>
                <p>By default a project chat also gets the Personal skills, but not the Personal Instructions or rules. The gear on a home, or Settings at the bottom, changes this.</p>
            </Part>
            <Part title="Rules">
                <p>A rule is a .md file. Its top says when it is used: <code>trigger: always_on</code> (every chat, the default), <code>model_decision</code> (the AI reads it when its description fits), <code>glob</code> with <code>globs</code> (when a matching file is read or changed) or <code>manual</code> (only when you name it). Folders inside Rules group them.</p>
            </Part>
            <Part title="Skills">
                <p>A skill is a folder with a SKILL.md; its <code>name</code> and <code>description</code> tell the AI when to use it. Folders inside Skills group them, so do not put a SKILL.md in a grouping folder.</p>
            </Part>
            <Part title="Memory">
                <p>The AI saves a fact only after you say yes; you can also write one. Each fact has a name, a description and the fact. Keep them directly in Memory: folders inside it are not read.</p>
            </Part>
            <Part title="Automations">
                <p>Opens the Automations page. An imported project keeps its automations in Cluaiz; the records of each run are kept by Cluaiz too, not in this folder.</p>
            </Part>
            <Part title="New files">
                <p>Every new file starts from a template (name, description and headings), so it is never blank. Edit it here or with Ask AI; every chat reads the files again, so a change counts from the next message.</p>
            </Part>
        </div>
    </Dialog>;
}
