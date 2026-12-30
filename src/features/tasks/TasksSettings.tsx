import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Clock, Moon, Play, Volume2, VolumeX } from '@cluaiz/ui/icon';
import { CalendarDays, RotateCw, ShieldCheck } from '@cluaiz/ui/icon/lucide';
import { Button } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
import { CepError } from '../../api/client/cep';
import { errorMessage } from '../../api/client/errors';
import { getConfig, setConfig, type ConfigSections } from '../../api/engine/config/config.api';
import { soundManager } from '../../services/sound/soundManager';
import { ALERT_SOUNDS, COMPLETION_SOUNDS } from '../../store/ui/useNotificationStore';
import { SettingSection } from '../settings/SharedComponents';
import { Switch, ThemeRow, ThemeRows } from '../settings/theme/themeControls';
import { beforeWords, remindWords, REMIND_CHOICES, spanWords } from './remind';
import { TimeField } from './TimeField';
import { useTaskSettings, type FirstDay } from './taskSettings';

type Kept = ConfigSections['todos'];
const NONE = 'none', SNOOZES = [5, 10, 15, 30, 60, 120], MOST = 40_320;
const FIRST_DAYS: Record<FirstDay, string> = { system: 'As the system', monday: 'Monday', sunday: 'Sunday', saturday: 'Saturday' };
const choices = (numbers: number[], words: (minutes: number) => string) => [...new Set(numbers)].sort((a, b) => a - b).map(minutes => ({ value: String(minutes), label: words(minutes) }));

/** When reminders come is kept by the Engine, which sends them. `absent`: this Engine has no tasks of a person, so no reminders */
function useKept() {
    const [kept, setKept] = useState<Kept | null>(null), [problem, setProblem] = useState(''), [absent, setAbsent] = useState(false);
    const read = (work: Promise<Kept>) => work.then(found => { setKept(found); setProblem(''); }, error => { if (error instanceof CepError && error.code === -32602) setAbsent(true); else setProblem(errorMessage(error)); });
    useEffect(() => { void read(getConfig('todos')); }, []);
    return { kept, problem, absent, save: (patch: Partial<Kept>) => void read(setConfig('todos', patch)) };
}

function Remind({ kept, save }: { kept: Kept; save: (patch: Partial<Kept>) => void }) {
    const values = kept.remind.length ? kept.remind.map(String) : [NONE];
    return <Dropdown size="sm" align="end" aria-label={`Remind: ${remindWords(kept.remind)}`} label={remindWords(kept.remind)} values={values} allowCustomInput customInputPlaceholder="Minutes before"
        onValuesChange={next => {
            if (next.includes(NONE) && !values.includes(NONE)) return save({ remind: [] });
            const minutes = next.filter(one => one !== NONE).map(Number).filter(one => Number.isInteger(one) && one >= 0 && one <= MOST);
            save({ remind: [...new Set(minutes)].sort((a, b) => a - b) });
        }} options={[{ value: NONE, label: 'No reminder' }, { type: 'separator' }, ...choices([...REMIND_CHOICES, ...kept.remind], beforeWords)]} />;
}

