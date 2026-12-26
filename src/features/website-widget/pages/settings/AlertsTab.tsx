import { useSyncExternalStore } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Play } from '@cluaiz/ui/icon/lucide';
import { Dropdown } from '@cluaiz/ui/select';
import { soundManager } from '../../../../services/sound/soundManager';
import { useNotificationStore } from '../../../../store/ui/useNotificationStore';
import { QUIET_TIMES, SOUNDS, alertStore, usualAlerts, type AlertKind, type AlertSettings, type AlertSound, type QuietTime } from '../../alerts/alertSettings.ts';
import { Group, Row, ToggleRow } from './SettingParts';

const KINDS: readonly { kind: AlertKind; title: string; says?: string }[] = [
    { kind: 'waiting', title: 'A visitor waits for a person', says: 'Repeats each minute until somebody takes the chat.' },
    { kind: 'mine', title: 'A new message in my chats' },
    { kind: 'lead', title: 'A new lead' },
    { kind: 'followUp', title: 'A follow-up is due', says: 'Once, on the day that is set on the lead. For your leads and those without an owner.' },
    { kind: 'newChat', title: 'Every new chat', says: 'Also those that the AI answers alone.' },
];
const SOUND_WORDS: Record<AlertSound, string> = { none: 'None', soft: 'Soft bell', clear: 'Clear bell' };
const quietWords = (quiet: QuietTime) => (quiet === 'none' ? 'Never' : quiet.split('-').map(hour => `${hour}:00`).join(' to '));

export function AlertsTab({ userId, viewer }: { userId: string; viewer: boolean }) {
    const kept = useSyncExternalStore(alertStore.subscribe, () => alertStore.get(userId)), settings = kept ?? usualAlerts(viewer), appSounds = useNotificationStore(state => state.soundEnabled);
    const put = (next: Partial<AlertSettings>) => {
        if (alertStore.set(userId, { ...settings, ...next })) toast.success('Saved'); else toast.warning('This computer could not keep it. It holds until you close the App.');
    };
    return <>
        <Group title="Tell me when" says="For you, on this computer, while the App is open. The rest of the team chooses for itself.">
            {KINDS.map(({ kind, title, says }) => <ToggleRow key={kind} title={title} says={says} on={settings.tell[kind]} onChange={on => put({ tell: { ...settings.tell, [kind]: on } })} />)}
        </Group>
        <Group title="How">
            <ToggleRow title="Message in the App" says="In the corner of the window, on every page of the App." on={settings.notice} onChange={notice => put({ notice })} />
            <ToggleRow title="Show the name and the text" says="Off: it only says “New message”." on={settings.text} disabled={!settings.notice} onChange={text => put({ text })} />
            <Row wide title="Sound" says={appSounds ? undefined : 'All sounds are off in the settings of the App, under Notifications.'}>
                <Dropdown aria-label="Sound" trigger="field" size="sm" select="single" value={settings.sound} onChange={sound => put({ sound: sound as AlertSound })} options={Object.entries(SOUND_WORDS).map(([value, label]) => ({ value, label }))} />
                <IconButton size="sm" aria-label="Play the sound" title="Play" disabled={settings.sound === 'none'} onClick={() => { if (settings.sound !== 'none') soundManager.playPreview(SOUNDS[settings.sound]); }}><Play aria-hidden="true" /></IconButton></Row>
            <Row wide title="Quiet time" says="Only a visitor who waits for a person comes through.">
                <Dropdown aria-label="Quiet time" trigger="field" size="sm" select="single" value={settings.quiet} onChange={quiet => put({ quiet: quiet as QuietTime })} options={QUIET_TIMES.map(value => ({ value, label: quietWords(value) }))} /></Row>
        </Group>
    </>;
}
