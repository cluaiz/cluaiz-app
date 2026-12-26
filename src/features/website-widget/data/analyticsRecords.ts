import type { ReportNumber } from './leadRecords.ts';

/** What the website counts about its visitors, as `widgets.analytics` sends it. Contract: `.agent/plans/2026-12-26-widget-round-two.md`. */

export const ANALYTICS_LEVELS = ['off', 'basic', 'detailed', 'live'] as const;
export type AnalyticsLevel = typeof ANALYTICS_LEVELS[number];
export const ANALYTICS_PARTS = ['totals', 'by_time', 'pages', 'sources', 'devices', 'places', 'sections', 'path', 'engagement'] as const;
export type AnalyticsPart = typeof ANALYTICS_PARTS[number];

/** The setting of a widget. Every value has a default on the server, so a missing one is not an error. */
export interface AnalyticsSettings {
    level: AnalyticsLevel;
    /** Days that the day numbers are kept */
    keep_days: number;
    /** Days that single visits are kept (detailed and live) */
    keep_visit_days: number;
    sample_percent: number;
    flush_seconds: number;
    ask_consent: boolean;
}
export const USUAL_ANALYTICS: AnalyticsSettings = { level: 'basic', keep_days: 400, keep_visit_days: 30, sample_percent: 100, flush_seconds: 30, ask_consent: true };

export interface AnalyticsRequest {
    from_ms: number;
    to_ms: number;
    /** Begin of the time to compare with; it ends at `from_ms` */
    before_ms?: number;
    page?: string;
    parts: AnalyticsPart[];
    limit?: number;
}

export type TotalId = 'visits' | 'visitors' | 'page_views' | 'opened_widget' | 'chats' | 'leads' | 'seconds_in_sight';
export interface TimeCount { at_ms: number; visits: number; page_views: number; opened_widget: number; chats: number; leads: number }
export interface PageCount {
    page: string;
    title?: string;
    views: number;
    visitors: number;
    /** The average of a view in seconds, how far down in percent, and visits that ended here. An older script of the website sends none. */
    seconds_in_sight?: number | null;
    scroll_percent?: number | null;
    left_here?: number | null;
    opened_widget: number;
    chats: number;
    leads: number;
}
export interface SourceCount { source: string; medium?: string; visits: number; chats: number; leads: number }
export interface DeviceCount { device: string; browser?: string; visits: number }
export interface PlaceCount { place: string; visits: number }
/** The order of the server says nothing about the place on the page. `seconds_in_sight` is the average of those who saw it. */
export interface SectionCount { page: string; section: string; seen: number; seconds_in_sight: number; clicks: number }
/** How many visits were this long, or had so many pages; `to` is not in it any more, and null means no end */
export interface VisitGroup { from: number; to: number | null; count: number }
export interface Engagement { seconds_in_visit: VisitGroup[]; pages_in_visit: VisitGroup[] }
export type PathStep = 'visited' | 'opened' | 'wrote' | 'form_started' | 'form_sent' | 'won';

export interface Analytics {
    level: AnalyticsLevel;
    sampled_percent: number;
    /** Bundles that the server left out while it was busy */
    dropped: number;
    /** Visits without details, because the visitor did not agree */
    without_consent: number;
    /** Parts that this level does not keep */
    not_kept: AnalyticsPart[];
    totals?: Partial<Record<TotalId, ReportNumber>>;
    by_time?: TimeCount[];
    pages?: PageCount[];
    sources?: SourceCount[];
    devices?: DeviceCount[];
    places?: PlaceCount[];
    sections?: SectionCount[];
    path?: { step: PathStep; count: number }[];
    engagement?: Engagement;
}
export interface AnalyticsLive { level: AnalyticsLevel; now: number; pages: { page: string; visitors: number }[] }

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
export const deviceName = ({ device, browser }: Pick<DeviceCount, 'device' | 'browser'>): string => [device, browser].filter(Boolean).map(word => capital(word!)).join(', ');
/** The browser tells its time zone and no address: `Asia/Kolkata` is read as `Kolkata, Asia` */
export const placeName = (zone: string): string => (zone.includes('/') ? [...zone.split('/')].reverse().join(', ').replace(/_/g, ' ') : capital(zone));

