import { useEffect, useState } from 'react';
import { flowsApi, type FlowSummary, type Home } from '../../../api/engine/automation';
import { editFlow, readFlow, setValue, removeAt, valueAt } from '../model/flowDoc';
import { idIn } from '../places/places';
import { flowId, homeOfFlow } from '../useFlows';

/**
 * A workflow's folder lives in its own file, at `meta.folder` ("Clients/Acme"): Automation keeps `meta` as it is and
 * never reads it, so the folder travels with the file (git, copy, import). `flows.list` does not return `meta` yet
 * (Engine gap), so the folder is read with `flows.get` once per file version (its `hash`) and remembered.
 */
const PATH = ['meta', 'folder'];
const STORE = 'cluaiz_flow_folders_v2';
const PARALLEL = 4;

type Cache = Record<string, { hash: string; folder: string }>;
const memory: Cache = (() => { try { return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Cache; } catch { return {}; } })();
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(memory)); } catch { /* the folders are read again next time */ } };

export const cleanFolder = (folder: string) => folder.split('/').map(part => part.trim()).filter(Boolean).join('/');

const folderOf = (text: string) => {
    const value = valueAt(readFlow(text).value, PATH);
    return typeof value === 'string' ? cleanFolder(value) : '';
};

/** The folder of every workflow, by `flowId`; '' is no folder. Missing ones are read in the background, one call a file, so
 *  only while `needed` (the page that shows folders) */
export function useFlowFolders(flows: FlowSummary[] | null, needed = true) {
    const [folders, setFolders] = useState<Record<string, string>>({});
    const [reading, setReading] = useState(0);

    useEffect(() => {
        if (!flows || !needed) return;
        const controller = new AbortController();
        const known = () => Object.fromEntries(flows.map(flow => [flowId(flow), memory[flowId(flow)]?.folder ?? '']));
        setFolders(known());
        const stale = flows.filter(flow => !flow.hash || memory[flowId(flow)]?.hash !== flow.hash);
        if (!stale.length) return;
        setReading(stale.length);
        let next = 0;
        const worker = async () => {
            while (next < stale.length && !controller.signal.aborted) {
                const flow = stale[next++];
                try {
                    const file = await flowsApi.get({ name: flow.name }, controller.signal, homeOfFlow(flow, null));
                    memory[flowId(flow)] = { hash: flow.hash ?? '', folder: folderOf(file.text) };
                } catch { /* an unreadable file stays without a folder */ }
                if (!controller.signal.aborted) setReading(left => left - 1);
            }
        };
        void Promise.all(Array.from({ length: PARALLEL }, worker)).then(() => {
            if (controller.signal.aborted) return;
            // Only the places in this list: the folders of the others are still known when they are shown again
            const homes = new Set(flows.map(flow => idIn(homeOfFlow(flow, null), '')));
            for (const key of Object.keys(memory)) if (homes.has(key.slice(0, key.indexOf('/') + 1)) && !flows.some(flow => flowId(flow) === key)) delete memory[key];
            persist();
            setFolders(known());
        });
        return () => controller.abort();
    }, [flows, needed]);

    return { folders, reading };
}

/** Writes `meta.folder` into the workflow's file and saves it; '' takes it out of any folder.
 * `home`: the home the automation was listed in (`homeOfFlow`); the file is read and saved there */
export async function moveToFolder(flow: FlowSummary, folder: string, home?: Home) {
    const file = await flowsApi.get({ name: flow.name }, undefined, home);
    const clean = cleanFolder(folder);
    const text = editFlow(file.text, file.format, clean ? setValue(PATH, clean) : removeAt(PATH));
    const saved = await flowsApi.save({ text, format: file.format, overwrite: true }, undefined, home);
    memory[flowId(flow)] = { hash: saved.hash ?? '', folder: clean };
    persist();
}

export interface FolderNode { name: string; path: string; count: number; children: FolderNode[] }

/** The folder tree from every workflow's folder path, with how many workflows sit in each (sub)folder */
export function folderTree(folders: Record<string, string>): FolderNode[] {
    const root: FolderNode = { name: '', path: '', count: 0, children: [] };
    for (const path of Object.values(folders)) {
        if (!path) continue;
        let at = root;
        path.split('/').forEach((name, index, parts) => {
            const full = parts.slice(0, index + 1).join('/');
            let child = at.children.find(item => item.name === name);
            if (!child) { child = { name, path: full, count: 0, children: [] }; at.children.push(child); }
            child.count++;
            at = child;
        });
    }
    const sort = (nodes: FolderNode[]) => { nodes.sort((a, b) => a.name.localeCompare(b.name)); nodes.forEach(node => sort(node.children)); return nodes; };
    return sort(root.children);
}
