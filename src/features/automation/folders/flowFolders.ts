import { useEffect, useState, type RefObject } from 'react';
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

/** Read folders are shown and kept this often while more are read */
const SHOW_MS = 150;

/** The folder of every workflow, by `flowId`; '' is no folder. Missing ones are read in the background, one call a file, so
 *  only while `needed` (the page that shows folders), those of the places in `first` before the others. `unread`: not read yet */
export function useFlowFolders(flows: FlowSummary[] | null, needed = true, first?: RefObject<ReadonlySet<Home>>) {
    const [folders, setFolders] = useState<Record<string, string>>({});
    const [unread, setUnread] = useState<ReadonlySet<string>>(new Set());

    useEffect(() => {
        if (!flows || !needed) return;
        const controller = new AbortController();
        const left = new Map(flows.filter(flow => !flow.hash || memory[flowId(flow)]?.hash !== flow.hash).map(flow => [flowId(flow), flow]));
        const waiting = new Set(left.keys());
        let timer: ReturnType<typeof setTimeout> | undefined;
        const show = () => {
            clearTimeout(timer); timer = undefined;
            setFolders(Object.fromEntries(flows.map(flow => [flowId(flow), memory[flowId(flow)]?.folder ?? ''])));
            setUnread(new Set(waiting));
        };
        show();
        if (!left.size) return;
        const worker = async () => {
            while (left.size && !controller.signal.aborted) {
                const [key, flow] = [...left].find(([, item]) => first?.current?.has(homeOfFlow(item, null))) ?? left.entries().next().value!;
                left.delete(key);
                try {
                    const file = await flowsApi.get({ name: flow.name }, controller.signal, homeOfFlow(flow, null));
                    memory[key] = { hash: flow.hash ?? '', folder: folderOf(file.text) };
                } catch { /* an unreadable file stays without a folder */ }
                if (controller.signal.aborted) return;
                waiting.delete(key);
                timer ??= setTimeout(() => { persist(); show(); }, SHOW_MS);
            }
        };
        void Promise.all(Array.from({ length: PARALLEL }, worker)).then(() => {
            if (controller.signal.aborted) return;
            // Only the places in this list: the folders of the others are still known when they are shown again
            const homes = new Set(flows.map(flow => idIn(homeOfFlow(flow, null), ''))), here = new Set(flows.map(flowId));
            for (const key of Object.keys(memory)) if (homes.has(key.slice(0, key.indexOf('/') + 1)) && !here.has(key)) delete memory[key];
            persist();
            show();
        });
        return () => { controller.abort(); clearTimeout(timer); persist(); };
    }, [flows, needed, first]);

    return { folders, unread };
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