const isFields = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const isLevel = (value: unknown): value is AnalyticsLevel => (ANALYTICS_LEVELS as readonly unknown[]).includes(value);
const between = (value: unknown, least: number, most: number, usual: number) => (typeof value === 'number' && value >= least && value <= most ? value : usual);

/** The setting in the configuration of a widget: only the level, or the level with its details. Null: this server has none. */
export function readAnalytics(value: unknown): AnalyticsSettings | null {
    if (isLevel(value)) return { ...USUAL_ANALYTICS, level: value };
    if (!isFields(value) || !isLevel(value.level)) return null;
    return {
        level: value.level, keep_days: between(value.keep_days, 1, 1100, USUAL_ANALYTICS.keep_days), keep_visit_days: between(value.keep_visit_days, 1, 400, USUAL_ANALYTICS.keep_visit_days),
        sample_percent: between(value.sample_percent, 1, 100, USUAL_ANALYTICS.sample_percent), flush_seconds: between(value.flush_seconds, 5, 3600, USUAL_ANALYTICS.flush_seconds),
        ask_consent: typeof value.ask_consent === 'boolean' ? value.ask_consent : USUAL_ANALYTICS.ask_consent,
    };
}

const each = (sum: unknown, of: unknown): number | null => (typeof sum === 'number' && typeof of === 'number' && of > 0 ? sum / of : null);
type Rows = Record<string, unknown>[];
/** The server adds the seconds up; a reader wants to know how long one visit, one view, one look is */
const averages: Partial<Record<AnalyticsPart, (row: Record<string, unknown>) => unknown>> = { pages: row => each(row.seconds_in_sight, row.views), sections: row => each(row.seconds_in_sight, row.seen) ?? 0 };
function readTotals(totals: Record<string, unknown>): Analytics['totals'] {
    const { seconds_in_sight: seconds, visits } = totals as NonNullable<Analytics['totals']>;
    const { seconds_in_sight: _sum, ...others } = totals as NonNullable<Analytics['totals']>;
    const value = each(seconds?.value, visits?.value);
    return { ...others, ...(value && { seconds_in_sight: { value, before: each(seconds?.before, visits?.before) } }) };
}

/** The answer of a server; null when it is none. A part of another form is left out, so it is never drawn wrong. */
export function readAnalyticsAnswer(answer: Record<string, unknown>): Analytics | null {
    if (!isLevel(answer.level)) return null;
    const lists = ANALYTICS_PARTS.filter(part => part !== 'totals' && part !== 'engagement' && Array.isArray(answer[part]) && (answer[part] as unknown[]).every(isFields));
    return {
        level: answer.level, sampled_percent: between(answer.sampled_percent, 0, 100, 100), dropped: typeof answer.dropped === 'number' ? answer.dropped : 0, without_consent: typeof answer.without_consent === 'number' ? answer.without_consent : 0,
        not_kept: Array.isArray(answer.not_kept) ? answer.not_kept.filter((part): part is AnalyticsPart => (ANALYTICS_PARTS as readonly unknown[]).includes(part)) : [],
        ...(isFields(answer.totals) && { totals: readTotals(answer.totals) }),
        ...Object.fromEntries(lists.map(part => { const average = averages[part], rows = answer[part] as Rows; return [part, average ? rows.map(row => ({ ...row, seconds_in_sight: average(row) })) : rows]; })),
        ...(isFields(answer.engagement) && Array.isArray(answer.engagement.seconds_in_visit) && Array.isArray(answer.engagement.pages_in_visit) && { engagement: answer.engagement as unknown as Engagement }),
    };
}
