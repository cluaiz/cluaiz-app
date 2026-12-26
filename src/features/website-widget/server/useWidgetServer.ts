import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { AnalyticsSettings } from '../data/analyticsRecords.ts';
import { callCep } from '../../../api/client/cep';
import { DEFAULT_STUDIO_CONFIG, mergeStudioConfig } from '../studio/types';
import { readAssetsAsData, setServerPictures } from '../studio/widgetAssets';
import { externalizeInlineImages, type WidgetJsonDocument } from '../studio/widgetFileStore';
import { readAddress } from './addresses.ts';
import { fromServer, isSaved, pictureNames, sameSettings, toServerConfig, type ServerWidget, type WidgetDraft } from './widgetConfig.ts';
import { WidgetServer, type ServerState, type SettingChange } from './widgetServer.ts';

/** The page that owns the draft on this computer (`widget.json`) */
export interface DraftHost {
    /** What the page shows now, also between two drawings */
    current(): WidgetJsonDocument;
    /** The draft of the folder that is open has been read, or cannot be */
    ready: boolean;
    baseDir: string;
    /** Null until the projects are known */
    projectIds: string[] | null;
    readOnly: boolean;
    /** The address the App itself uses for the server */
    engineAddress: string;
    /** Shows it and writes it into `widget.json` */
    show(doc: WidgetJsonDocument): void;
    /** Opens the folder of a project; its own draft is read then */
    openProject(projectId: string): void;
    /** Writes a copy beside `widget.json` and gives its path */
    keepCopy(doc: WidgetJsonDocument): Promise<string>;
}

/** A draft of this computer that was not on the server and is not shown now */
export interface KeptDraft { doc: WidgetJsonDocument; path: string }

export interface WidgetServerView {
    state: ServerState;
    /** A save would change nothing */
    same: boolean;
    kept: KeptDraft | null;
    /** No widget, and no chats or leads from an earlier one */
    nothingYet: boolean;
    serverAddress: string;
    save(): Promise<void>;
    /** Only this setting; the edits of the Studio stay as they are, saved or not */
    saveAnalytics(settings: AnalyticsSettings): Promise<void>;
    /** One setting of the page Settings, at once. `inDraft` makes the same change in the draft, when the Studio has the setting too */
    saveSetting(change: SettingChange, inDraft?: (doc: WidgetJsonDocument) => WidgetJsonDocument): Promise<void>;
    /** Takes the widget off the server. The draft of this computer stays. */
    deleteWidget(): Promise<void>;
    again(): void;
    choose(id: string): void;
    /** After somebody else's save */
    showTheirs(): Promise<void>;
    saveMine(): Promise<void>;
    openKept(): void;
    dropKept(): void;
}

const stampOf = (widget: ServerWidget) => widget.version ?? widget.updated_at;
const markOf = (widget: ServerWidget) => ({ id: widget.id, stamp: stampOf(widget) });
const draftOf = (doc: WidgetJsonDocument): WidgetDraft => ({ projectId: doc.projectId, serverAddress: doc.serverAddress ?? '', studioConfig: doc.studioConfig });
const read = (widget: ServerWidget, draft: WidgetDraft): WidgetDraft => {
    const raw = fromServer(widget, draft, DEFAULT_STUDIO_CONFIG);
    return { ...raw, studioConfig: mergeStudioConfig(raw.studioConfig) };
};
const newId = () => `w-${crypto.randomUUID().replace(/-/g, '')}`;

