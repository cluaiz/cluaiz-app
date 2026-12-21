import { useEffect, useMemo, useState } from 'react';
import { Brain, FileText, Folder, FolderOpen, ScrollText, Sparkles, Workflow } from '@cluaiz/ui/icon';
import type { MentionItem } from '@cluaiz/ui/chat';
import { fsApi } from '../../../api/engine/fs';
import { CepError } from '../../../api/client/cep';
import { joinPath } from '../../notebook/disk/diskApi';

/** Personal (`id: null`) or an added project, and the folders that hold its `.agents/`: one, or two for a project
 * that links a folder (the folder's own and the one Cluaiz keeps for it; the Engine reads both) */
export interface AgentsHome { id: string | null; name: string; bases: string[] }
/** What a row of the list puts into the message */
export interface SlashTarget { home: string | null; path: string; name: string; isFolder: boolean }

const KINDS = {
    rules: { kind: 'Rule', icon: ScrollText }, skills: { kind: 'Skill', icon: Sparkles },
    memory: { kind: 'Memory', icon: Brain }, automations: { kind: 'Automation', icon: Workflow },
};
const draw = (Icon: typeof FileText) => <Icon className="h-4 w-4" />;
export const slashTarget = (item: MentionItem): SlashTarget => JSON.parse(item.id) as SlashTarget;

/** The agent files of one `.agents/` of a home as rows: AGENTS.md, automations, rules, skills (by folder) and memory */
export function homeRows(home: AgentsHome, base: string, paths: string[]): MentionItem[] {
    const root = joinPath(base, '.agents');
    const row = (path: string, name: string, kind: string, Icon: typeof FileText, isFolder = false): MentionItem => {
        const target: SlashTarget = { home: home.id, path: path ? joinPath(root, ...path.split('/')) : root, name, isFolder };
        return { id: JSON.stringify(target), name, kind, icon: draw(Icon) };
    };
    const files = paths.map(path => path.replace(/\\/g, '/').replace(/^\.?\//, '')).sort();
    /** `ending` is cut from the name; a skill is named and picked as its folder */
    const inside = (part: keyof typeof KINDS, ending: RegExp, folder = false) => files
        .filter(file => file.startsWith(`${part}/`) && ending.test(file))
        .map(file => row(folder ? file.replace(ending, '') : file, file.slice(part.length + 1).replace(ending, ''), KINDS[part].kind, KINDS[part].icon, folder));
    return [
        ...(files.includes('AGENTS.md') ? [row('AGENTS.md', 'AGENTS.md', 'Instructions', FileText)] : []),
        ...inside('automations', /\.(ya?ml|json)$/i),
        ...inside('rules', /\.md$/i),
        ...inside('skills', /\/SKILL\.md$/, true),
        ...inside('memory', /\.md$/i),
    ];
}

/** The whole `.agents/` folder, for an instruction about the home itself */
const wholeHome = (home: AgentsHome, base: string): MentionItem => {
    const name = `Everything in ${home.name}`;
    const target: SlashTarget = { home: home.id, path: joinPath(base, '.agents'), name, isFolder: true };
    return { id: JSON.stringify(target), name, kind: 'Folder', icon: draw(Folder) };
};

/** The "/" list of the Agents chat: Personal and the added projects, each opening what is in its `.agents/`.
 * Installed tools are not here: "@" lists them. The folders are read again when `fresh` changes. */
export function useSlashItems(homes: AgentsHome[], current: string | null, fresh: string): MentionItem[] {
    const [files, setFiles] = useState<Record<string, string[]>>({});
    const key = homes.map(home => `${home.id}|${home.name}|${home.bases.join('|')}`).join('\n');
    useEffect(() => {
        let live = true;
        for (const base of homes.flatMap(home => home.bases)) {
            const root = joinPath(base, '.agents');
            fsApi.listDir({ dir_path: root, root_path: root, recursive: true })
                .then(result => { if (live) setFiles(all => ({ ...all, [base]: result.items.filter(item => !item.isFolder).map(item => item.path) })); })
                .catch(reason => { if (live && !(reason instanceof CepError && reason.code === -32004)) console.warn('[Agents] Could not list', root, reason); });
        }
        return () => { live = false; };
    }, [key, fresh]); // eslint-disable-line react-hooks/exhaustive-deps
    return useMemo(() => homes.map(home => {
        const main = home.bases.find(base => files[base]?.length) ?? home.bases[0];
        return {
            id: `home:${home.id}`, name: home.name, kind: home.id === current ? 'This chat' : home.id === null ? '' : 'Project',
            icon: draw(home.id === current ? FolderOpen : Folder),
            items: main ? [wholeHome(home, main), ...home.bases.flatMap(base => homeRows(home, base, files[base] ?? []))] : [],
        };
    }), [key, current, files]); // eslint-disable-line react-hooks/exhaustive-deps
}
