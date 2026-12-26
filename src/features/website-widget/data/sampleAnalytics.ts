import type { Analytics, AnalyticsLive, AnalyticsPart, AnalyticsRequest, AnalyticsSettings, PageCount, TotalId } from './analyticsRecords.ts';
import type { Report, ReportNumber } from './leadRecords.ts';
import { DAY, MINUTE, SAMPLE_NOW, pick } from './sampleRows.ts';

/** All of this is made up. One chat every five minutes, as in the sample chats; the other numbers are a share of it. */
const HOUR = 60 * MINUTE, CHAT_EVERY = 5 * MINUTE;
interface SamplePage { page: string; title: string; views: number; seconds: number; scroll: number; left: number; chat: number; sections: [name: string, seen: number, seconds: number, clicks: number][] }
const usual: SamplePage['sections'] = [['Top of the page', 1, 9, 0.12], ['Main text', 0.7, 21, 0.05], ['Pictures', 0.48, 8, 0.09], ['Questions and answers', 0.3, 12, 0.11], ['Footer', 0.18, 2, 0.03]];
const PAGES: SamplePage[] = [
    { page: '/', title: 'Home', views: 0.27, seconds: 38, scroll: 54, left: 0.31, chat: 0.16, sections: [['Picture and headline', 1, 7, 0.18], ['What we build', 0.76, 11, 0.09], ['Flats on sale', 0.61, 16, 0.22], ['What buyers say', 0.34, 5, 0.01], ['Contact form', 0.21, 6, 0.07], ['Footer', 0.17, 1, 0.02]] },
    { page: '/flats/2bhk', title: '2BHK flats', views: 0.19, seconds: 96, scroll: 71, left: 0.22, chat: 0.29, sections: [['Pictures', 1, 24, 0.34], ['Price and size', 0.91, 31, 0.21], ['Floor plan', 0.72, 22, 0.26], ['Location map', 0.51, 11, 0.12], ['Loan calculator', 0.38, 15, 0.19], ['Similar flats', 0.22, 4, 0.08]] },
    { page: '/pricing', title: 'Prices', views: 0.14, seconds: 81, scroll: 66, left: 0.27, chat: 0.24, sections: [['Headline', 1, 4, 0.01], ['Price table', 0.88, 42, 0.31], ['What is included', 0.63, 18, 0.06], ['Payment plan', 0.44, 13, 0.09], ['Questions and answers', 0.29, 9, 0.12]] },
    { page: '/flats/3bhk', title: '3BHK flats', views: 0.09, seconds: 74, scroll: 63, left: 0.25, chat: 0.09, sections: usual },
    { page: '/delivery', title: 'Delivery and returns', views: 0.07, seconds: 44, scroll: 58, left: 0.41, chat: 0.07, sections: usual },
    { page: '/contact', title: 'संपर्क करें और हमारे कार्यालय का पता', views: 0.06, seconds: 29, scroll: 80, left: 0.48, chat: 0.08, sections: usual },
    { page: '/blog/how-to-check-the-papers-of-a-flat-before-you-buy-it', title: 'How to check the papers of a flat before you buy it', views: 0.05, seconds: 132, scroll: 49, left: 0.62, chat: 0.02, sections: usual },
    { page: '/about', title: 'About us', views: 0.04, seconds: 33, scroll: 57, left: 0.35, chat: 0.01, sections: usual },
    { page: '/gallery', title: 'Gallery', views: 0.035, seconds: 52, scroll: 69, left: 0.3, chat: 0.015, sections: usual },
    { page: '/loans', title: 'Home loans', views: 0.025, seconds: 67, scroll: 61, left: 0.33, chat: 0.015, sections: usual },
    { page: '/jobs', title: 'Jobs', views: 0.02, seconds: 41, scroll: 73, left: 0.55, chat: 0.005, sections: usual },
    { page: '/privacy', title: 'Privacy', views: 0.01, seconds: 12, scroll: 22, left: 0.6, chat: 0.005, sections: usual },
];
const SOURCES: [source: string, medium: string | undefined, visits: number, chats: number][] = [['Google', 'search', 0.36, 0.38], ['Direct', undefined, 0.22, 0.17], ['Instagram', 'social', 0.18, 0.24], ['WhatsApp link', undefined, 0.11, 0.13], ['Google Ads', 'paid', 0.08, 0.05], ['Facebook', 'social', 0.05, 0.03]];
const DEVICES: [device: string, browser: string, visits: number][] = [['Phone', 'Chrome', 0.51], ['Phone', 'Safari', 0.17], ['Computer', 'Chrome', 0.18], ['Computer', 'Edge', 0.06], ['Computer', 'Safari', 0.04], ['Tablet', 'Chrome', 0.04]];
const PLACES: [string, number][] = [['Asia/Kolkata', 0.88], ['Asia/Dubai', 0.05], ['Europe/London', 0.03], ['America/New_York', 0.02], ['Asia/Singapore', 0.02]];
const SECONDS: [from: number, to: number | null, part: number][] = [[0, 10, 0.21], [10, 30, 0.19], [30, 60, 0.17], [60, 180, 0.24], [180, 600, 0.14], [600, null, 0.05]], VIEWS: typeof SECONDS = [[1, 2, 0.41], [2, 3, 0.2], [3, 5, 0.22], [5, 10, 0.13], [10, null, 0.04]];
const NEEDS_DETAIL: AnalyticsPart[] = ['sections', 'engagement'];

