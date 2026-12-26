import { toast } from '@cluaiz/ui/feedback';
import { appOutOfSight } from '../../chat/approvals';
import { useProfileAccess } from '../../profile/ProfileAccessState';
import { openExtensionWorkspace } from '../../../extensions/navigation';
import { soundManager } from '../../../services/sound/soundManager';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { showPage, useLayoutStore } from '../../../store/ui/useLayoutStore';
import { openWidgetSource } from '../data/widgetSource.ts';
import { useWidgetNavStore } from '../widgetNavStore';
import { SOUNDS, alertStore, type AlertSettings } from './alertSettings.ts';
import { AlertWatch, type Alert, type AlertPlace } from './alertWatch.ts';

const WIDGET = 'cluaiz.website-widget';
const inWidget = () => { const { activeView, activeExtension } = useLayoutStore.getState(); return activeView === 'extensions' && activeExtension?.extensionId === WIDGET; };

function open(place: AlertPlace): void {
    document.dispatchEvent(new CustomEvent('close-settings'));
    useWidgetNavStore.getState().ask(place);
    if (!inWidget()) openExtensionWorkspace({ extensionId: WIDGET, viewId: 'main' });
    showPage();
}

let waitingNotice: string | null = null;
const nobodyWaits = () => { if (waitingNotice) toast.dismiss(waitingNotice); waitingNotice = null; };

function show(alerts: Alert[], settings: AlertSettings): void {
    if (settings.notice) for (const { kind, title, text, place } of alerts) {
        const action = { label: 'Open', onClick: () => open(place) };
        // It stays until somebody takes the chat; the next minute replaces it
        if (kind === 'waiting') { nobodyWaits(); waitingNotice = toast.warning(title, { description: text, action, duration: 0 }); }
        else toast.info(title, { description: text, action, duration: 8_000 });
    }
    if (settings.sound !== 'none') soundManager.playAlert(SOUNDS[settings.sound], alerts.some(alert => alert.kind === 'waiting'));
}

const toldPlace = (user: string) => `website-widget-alerts-told:${user}`;
const toldOf = (user: string) => ({
    read: () => { try { const kept = JSON.parse(localStorage.getItem(toldPlace(user)) ?? 'null'); return typeof kept?.day === 'string' && Array.isArray(kept.ids) ? kept : null; } catch { return null; } },
    write: (told: { day: string; ids: string[] }) => { try { localStorage.setItem(toldPlace(user), JSON.stringify(told)); } catch { /* told again after a restart */ } },
});

/** Watches for the person who is signed in, in the organization they work in. Another person, organization or server begins anew. */
export function startWidgetAlerts(): () => void {
    let watch: AlertWatch | null = null, watched = '', gone = false;
    const stop = () => { watch?.stop(); watch = null; nobodyWaits(); };
    const look = () => {
        const { identity } = useProfileAccess.getState(), user = identity?.user.id;
        const next = user && alertStore.get(user) ? JSON.stringify([useConnectionStore.getState().getBaseUrl(), user, identity.working_org]) : '';
        if (next === watched) return;
        stop();
        watched = next;
        if (!next || !user) return;
        void openWidgetSource(false).then(source => {
            if (gone || watched !== next) return;
            watch = new AlertWatch({
                source, me: user, settings: () => alertStore.get(user), now: () => new Date(), show, nobodyWaits, told: toldOf(user),
                inboxInSight: () => inWidget() && useWidgetNavStore.getState().page === 'inbox' && !appOutOfSight(),
            });
            watch.start();
        });
    };
    const ends = [useProfileAccess.subscribe(look), useConnectionStore.subscribe(look), alertStore.subscribe(look)];
    look();
    return () => { gone = true; ends.forEach(end => end()); stop(); };
}