/** Settings > Tasks: when to be reminded, how it sounds, and how the calendar looks */
export function TasksSettings() {
    const { kept, problem, absent, save } = useKept(), settings = useTaskSettings(), { set } = settings;
    const [dayTime, setDayTime] = useState<string | null>(null);
    const toggle = (key: 'sound' | 'quiet' | 'tellFailed' | 'tellWaiting' | 'tellFinished', label: string) => ({ onClick: () => set({ [key]: !settings[key] }), control: <Switch checked={settings[key]} onChange={next => set({ [key]: next })} label={label} /> });
    const time = (label: string, value: string, onChange: (next: string) => void, onBlur?: () => void) => <TimeField label={label} value={value} onChange={next => { if (next) onChange(next); }} onBlur={onBlur} />;
    return <div className="space-y-2xl select-none">
        {!absent && <SettingSection title="Reminders">
            <ThemeRows>
                <ThemeRow icon={Bell} title="Remind me" description={problem || 'For every task that has no reminder of its own. Several are possible.'} control={kept && <Remind kept={kept} save={save} />} />
                {kept && <ThemeRow icon={Clock} title="Tasks without a time" description="They remind at this time of their day."
                    control={time('Time of day for tasks without a time', dayTime ?? kept.day_time, setDayTime, () => { if (dayTime && dayTime !== kept.day_time) save({ day_time: dayTime }); setDayTime(null); })} />}
                <ThemeRow icon={RotateCw} title="Later" description="How long the button on a reminder puts it off."
                    control={<Dropdown size="sm" align="end" aria-label="Put a reminder off for" value={String(settings.snooze)} onChange={next => { const minutes = Number(next); if (Number.isInteger(minutes) && minutes > 0 && minutes <= 1440) set({ snooze: minutes }); }} allowCustomInput customInputPlaceholder="Minutes" options={choices([...SNOOZES, settings.snooze], spanWords)} />} />
            </ThemeRows>
        </SettingSection>}
        <SettingSection title="Sound and quiet hours">
            <ThemeRows>
                <ThemeRow icon={settings.sound ? Volume2 : VolumeX} title="Sound" description="Plays with a reminder. Volume and all sounds of the App are in Notifications." {...toggle('sound', 'Sound of reminders')}
                    control={<>
                        {settings.sound && <span className="contents" onClick={event => event.stopPropagation()}>
                            <Dropdown size="sm" align="end" aria-label="Sound" value={settings.soundId} onChange={soundId => { set({ soundId }); soundManager.playPreview(soundId); }} options={[...COMPLETION_SOUNDS, ...ALERT_SOUNDS].map(({ id, label }) => ({ value: id, label }))} />
                            <Button size="icon" variant="outline" aria-label="Play the sound" onClick={() => soundManager.playPreview(settings.soundId)}><Play size={13} aria-hidden="true" /></Button>
                        </span>}
                        {toggle('sound', 'Sound of reminders').control}
                    </>} />
                <ThemeRow icon={Moon} title="Quiet hours" description="No sound and no notification of the system. The reminder waits in the App." {...toggle('quiet', 'Quiet hours')}>
                    {settings.quiet && <div className="mt-md flex flex-wrap items-center gap-sm text-sm text-[var(--text-secondary)]" onClick={event => event.stopPropagation()}>
                        From {time('Quiet from', settings.quietFrom, quietFrom => set({ quietFrom }))} to {time('Quiet until', settings.quietTo, quietTo => set({ quietTo }))}
                    </div>}
                </ThemeRow>
            </ThemeRows>
        </SettingSection>
        <SettingSection title="Automations and agents">
            <ThemeRows>
                <ThemeRow icon={AlertTriangle} title="Tell me when an automation failed" description="With the reason, and a way to its runs." {...toggle('tellFailed', 'Failed automations')} />
                <ThemeRow icon={ShieldCheck} title="Tell me when something waits for my yes" description="An automation or an agent asks before it goes on." {...toggle('tellWaiting', 'Questions of automations and agents')} />
                <ThemeRow icon={CheckCircle2} title="Tell me when an automation worked" description="For each run. All of them are also in Tasks under Finished." {...toggle('tellFinished', 'Automations that worked')} />
            </ThemeRows>
        </SettingSection>
        <SettingSection title="Calendar">
            <ThemeRows>
                <ThemeRow icon={CalendarDays} title="First day of the week" description="In the calendar of the tasks."
                    control={<Dropdown size="sm" align="end" aria-label="First day of the week" value={settings.firstDay} onChange={next => set({ firstDay: next as FirstDay })} options={Object.entries(FIRST_DAYS).map(([value, label]) => ({ value, label }))} />} />
            </ThemeRows>
        </SettingSection>
    </div>;
}