/** Chats between two moments; the newest sample chat is at `SAMPLE_NOW` */
const chatsIn = (from: number, to: number): number => Math.max(0, Math.floor((SAMPLE_NOW - from) / CHAT_EVERY) - Math.max(-1, Math.ceil((SAMPLE_NOW - to) / CHAT_EVERY) - 1));
/** More on the days before the weekend, a little up from month to month, and never twice the same */
function visitsIn(from: number, to: number): number {
    let sum = 0;
    for (let at = from; at < Math.min(to, SAMPLE_NOW); at += HOUR) {
        const day = Math.floor(at / DAY), hour = new Date(at).getUTCHours(), week = [0.82, 0.95, 1, 1.02, 1.1, 1.28, 1.16][new Date(at).getUTCDay()];
        const light = hour > 2 && hour < 17 ? 1.35 : 0.4;
        sum += Math.max(0, 62 * week * light * (0.88 + pick(day, 70, 24) / 100) * (1 + (day - SAMPLE_NOW / DAY) / 900)) * Math.min(1, (Math.min(to, SAMPLE_NOW) - at) / HOUR);
    }
    return Math.round(sum);
}
type Counted = { visits: number; page_views: number; opened_widget: number; chats: number; leads: number };
const counted = (row: Counted, records: Report['numbers'], time: 'value' | 'before'): Counted => { const chats = records?.chats[time], leads = records?.leads[time]; return chats == null || leads == null ? row : { ...row, opened_widget: Math.min(row.visits, Math.round(chats * 1.4)), chats, leads }; };
const count = (from: number, to: number) => { const visits = visitsIn(from, to), chats = chatsIn(from, to); return { visits, page_views: Math.round(visits * 2.9), opened_widget: Math.min(visits, Math.round(chats * 1.4)), chats, leads: Math.round(chats * 0.99) }; };

