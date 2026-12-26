/** What one person wants to be told on this computer. The server has no place for it. */
export type AlertKind = 'waiting' | 'mine' | 'lead' | 'followUp' | 'newChat';
export type AlertSound = 'none' | 'soft' | 'clear';
/** The hours without alerts, `from-to`; the end is on the next morning when it is smaller */
export type QuietTime = 'none' | '20-8' | '21-9' | '22-7';
export interface AlertSettings {
    tell: Record<AlertKind, boolean>;
    /** A message in the corner of the App */
    notice: boolean;
    /** With the name and the text, or only "New message" */
    text: boolean;
    sound: AlertSound;
    quiet: QuietTime;
}

/** Sounds of the App, as in its own settings */
export const SOUNDS: Record<Exclude<AlertSound, 'none'>, string> = { soft: 'synth:soft-ping', clear: 'synth:crystal-bell' };
export const QUIET_TIMES: readonly QuietTime[] = ['none', '20-8', '21-9', '22-7'];
/** A viewer cannot take a chat, so nothing calls them until they ask for it */
export const usualAlerts = (viewer = false): AlertSettings => ({ tell: { waiting: !viewer, mine: !viewer, lead: !viewer, followUp: !viewer, newChat: false }, notice: true, text: false, sound: 'soft', quiet: '21-9' });

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object';
/** What was kept, with the usual value for whatever is missing or was never possible */
export function readAlerts(kept: unknown, usual = usualAlerts()): AlertSettings {
    if (!isObject(kept)) return usual;
    const tell = isObject(kept.tell) ? kept.tell : {}, on = (value: unknown, or: boolean) => (typeof value === 'boolean' ? value : or);
    return {
        tell: Object.fromEntries(Object.entries(usual.tell).map(([kind, or]) => [kind, on(tell[kind], or)])) as Record<AlertKind, boolean>,
        notice: on(kept.notice, usual.notice), text: on(kept.text, usual.text),
        sound: kept.sound === 'none' || kept.sound === 'soft' || kept.sound === 'clear' ? kept.sound : usual.sound,
        quiet: QUIET_TIMES.includes(kept.quiet as QuietTime) ? kept.quiet as QuietTime : usual.quiet,
    };
}
export function isQuiet(quiet: QuietTime, hour: number): boolean {
    if (quiet === 'none') return false;
    const [from, to] = quiet.split('-').map(Number);
    return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** One settings object for each person of this computer, seen at once by the page and by what watches in the background */
const listeners = new Set<() => void>(), held = new Map<string, AlertSettings | null>();
const placeOf = (user: string) => `website-widget-alerts:${user}`;
export const alertStore = {
    /** Null: this person has not opened the website widget here, so nothing is watched for them */
    get(user: string): AlertSettings | null {
        if (!held.has(user)) {
            let kept: unknown = null;
            try { kept = JSON.parse(localStorage.getItem(placeOf(user)) ?? 'null'); } catch { /* the usual ones */ }
            held.set(user, kept === null ? null : readAlerts(kept));
        }
        return held.get(user)!;
    },
    /** False: it holds only until the App is closed */
    set(user: string, next: AlertSettings): boolean {
        held.set(user, next);
        let kept = true;
        try { localStorage.setItem(placeOf(user), JSON.stringify(next)); } catch { kept = false; }
        listeners.forEach(tell => tell());
        return kept;
    },
    /** The first visit of the widget on this computer switches the usual alerts on */
    begin(user: string, viewer: boolean) { if (!alertStore.get(user)) alertStore.set(user, usualAlerts(viewer)); },
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
};
