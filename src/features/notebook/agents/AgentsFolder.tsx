import { Brain, FileText, Globe, ScrollText, Sparkles, Workflow } from '@cluaiz/ui/icon';
import { DiskFolder, type DiskCreator, type DiskFixed } from '../disk/DiskFolder';
import { joinPath, listFolder, makeFolder, writeText, type DiskEntry } from '../disk/diskApi';
import { openWorkRoute, type WorkRoute } from '../workNavigation';
import { SourcesPage } from '../../sources/SourcesPage';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';

const today = () => new Date().toISOString().slice(0, 10);
/** What a new file starts with, so it is never blank */
export const TEMPLATES = {
    instructions: (home: string) => `# ${home}\n\nWhat every chat in ${home} should know.\n\n## About\n\n- \n\n## How to answer\n\n- \n\n## Never\n\n- \n`,
    rule: (name: string) => `---\ntrigger: always_on\ndescription: ${name}\n---\n\n# ${name}\n\n- \n`,
    skill: (name: string) => `---\nname: ${name}\ndescription: When to use ${name}\n---\n\n# ${name}\n\n## When to use\n\n- \n\n## Steps\n\n1. \n`,
    memory: (name: string) => `---\nname: ${name}\ndescription: ${name}\nstatus: confirmed\nsource: written by you\ncreated: ${today()}\n---\n\n`,
};

/** True when `folder` already holds `name` (as a folder, or as a `.md` file); a folder not made yet holds nothing */
async function taken(folder: string, name: string) {
    const entries = await listFolder(folder).catch(() => [] as DiskEntry[]);
    return entries.some(entry => entry.name.replace(/\.md$/i, '').toLowerCase() === name.replace(/\.md$/i, '').toLowerCase());
}

/** The part of the address that shows "Websites & APIs"; their files are in `skills/sources` */
const SOURCES = 'sources';

/** Opens the Automation section on this home's automations: they are kept and run there, not edited as files here */
function openAutomations(projectId?: string) {
    const from = window.location.pathname + window.location.search;
    const url = new URL('/automation', window.location.origin);
    url.searchParams.set('s', 'workflows');
    if (projectId) url.searchParams.set('home', projectId);
    window.history.pushState({ view: 'automation', from }, '', url.pathname + url.search);
    useLayoutStore.getState().setActiveView('automation');
}

/**
 * A home's `.agents/` (Personal or a project) in the Work file browser. The parts the Engine reads are fixed: always
 * shown with their icon, never renamed or deleted, and the root has nothing to add. Inside a part the + offers only
 * what fits it, and every new file starts from a template.
 */
export function AgentsFolder({ base, homeName, route, projectId, header, sizesFrom }: {
    base: string; homeName: string; route: WorkRoute; projectId?: string; header?: React.ReactNode; sizesFrom: string;
}) {
    const agents = joinPath(base, '.agents');
    const part = route.trail[0];
    const fixed: DiskFixed[] = [
        { name: 'AGENTS.md', icon: FileText, folder: false, text: 'Instructions: read in every chat here',
            // Never over a file that is already there
            make: async () => { if (!(await taken(agents, 'AGENTS.md'))) { await makeFolder(agents); await writeText(joinPath(agents, 'AGENTS.md'), TEMPLATES.instructions(homeName)); } } },
        { name: 'rules', icon: ScrollText, folder: true, text: 'Rules: how the AI must work; each says when it is used', color: 'color-mix(in srgb, var(--status-warning) 70%, var(--bg-tertiary))', iconColor: 'white' },
        { name: 'skills', icon: Sparkles, folder: true, text: 'Skills: ways to do a task; the AI picks the one that fits', color: 'color-mix(in srgb, var(--status-info) 70%, var(--bg-tertiary))', iconColor: 'white' },
        { name: 'memory', icon: Brain, folder: true, text: 'Memory: facts the AI saved after your yes', color: 'color-mix(in srgb, var(--status-success) 70%, var(--bg-tertiary))', iconColor: 'white' },
        { name: 'automations', icon: Workflow, folder: true, text: 'Automations: open them in the Automation section', color: 'color-mix(in srgb, var(--status-error) 70%, var(--bg-tertiary))', iconColor: 'white', open: () => openAutomations(projectId) },
        { name: 'Websites & APIs', icon: Globe, folder: true, text: 'Websites, external APIs and links that chats here can use', color: 'color-mix(in srgb, color-mix(in srgb, var(--status-info) 50%, var(--status-error)) 70%, var(--bg-tertiary))', iconColor: 'white', open: () => openWorkRoute({ ...route, trail: [SOURCES], file: undefined }) },
    ];
    const under = (folder: string) => folder.slice(agents.length).split(/[\\/]/).filter(Boolean);
    const file = (kind: 'rule' | 'memory'): DiskCreator => ({ label: kind === 'rule' ? 'New rule' : 'New fact', icon: kind === 'rule' ? ScrollText : Brain,
        run: async (name, folder) => {
            const made = /\.md$/i.test(name) ? name : `${name}.md`;
            if (await taken(folder, made)) throw new Error('A file or folder with that name already exists.');
            await writeText(joinPath(folder, made), TEMPLATES[kind](made.slice(0, -3)));
            return { trail: under(folder), file: made };
        } });
    const skill: DiskCreator = { label: 'New skill', icon: Sparkles, run: async (name, folder) => {
        if (await taken(folder, name)) throw new Error('A file or folder with that name already exists.');
        await makeFolder(joinPath(folder, name));
        await writeText(joinPath(folder, name, 'SKILL.md'), TEMPLATES.skill(name));
        return { trail: [...under(folder), name], file: 'SKILL.md' };
    } };
    const creators = part === 'rules' ? [file('rule')] : part === 'skills' ? [skill] : part === 'memory' ? [file('memory')] : [];
    const own = ['rules', 'skills', 'memory'].includes(part ?? '');
    // Inside one skill's folder its own files sit beside SKILL.md, so a plain page fits there
    const newPage = !own || (part === 'skills' && route.trail.length > 1);
    if (part === SOURCES) return <SourcesPage key={base} home={{ base, projectId, name: homeName }} openId={route.trail[1]}
        onOpen={id => openWorkRoute({ ...route, trail: id ? [SOURCES, id] : [SOURCES], file: undefined })} onBack={() => openWorkRoute({ ...route, trail: [], file: undefined })} />;
    return <DiskFolder key={agents} header={header} root={agents} rootName={homeName} route={route} rich emptyWhenMissing
        fixed={fixed} hide={['project.json']} tools={route.trail.length > 0} showPath={false}
        creators={creators} newPage={newPage} newFolder={part !== 'memory'} preferences={`disk:${sizesFrom}`} />;
}
