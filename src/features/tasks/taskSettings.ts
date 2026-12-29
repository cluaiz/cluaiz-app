import { create } from 'zustand';
import type { EventCalendarView } from '@cluaiz/ui/display';
import { AVAILABLE_SOUNDS, COMPLETION_SOUNDS } from '../../store/ui/useNotificationStore';

export type FirstDay = 'system' | 'monday' | 'sunday' | 'saturday';
/** How this App shows and announces tasks. When a reminder is due is a setting of the Engine, because the Engine sends it. */
export interface TaskSettings {
    firstDay: FirstDay;
    calendarView: EventCalendarView;
    sound: boolean;
    soundId: string;
    quiet: boolean;
    quietFrom: string;
    quietTo: string;
    /** Minutes */
    snooze: number;
    tellFailed: boolean;
    tellWaiting: boolean;
    tellFinished: boolean;
}
export const TASK_SETTINGS: TaskSettings = { firstDay: 'system', calendarView: 'month', sound: true, soundId: COMPLETION_SOUNDS[0].id, quiet: false, quietFrom: '22:00', quietTo: '07:00', snooze: 10, tellFailed: true, tellWaiting: true, tellFinished: false };

const KEY = 'cluaiz_task_settings';
const time = (value: unknown) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
/** What is kept, with the default in place of anything that is not a value of its setting */
export function readTaskSettings(kept: unknown): TaskSettings {
    const found = kept && typeof kept === 'object' ? kept as Record<string, unknown> : {}, all: Record<string, unknown> = { ...TASK_SETTINGS };
    const right: Partial<Record<keyof TaskSettings, (value: unknown) => boolean>> = {
        firstDay: value => ['system', 'monday', 'sunday', 'saturday'].includes(value as string), calendarView: value => ['month', 'week', 'day'].includes(value as string),
        soundId: value => AVAILABLE_SOUNDS.some(sound => sound.id === value), quietFrom: time, quietTo: time, snooze: value => Number.isInteger(value) && Number(value) > 0 && Number(value) <= 1440,
    };
    for (const key of Object.keys(TASK_SETTINGS) as (keyof TaskSettings)[]) if (right[key] ? right[key]!(found[key]) : typeof found[key] === 'boolean') all[key] = found[key];
    return all as unknown as TaskSettings;
}
const load = () => { try { return readTaskSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return TASK_SETTINGS; } };

export const useTaskSettings = create<TaskSettings & { set: (change: Partial<TaskSettings>) => void }>((set, get) => ({
    ...load(),
    set: change => {
        set(change);
        const { set: _, ...all } = get();
        try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* it counts until the App closes */ }
    },
}));

/** 0 is Sunday. A browser that does not say what the system uses gets Monday, the first day of ISO 8601. */
export function weekStartOf(firstDay: FirstDay, language = navigator.language): number {
    if (firstDay !== 'system') return { monday: 1, sunday: 0, saturday: 6 }[firstDay];
    try {
        const locale = new Intl.Locale(language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
        return (locale.getWeekInfo?.() ?? locale.weekInfo)!.firstDay % 7;
    } catch { return 1; }
}

/** Whether a time of the day lies in the quiet hours, also over midnight */
export function isQuiet({ quiet, quietFrom, quietTo }: Pick<TaskSettings, 'quiet' | 'quietFrom' | 'quietTo'>, clock: string): boolean {
    if (!quiet || quietFrom === quietTo) return false;
    return quietFrom < quietTo ? clock >= quietFrom && clock < quietTo : clock >= quietFrom || clock < quietTo;
}
