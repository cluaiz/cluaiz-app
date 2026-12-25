import { useEffect, useState } from 'react';
import { SettingSection } from './SharedComponents';
import { ThemeRows, ThemeRow, Switch, ValueBadge, CONTROL_FRAME } from './theme/themeControls';
import { AlertTriangle, AppWindow, Bell, BellRing, CheckCircle2, Moon, Phone, Play, Send, Volume2, VolumeX } from '@cluaiz/ui/icon';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { Dropdown, type DropdownOption } from '@cluaiz/ui/select';
import {
    useNotificationStore,
    TRANSMISSION_SOUNDS,
    COMPLETION_SOUNDS,
    ALERT_SOUNDS,
    type SoundOption,
} from '../../store/ui/useNotificationStore';
import { soundManager } from '../../services/sound/soundManager';

const toOptions = (list: SoundOption[]): DropdownOption[] => list.map(sound => ({
    value: sound.id,
    label: sound.label,
    description: sound.description,
}));

/** Sound picker for one event: list (drawn above the page, so the card cannot cut it off), play, on / off */
function SoundPicker({ options, value, onChange, enabled, onToggle, playing, onPlay, label }: {
    options: DropdownOption[]; value: string; onChange: (id: string) => void;
    enabled: boolean; onToggle: (next: boolean) => void; playing: boolean; onPlay: () => void; label: string;
}) {
    return (
        <>
            <div className="w-[190px]">
                <Dropdown options={options} value={value} onChange={onChange} />
            </div>
            <button
                type="button"
                onClick={onPlay}
                title="Play"
                aria-label={`Play ${label} sound`}
                className={`${CONTROL_FRAME} w-8 flex items-center justify-center cursor-pointer transition-colors ${
                    playing ? '!bg-[var(--accent-color)] text-[var(--accent-contrast)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
                <Play size={13} className="fill-current ml-0.5" />
            </button>
            <Switch checked={enabled} onChange={onToggle} label={`${label} sound`} />
        </>
    );
}

/**
 * Settings > Notifications, in the same rows as Settings > Theme. Every switch here changes what the App does
 * (soundManager and the desktop notification code read these values); the two old "Chat mentions" and
 * "Security alerts" switches were removed because nothing in the App read them.
 */
export function NotificationsSettings() {
    const store = useNotificationStore();
    const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
    const [playing, setPlaying] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<string | null>(null);

    useEffect(() => {
        setPermission(soundManager.getPermissionStatus());
    }, []);

    const play = (soundId: string) => {
        setPlaying(soundId);
        soundManager.playPreview(soundId);
        window.setTimeout(() => setPlaying(current => (current === soundId ? null : current)), 900);
    };

    const setCallSounds = (on: boolean) => {
        store.setSoundOnCall(on);
        if (on) soundManager.playCall('agent-done', true);
    };

    const sendTest = async () => {
        const result = await soundManager.testNotification();
        setPermission(result);
        setTestResult(result === 'granted' ? 'Sent. Look at the corner of your screen.' : 'Not allowed yet. Restart the App once; it allows notifications at start.');
    };

    const statusText = permission === 'granted'
        ? 'Allowed'
        : permission === 'unsupported' ? 'Not supported here' : 'Not allowed yet';

    return (
        <div className="space-y-2xl select-none">
            <SettingSection title="Desktop notifications">
                <ThemeRows>
                    <ThemeRow
                        icon={Bell}
                        title="Notify when an answer is ready"
                        description="Shows a desktop notification when a reply finishes while the App is in the background."
                        onClick={() => store.setDesktopPush(!store.desktopPush)}
                        control={<Switch checked={store.desktopPush} onChange={store.setDesktopPush} label="Desktop notifications" />}
                    />
                    <ThemeRow
                        icon={BellRing}
                        title="Test"
                        description={testResult ?? `Status: ${statusText}. Sends one notification now.`}
                        control={
                            <button
                                type="button"
                                onClick={sendTest}
                                className={`${CONTROL_FRAME} px-md text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--state-hover)] cursor-pointer transition-colors`}
                            >
                                Send a test
                            </button>
                        }
                    />
                </ThemeRows>
            </SettingSection>

            <SettingSection title="Sounds">
                <ThemeRows>
                    <ThemeRow
                        icon={store.soundEnabled ? Volume2 : VolumeX}
                        title="Sound effects"
                        description="Short sounds when you send, when a reply finishes and when something fails."
                        onClick={() => store.setSoundEnabled(!store.soundEnabled)}
                        control={<Switch checked={store.soundEnabled} onChange={store.setSoundEnabled} label="Sound effects" />}
                    />
                    {store.soundEnabled && (
                        <>
                            <ThemeRow
                                icon={Volume2}
                                title="Volume"
                                description="Loudness of every App sound."
                                control={<ValueBadge>{Math.round(store.volume * 100)}%</ValueBadge>}
                            >
                                <ElasticSlider min={0} max={1} step={0.05} value={store.volume} onChange={store.setVolume} />
                            </ThemeRow>
                            <ThemeRow
                                icon={Send}
                                title="Message sent"
                                description="Plays when you send a message."
                                control={<SoundPicker label="Message sent" options={toOptions(TRANSMISSION_SOUNDS)} value={store.selectedSendSound} onChange={store.setSelectedSendSound}
                                    enabled={store.soundOnSend} onToggle={store.setSoundOnSend} playing={playing === store.selectedSendSound} onPlay={() => play(store.selectedSendSound)} />}
                            />
                            <ThemeRow
                                icon={CheckCircle2}
                                title="Reply finished"
                                description="Plays when the assistant finishes answering."
                                control={<SoundPicker label="Reply finished" options={toOptions(COMPLETION_SOUNDS)} value={store.selectedCompleteSound} onChange={store.setSelectedCompleteSound}
                                    enabled={store.soundOnComplete} onToggle={store.setSoundOnComplete} playing={playing === store.selectedCompleteSound} onPlay={() => play(store.selectedCompleteSound)} />}
                            />
                            <ThemeRow
                                icon={AlertTriangle}
                                title="Error"
                                description="Plays when the Engine reports an error or the connection drops."
                                control={<SoundPicker label="Error" options={toOptions(ALERT_SOUNDS)} value={store.selectedErrorSound} onChange={store.setSelectedErrorSound}
                                    enabled={store.soundOnError} onToggle={store.setSoundOnError} playing={playing === store.selectedErrorSound} onPlay={() => play(store.selectedErrorSound)} />}
                            />
                            <ThemeRow
                                icon={Phone}
                                title="Voice calls and agents"
                                description="Soft sounds when a call starts or ends, the microphone goes on or off, and an agent starts, is done, asks you or fails."
                                onClick={() => setCallSounds(!store.soundOnCall)}
                                control={<Switch checked={store.soundOnCall} onChange={setCallSounds} label="Voice calls and agents" />}
                            />
                        </>
                    )}
                </ThemeRows>
            </SettingSection>

            <SettingSection title="When to play">
                <ThemeRows>
                    <ThemeRow
                        icon={AppWindow}
                        title="Only when the App is in the background"
                        description="No sounds while you are looking at the App."
                        onClick={() => store.setSoundsInBackgroundOnly(!store.soundsInBackgroundOnly)}
                        control={<Switch checked={store.soundsInBackgroundOnly} onChange={store.setSoundsInBackgroundOnly} label="Background only" />}
                    />
                    <ThemeRow
                        icon={Moon}
                        title="Quiet hours"
                        description="No sounds from 10 PM to 7 AM. Desktop notifications still show."
                        onClick={() => store.setQuietHours(!store.quietHours)}
                        control={<Switch checked={store.quietHours} onChange={store.setQuietHours} label="Quiet hours" />}
                    />
                </ThemeRows>
            </SettingSection>
        </div>
    );
}