/** `records`: the chats and leads that were really counted in the sample rows, so that they are the same here and in a report */
export function sampleAnalytics({ from_ms: from, to_ms: to, before_ms: before, page, parts, limit = 100 }: AnalyticsRequest, { level, sample_percent }: AnalyticsSettings, records?: Report['numbers']): Analytics {
    const detail = level === 'detailed' || level === 'live', all = counted(count(from, to), records, 'value'), old = before === undefined ? null : counted(count(before, from), records, 'before');
    const base: Analytics = { level, sampled_percent: detail ? sample_percent : 100, dropped: 0, without_consent: 0, not_kept: level === 'off' ? [...parts] : detail ? [] : NEEDS_DETAIL.filter(part => parts.includes(part)) };
    const wanted = (part: AnalyticsPart) => parts.includes(part) && !base.not_kept.includes(part);
    const known = page === undefined ? null : PAGES.find(one => one.page === page), part = page === undefined ? 1 : known?.views ?? 0, talk = page === undefined ? 1 : known?.chat ?? 0;
    const share = (row: ReturnType<typeof count>) => ({ visits: Math.round(row.visits * (page === undefined ? 1 : Math.min(1, part * 1.7))), page_views: Math.round(row.page_views * part), opened_widget: Math.round(row.opened_widget * talk), chats: Math.round(row.chats * talk), leads: Math.round(row.leads * talk) });
    const now = share(all), then = old && share(old), number = (id: keyof typeof now): ReportNumber => ({ value: now[id], before: then ? then[id] : null });
    if (wanted('totals')) {
        const totals: Partial<Record<TotalId, ReportNumber>> = { visits: number('visits'), visitors: { value: Math.round(now.visits * 0.78), before: then && Math.round(then.visits * 0.8) }, page_views: number('page_views'), opened_widget: number('opened_widget'), chats: number('chats'), leads: number('leads') };
        // The average of a visit; of one page when a page is asked for
        const seconds = page === undefined ? 154 : known?.seconds ?? 0;
        totals.seconds_in_sight = { value: seconds, before: then && Math.round(seconds * 0.94) };
        base.totals = totals;
    }
    if (wanted('by_time')) {
        const step = to - from <= 2 * DAY ? HOUR : DAY;
        base.by_time = Array.from({ length: Math.min(400, Math.ceil((to - from) / step)) }, (_, at) => {
            const row = share(count(from + at * step, Math.min(to, from + (at + 1) * step))), of = now.visits > 0 ? row.visits / now.visits : 0;
            // More chats on a day with more visits; the sum of the days stays the total
            return { at_ms: from + at * step, ...row, opened_widget: Math.round(now.opened_widget * of), chats: Math.round(now.chats * of), leads: Math.round(now.leads * of) };
        });
    }
    if (wanted('pages')) base.pages = PAGES.filter(one => page === undefined || one.page === page).slice(0, limit).map((one): PageCount => {
        const views = Math.round(all.page_views * one.views);
        return { page: one.page, title: one.title, views, visitors: Math.round(views * 0.71), seconds_in_sight: one.seconds, scroll_percent: one.scroll, left_here: Math.round(views * one.left * 0.6),
            opened_widget: Math.round(all.opened_widget * one.chat), chats: Math.round(all.chats * one.chat), leads: Math.round(all.leads * one.chat) };
    });
    if (wanted('sources')) base.sources = SOURCES.map(([source, medium, visits, chats]) => ({ source, ...(medium && { medium }), visits: Math.round(now.visits * visits), chats: Math.round(now.chats * chats), leads: Math.round(now.leads * chats) }));
    if (wanted('devices')) base.devices = DEVICES.map(([device, browser, visits]) => ({ device, browser, visits: Math.round(now.visits * visits) }));
    if (wanted('places')) base.places = PLACES.map(([place, visits]) => ({ place, visits: Math.round(now.visits * visits) }));
    if (wanted('sections')) base.sections = known ? known.sections.map(([section, seen, seconds, clicks]) => ({ page: known.page, section, seen: Math.round(now.page_views * seen), seconds_in_sight: seconds, clicks: Math.round(now.page_views * clicks) })) : [];
    if (wanted('path')) base.path = [{ step: 'visited', count: now.visits }, { step: 'opened', count: now.opened_widget }, { step: 'wrote', count: now.chats }, { step: 'form_started', count: Math.round(now.leads * 0.88) }, { step: 'form_sent', count: Math.round(now.leads * 0.72) }, { step: 'won', count: records?.won.value ?? Math.round(now.leads * 0.19) }];
    if (wanted('engagement')) { const groups = (of: typeof SECONDS) => of.map(([from, to, part]) => ({ from, to, count: Math.round(now.visits * part) })); base.engagement = { seconds_in_visit: groups(SECONDS), pages_in_visit: groups(VIEWS) }; }
    return base;
}

/** `round` goes up with every question, so the numbers move as on a real website */
export function sampleLive({ level }: AnalyticsSettings, round: number): AnalyticsLive {
    if (level !== 'live') return { level, now: 0, pages: [] };
    const pages = PAGES.slice(0, 6).map((one, at) => ({ page: one.page, visitors: Math.max(0, Math.round(one.views * 34) + pick(round, 80 + at, 3) - 1) })).filter(one => one.visitors > 0);
    return { level, now: pages.reduce((sum, one) => sum + one.visitors, 0), pages };
}
