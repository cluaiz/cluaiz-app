import type { AnalyticsSettings } from '../data/analyticsRecords.ts';
import { readRefusal, type CepCall } from '../data/cepSource.ts';
import { NotSupported } from '../data/source.ts';
import { keepsLook, readWidget, sameSettings, type Fields, type ServerWidget } from './widgetConfig.ts';

/** `checking`: not asked yet. `empty`: the server can hold widgets and has none. `problem`: see `error`. */
export type ServerPhase = 'checking' | 'problem' | 'empty' | 'ready';
export interface ServerState {
    phase: ServerPhase;
    error?: unknown;
    widgets: ServerWidget[];
    widget: ServerWidget | null;
    saving: boolean;
    /** Why the last save failed; gone with the next one */
    saveError?: unknown;
    /** Somebody else saved since this widget was read: nothing was written, and this is theirs */
    newer: ServerWidget | null;
}

export interface SaveAsk {
    config: Fields;
    /** Names of the pictures in the settings, and how to read some of them */
    pictures: string[];
    readPictures(names: string[]): Promise<Record<string, string>>;
}

/** One setting that is written at once: how to find it in the configuration, and the configuration with the new value */
export interface SettingChange { read(config: Fields): unknown; write(config: Fields): Fields }

const codeOf = (error: unknown) => (error as { code?: unknown } | null)?.code;
const wasChanged = (error: unknown) => codeOf(error) === -32005;
const FIRST: ServerState = { phase: 'checking', widgets: [], widget: null, saving: false, newer: null };

/** The one place that reads and writes a widget on the server. It never decides which of two versions wins. */
/**
 * The days of the numbers begin in the zone of the settings, else in that of the office hours, else in UTC, which is half past five in
 * the morning in India. So the zone of this computer is sent only when neither is there.
 */