export function useWidgetServer(host: DraftHost): WidgetServerView {
    const [server] = useState(() => new WidgetServer((method, params, options) => callCep(method, params, options)));
    const state = useSyncExternalStore(server.subscribe, server.state), { phase, widget } = state;
    const [kept, setKept] = useState<KeptDraft | null>(null), [nothingYet, setNothingYet] = useState(false);
    const latest = useRef(host), opened = useRef(false), settled = useRef<string | null>(null), copied = useRef<unknown>(null);
    latest.current = host;

    const ask = () => { const doc = latest.current.current(); settled.current = null; void server.open({ id: doc.server?.id, projectId: doc.projectId }); };
    useEffect(() => { if (host.ready && !opened.current) { opened.current = true; ask(); } }, [host.ready]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (phase !== 'empty') { setNothingYet(false); return; }
        let gone = false;
        void server.hasRecords().then(some => { if (!gone) setNothingYet(!some); });
        return () => { gone = true; };
    }, [phase, server]);

    const engineAddress = readAddress(host.engineAddress).origin ?? '';
    // Pictures that were chosen on another computer are drawn from the server
    useEffect(() => {
        setServerPictures(widget?.pictures && engineAddress ? { base: `${engineAddress}/v1/widget/${encodeURIComponent(widget.id)}/pictures/`, names: widget.pictures } : null);
        return () => setServerPictures(null);
    }, [widget, engineAddress]);

    /** Shows the server's version. A draft that is not in it is copied first; without a copy nothing is replaced. */
    async function take(theirs: ServerWidget, copy: boolean): Promise<void> {
        const mine = latest.current.current();
        if (copy && !latest.current.readOnly) {
            const path = await latest.current.keepCopy(mine);
            setKept({ doc: mine, path });
        }
        latest.current.show({ ...mine, ...read(theirs, draftOf(mine)), server: markOf(theirs) });
    }

    // The first look at a widget: is there a draft here that the server does not have?
    useEffect(() => {
        if (!host.ready || !host.projectIds || !widget || settled.current === widget.id) return;
        const doc = host.current(), draft = draftOf(doc);
        const like = { ...draft, projectId: draft.projectId || widget.project_id, serverAddress: draft.serverAddress || read(widget, draft).serverAddress };
        const same = isSaved(like, widget, read), untouched = sameSettings(doc.studioConfig, DEFAULT_STUDIO_CONFIG);
        const mine = doc.server?.id === widget.id && doc.server.stamp === stampOf(widget);
        // The draft of its project is in the folder of the project
        if (!mine && doc.projectId !== widget.project_id && host.projectIds.includes(widget.project_id)) {
            if (!same && !untouched && !host.readOnly) void host.keepCopy(doc).then(path => { copied.current = doc.studioConfig; setKept({ doc, path }); }, () => undefined);
            host.openProject(widget.project_id);
            return;
        }
        settled.current = widget.id;
        // Edits on top of the version that the server still has: they are only not saved yet
        if (mine && !same && !host.readOnly) return;
        // That folder may have had no draft; then this is the one that was copied already
        void take(widget, !same && !untouched && copied.current !== doc.studioConfig).catch(error => server.refuse(error));
    }, [host.ready, host.baseDir, host.projectIds, widget]); // eslint-disable-line react-hooks/exhaustive-deps

    const doc = host.current(), serverAddress = doc.serverAddress || engineAddress;
    const same = useMemo(() => widget !== null && isSaved(draftOf(doc), widget, read), [doc, widget]);

    async function save(): Promise<void> {
        const { baseDir } = latest.current, before = latest.current.current(), base = server.state().widget;
        const id = base?.id ?? before.server?.id ?? newId();
        settled.current = id;
        let ready = before;
        // A picture inside the settings becomes a file first: the server takes files only
        try { if (baseDir) ready = await externalizeInlineImages(baseDir, before); } catch (error) { server.refuse(error); return; }
        const draft = { ...draftOf(ready), serverAddress: ready.serverAddress || engineAddress };
        const saved = await server.save({ config: toServerConfig(draft, id, base?.config), pictures: pictureNames(ready.studioConfig), readPictures: names => readAssetsAsData(baseDir, names) });
        if (!saved) return;
        // What was typed during the save stays, and counts as not saved
        const now = latest.current.current();
        latest.current.show({ ...(now === before ? ready : now), serverAddress: draft.serverAddress, server: markOf(saved) });
        setKept(null);
    }

    /** After a setting was written without the draft: the draft stands on the same settings as before, only the number of the version is new */
    async function written(write: () => Promise<boolean>, inDraft: (doc: WidgetJsonDocument) => WidgetJsonDocument = doc => doc): Promise<void> {
        const before = server.state().widget, unsaved = !before || !isSaved(draftOf(latest.current.current()), before, read), mine = await write(), saved = server.state().widget, { newer } = server.state();
        // Nothing of this computer is waiting to be saved, so there is no choice between two versions
        if (!mine && newer && !unsaved) { try { await take(newer, false); server.takeNewer(); } catch (error) { server.refuse(error); } return; }
        const now = latest.current.current(), next = inDraft(now), marked = mine && before && saved && now.server?.id === saved.id && now.server.stamp === stampOf(before);
        if (marked || next !== now) latest.current.show({ ...next, ...(marked && { server: markOf(saved) }) });
    }

    return {
        state, same, kept, nothingYet, serverAddress, save, again: ask,
        saveAnalytics: settings => written(() => server.saveAnalytics(settings)),
        saveSetting: (change, inDraft) => written(() => server.saveSetting(change), inDraft),
        deleteWidget: () => server.deleteWidget(),
        choose: id => { settled.current = null; server.choose(id); },
        showTheirs: async () => {
            const theirs = server.state().newer;
            if (!theirs) return;
            try { await take(theirs, true); server.takeNewer(); } catch (error) { server.refuse(error); }
        },
        saveMine: async () => { server.takeNewer(); await save(); },
        openKept: () => {
            const base = server.state().widget, now = latest.current.current();
            if (kept) latest.current.show({ ...kept.doc, projectId: kept.doc.projectId || now.projectId, serverAddress: kept.doc.serverAddress || now.serverAddress, server: base ? markOf(base) : undefined });
            setKept(null);
        },
        dropKept: () => setKept(null),
    };
}
