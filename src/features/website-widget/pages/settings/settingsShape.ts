import type { SettingChange } from '../../server/widgetServer.ts';
import { isFields, type Fields } from '../../server/widgetConfig.ts';

const fields = (value: unknown): Fields => (isFields(value) ? value : {});

export type LimitId = 'org_daily_messages' | 'messages_per_visitor_per_minute' | 'message_max_chars' | 'messages_per_widget_per_minute' | 'visitors_per_ip_per_hour' | 'requests_per_visitor_per_hour';
export interface LimitRow { id: LimitId; title: string; says?: string; unit: string; most: number; /** Under "More limits" */ more?: boolean }
/** `most`: 40,000 letters is the rule of the server; the others keep a slip of the finger from switching a limit off */
export const LIMITS: readonly LimitRow[] = [
    { id: 'org_daily_messages', title: 'Messages in a day', says: 'In 24 hours, all widgets of your organization together. After that a visitor reads that there are too many messages.', unit: 'a day', most: 1_000_000 },
    { id: 'messages_per_visitor_per_minute', title: 'Messages from one visitor', unit: 'a minute', most: 120 },
    { id: 'message_max_chars', title: 'Longest message', unit: 'letters', most: 40_000 },
    { id: 'messages_per_widget_per_minute', title: 'All messages', says: 'Of this widget.', unit: 'a minute', most: 5_000, more: true },
    { id: 'visitors_per_ip_per_hour', title: 'New visitors from one address', says: 'An office or a school shares one address.', unit: 'an hour', most: 1_000, more: true },
    { id: 'requests_per_visitor_per_hour', title: 'Forms and calls for a person', says: 'From one visitor.', unit: 'an hour', most: 500, more: true },
];
export const MOST_DAYS = 3_650;

export interface WidgetSettings {
    paused: boolean;
    /** The zone in which the server counts days */
    zone: string;
    /** Undefined: this server has no such setting, so the page has no row for it */
    keepDays?: number;
    keepUnsent?: boolean;
    limits: Partial<Record<LimitId, number>>;
}

const zoneOwn = (config: Fields): string | null => { const zone = fields(config.analytics).time_zone; return typeof zone === 'string' && zone.trim() ? zone.trim() : null; };
/** The order of the server: its own setting, then the office hours, then UTC */
function zoneOf(config: Fields): string {
    const office = fields(fields(fields(config.behavior).ai).policy).officeHoursTimezone;
    return zoneOwn(config) ?? (typeof office === 'string' && office.trim() ? office.trim() : 'UTC');
}

export function readSettings(config: Fields): WidgetSettings {
    const limits = fields(config.limits), days = fields(config.retention).retention_days;
    return {
        paused: config.status === 'paused', zone: zoneOf(config),
        ...(typeof days === 'number' && { keepDays: days }), ...(typeof config.keep_form_attempts === 'boolean' && { keepUnsent: config.keep_form_attempts }),
        limits: Object.fromEntries(LIMITS.flatMap(({ id }) => (typeof limits[id] === 'number' ? [[id, limits[id]]] : []))),
    };
}

/** Each change touches its own key. Everything else in the configuration goes back as it came, also what this page does not know. */
export const changes = {
    paused: (paused: boolean): SettingChange => ({ read: config => config.status, write: config => ({ ...config, status: paused ? 'paused' : 'active' }) }),
    zone: (time_zone: string): SettingChange => ({ read: zoneOwn, write: config => ({ ...config, analytics: { ...fields(config.analytics), time_zone } }) }),
    keepDays: (retention_days: number): SettingChange => ({ read: config => fields(config.retention).retention_days, write: config => ({ ...config, retention: { ...fields(config.retention), retention_days } }) }),
    keepUnsent: (keep_form_attempts: boolean): SettingChange => ({ read: config => config.keep_form_attempts, write: config => ({ ...config, keep_form_attempts }) }),
    limit: (id: LimitId, value: number): SettingChange => ({ read: config => fields(config.limits)[id], write: config => ({ ...config, limits: { ...fields(config.limits), [id]: value } }) }),
};

/** A whole number from 1 to `most`; null when the text is none. "5,000" and "5 000" are read as people write them. */
export function readNumber(text: string, most: number): number | null {
    const plain = text.trim().replace(/(\d)[,\s](?=\d)/g, '$1'), value = Number(plain);
    return /^\d+$/.test(plain) && value >= 1 && value <= most ? value : null;
}

/** A system that cannot list them still offers the present zone, UTC and the one of this computer */
const everyZone = (): string[] => (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [Intl.DateTimeFormat().resolvedOptions().timeZone];
/** "Kolkata" finds it, and so does "India" where the system knows the name of the zone */
export function zoneChoices(now: string, all: readonly string[] = everyZone(), at = new Date()): { value: string; label: string; description?: string }[] {
    const list = ['UTC', ...all];
    // The system may know an older name of the same place, such as Asia/Calcutta
    return (list.includes(now) ? [...new Set(list)] : [now, ...new Set(list)]).map(zone => ({ value: zone, label: zoneName(zone), ...(zoneWords(zone, at) && { description: zoneWords(zone, at) }) }));
}
export const zoneName = (zone: string): string => (zone.includes('/') ? zone.split('/').slice(1).reverse().join(', ').replace(/_/g, ' ') : zone);
function zoneWords(zone: string, at: Date): string {
    const part = (timeZoneName: 'long' | 'shortOffset') => new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName }).formatToParts(at).find(one => one.type === 'timeZoneName')?.value ?? '';
    try { return zone === 'UTC' ? '' : `${part('long')}, ${part('shortOffset')}`; } catch { return ''; }
}

/** Made-up settings for the sample data. They change like those of a server and are gone with the page. */
export const SAMPLE_CONFIG: Fields = {
    status: 'active', identity: { name: 'Sample widget' }, retention: { retention_days: 90 }, keep_form_attempts: false, analytics: { level: 'basic', keep_days: 400, time_zone: 'Asia/Kolkata' },
    limits: { org_daily_messages: 5_000, messages_per_visitor_per_minute: 12, message_max_chars: 20_000, messages_per_widget_per_minute: 120, visitors_per_ip_per_hour: 20, requests_per_visitor_per_hour: 30 },
};