function zoneFor({ config }: ServerWidget): { time_zone?: string } {
    const office = (config as { behavior?: { ai?: { policy?: { officeHoursTimezone?: unknown } } } }).behavior?.ai?.policy?.officeHoursTimezone;
    return typeof office === 'string' && office.trim() ? {} : { time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

export class WidgetServer {
    private now = FIRST;
    private readonly listeners = new Set<() => void>();
    private asked = 0;
    private readonly call: CepCall;
    constructor(call: CepCall) { this.call = call; }

    state = (): ServerState => this.now;
    subscribe = (tell: () => void) => { this.listeners.add(tell); return () => { this.listeners.delete(tell); }; };
    private set(next: Partial<ServerState>) { this.now = { ...this.now, ...next }; this.listeners.forEach(tell => tell()); }

    private async ask(method: string, params: Fields): Promise<unknown> {
        try { return await this.call<unknown>(method, params); } catch (error) { throw readRefusal(method, error); }
    }

    private async list(): Promise<ServerWidget[]> {
        const answer = await this.ask('widgets.list', {}) as { widgets?: unknown } | null;
        if (!Array.isArray(answer?.widgets)) throw new NotSupported('widgets.list', 'widgets');
        return answer.widgets.map(one => {
            const widget = readWidget(one);
            if (!widget) throw new Error('The server sent a widget that cannot be read.');
            return widget;
        });
    }

    /** The widget this computer knows, else the one of its project, else the only one. With several the user chooses. */
    async open(known: { id?: string; projectId?: string }): Promise<void> {
        const round = ++this.asked;
        this.set({ ...FIRST });
        try {
            const widgets = await this.list();
            if (round !== this.asked) return;
            const ofProject = widgets.filter(one => known.projectId && one.project_id === known.projectId);
            const widget = widgets.find(one => one.id === known.id) ?? (ofProject.length === 1 ? ofProject[0] : widgets.length === 1 ? widgets[0] : null);
            this.set({ phase: widgets.length ? 'ready' : 'empty', widgets, widget });
        } catch (error) {
            if (round === this.asked) this.set({ phase: 'problem', error });
        }
    }

    choose(id: string) { this.set({ widget: this.now.widgets.find(one => one.id === id) ?? null, newer: null, saveError: undefined }); }

    /** After somebody else's save: go on from their version, whichever of the two is kept */
    takeNewer(): ServerWidget | null {
        const { newer } = this.now;
        if (newer) this.hold(newer);
        return newer;
    }
    private hold(widget: ServerWidget) {
        const widgets = this.now.widgets.some(one => one.id === widget.id) ? this.now.widgets.map(one => one.id === widget.id ? widget : one) : [...this.now.widgets, widget];
        this.set({ phase: 'ready', widgets, widget, newer: null, saveError: undefined });
    }

    /** Null when it was not written; the state says why. One save at a time. */
    async save(ask: SaveAsk): Promise<ServerWidget | null> {
        if (this.now.saving) return null;
        this.set({ saving: true, saveError: undefined });
        try {
            const base = this.now.widget;
            // This server cannot refuse an old edit, so it is asked first. Between the question and the save a small gap stays.
            if (base && base.version === undefined) {
                const live = (await this.list()).find(one => one.id === base.id);
                if (live && live.updated_at !== base.updated_at) return this.stale(live);
                if (!live) return await this.readNewer(base.id, new Error('The widget is not on the server any more.'));
            }
            const saved = await this.write(ask, base);
            this.hold(saved);
            return saved;
        } catch (error) {
            if (wasChanged(error)) return await this.readNewer(String(ask.config.id), error);
            this.set({ saveError: error });
            return null;
        } finally {
            this.set({ saving: false });
        }
    }

    /** Writes only the setting of the website numbers. See `saveSetting`. */
    saveAnalytics(analytics: AnalyticsSettings): Promise<boolean> {
        return this.rewrite(on => ({ ...on.config, analytics: { ...zoneFor(on), ...on.config.analytics as Fields | null | undefined, ...analytics } }));
    }

    /**
     * Writes one setting on the version that the page read. Other edits of this computer stay unsaved, and those of somebody else stay as
     * they are. When somebody else changed the same setting in between, theirs stays and this throws.
     * True: the version this computer worked on is still the newest one. False: somebody saved in between, and `newer` has theirs.
     */
    saveSetting(change: SettingChange): Promise<boolean> {
        return this.rewrite(on => change.write(on.config), change.read);
    }

    private async rewrite(make: (on: ServerWidget) => Fields, read?: SettingChange['read']): Promise<boolean> {
        const base = this.now.widget, seen = this.now.newer ?? base;
        if (!base || !seen || this.now.saving) throw new Error(base ? 'Another save is running. Try again in a moment.' : 'There is no widget on the server yet.');
        const write = (on: ServerWidget) => this.write({ config: make(on), pictures: [], readPictures: async () => ({}) }, on);
        const live = async () => {
            const found = (await this.list()).find(one => one.id === base.id);
            if (!found) throw new Error('The widget is not on the server any more.');
            if (read && !sameSettings(read(found.config), read(seen.config))) {
                this.stale(found);
                throw new Error('Somebody else changed this setting. You see theirs now.');
            }
            return found;
        };
        this.set({ saving: true });
        try {
            let on = seen.version === undefined ? await live() : seen, saved: ServerWidget;
            try { saved = await write(on); } catch (error) {
                if (!wasChanged(error)) throw error;
                on = await live();
                saved = await write(on);
            }
            const mine = on === base || (base.version === undefined && on.updated_at === base.updated_at);
            if (mine) this.hold(saved); else this.stale(saved);
            // An older server leaves out what it does not know, and says nothing
            if (read && !sameSettings(read(saved.config), read(make(on)))) throw new Error('The connected server cannot keep this setting yet.');
            return mine;
        } finally { this.set({ saving: false }); }
    }

    /** Takes the widget off the server. Its chats and leads stay, and so does the draft of this computer. */
    async deleteWidget(): Promise<void> {
        const { widget, saving } = this.now;
        if (!widget || saving) throw new Error(widget ? 'A save is running. Try again in a moment.' : 'There is no widget on the server.');
        this.set({ saving: true });
        try {
            await this.ask('widgets.delete', { widget_id: widget.id });
            const widgets = this.now.widgets.filter(one => one.id !== widget.id);
            this.set({ phase: widgets.length ? 'ready' : 'empty', widgets, widget: null, newer: null, saveError: undefined });
        } finally { this.set({ saving: false }); }
    }

    /** Something before the save went wrong, such as a picture that cannot be read */
    refuse(error: unknown) { this.set({ saveError: error }); }

    private stale(newer: ServerWidget): null { this.set({ newer }); return null; }
    private async readNewer(id: string, error: unknown): Promise<null> {
        try {
            const widgets = await this.list(), live = widgets.find(one => one.id === id);
            if (live) return this.stale(live);
            // Deleted since it was read: the next save makes it again, with the same id
            this.set({ phase: widgets.length ? 'ready' : 'empty', widgets, widget: null, saveError: new Error('Somebody deleted this widget on the server. Your settings are kept on this computer. Save again to make it again.') });
            return null;
        } catch { /* The refusal itself is the better reason */ }
        this.set({ saveError: error });
        return null;
    }

    private async write({ config, pictures, readPictures }: SaveAsk, base: ServerWidget | null): Promise<ServerWidget> {
        const missing = base && !base.pictures ? [] : pictures.filter(name => !base?.pictures?.includes(name));
        const extra: Fields = { ...(base ? base.version !== undefined && { version: base.version } : { version: 0 }), ...(missing.length > 0 && { pictures: await readPictures(missing) }) };
        let answer: unknown;
        try { answer = await this.ask('widgets.upsert', { config, ...extra }); } catch (error) {
            // A new widget on a server from before versions and pictures
            if (base || !(error instanceof NotSupported) || !error.parameter) throw error;
            answer = await this.ask('widgets.upsert', { config });
        }
        const saved = readWidget((answer as { widget?: unknown } | null)?.widget);
        if (!saved) throw new Error('The server did not say what it saved. Read the widget again before you go on.');
        return saved;
    }

    /** Chats or leads that stayed from a widget that was deleted: then the lists are worth opening without a widget */
    async hasRecords(): Promise<boolean> {
        try {
            const answer = await this.ask('widgets.overview', {}) as { conversations?: unknown; leads?: unknown } | null;
            return [answer?.conversations, answer?.leads].some(counts => counts && Object.values(counts).some(count => Number(count) > 0));
        } catch { return false; }
    }
}

export const lookIsMissing = (widget: ServerWidget | null) => widget !== null && !keepsLook(widget);
