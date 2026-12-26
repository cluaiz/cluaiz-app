import type { AnalyticsLevel, AnalyticsPart, PageCount, SectionCount, TimeCount, TotalId } from '../../data/analyticsRecords.ts';
import type { Unit } from '../reports/measures.ts';
import { durationText } from '../reports/blockText.ts';

export const LEVELS: Record<AnalyticsLevel, { label: string; gives: string; costs: string }> = {
    off: { label: 'Off', gives: 'Visits are not counted. Chats and leads work as before.', costs: 'Work for the server: none.' },
    basic: { label: 'Basic', gives: 'Visits, pages, how long and how far they are read, sources, devices and places, as numbers for each day. No single visit is stored.', costs: 'Work for the server: very little. It counts in memory and writes the numbers together. Right for a small server.' },
    detailed: { label: 'Detailed', gives: 'Also which part of a page people look at and where they click, and how long a visit lasts.', costs: 'Work for the server: some. One small message when a visitor leaves a page, and each visit takes storage for some days.' },
    live: { label: 'Live', gives: 'Also who is on the website at this moment, and on which page.', costs: 'Work for the server: the most. The same as Detailed, and a question every 10 seconds while this page is open.' },
};
export const PART_NAMES: Partial<Record<AnalyticsPart, string>> = { pages: 'Pages', sources: 'Where visitors come from', devices: 'Devices', places: 'Places', sections: 'Where attention goes', path: 'The way of a visitor', engagement: 'Length of a visit' };

export const TOTALS: readonly { id: TotalId; label: string; unit: Unit; /** Its line in the chart */ line?: keyof Omit<TimeCount, 'at_ms'> }[] = [
    { id: 'visitors', label: 'Visitors', unit: 'count' }, { id: 'visits', label: 'Visits', unit: 'count', line: 'visits' }, { id: 'page_views', label: 'Page views', unit: 'count', line: 'page_views' },
    { id: 'opened_widget', label: 'Opened the chat', unit: 'count', line: 'opened_widget' }, { id: 'chats', label: 'Chats', unit: 'count', line: 'chats' }, { id: 'leads', label: 'Leads', unit: 'count', line: 'leads' },
    { id: 'seconds_in_sight', label: 'Time per visit', unit: 'duration' },
];

export interface PageSort { column: string; direction: 'asc' | 'desc' }
const valueOf = (row: PageCount, column: string): string | number => { const value = row[column as keyof PageCount]; return column === 'page' ? row.title ?? row.page : value ?? -1; };
/** The pages that fit the search, in the chosen order. At most some hundred, so the App sorts them itself. */
export function shownPages(pages: readonly PageCount[], search: string, { column, direction }: PageSort): PageCount[] {
    const words = search.trim().toLowerCase(), turn = direction === 'asc' ? 1 : -1;
    return pages.filter(one => !words || one.page.toLowerCase().includes(words) || one.title?.toLowerCase().includes(words)).sort((a, b) => {
        const x = valueOf(a, column), y = valueOf(b, column);
        return turn * (typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y) : Number(x) - Number(y)) || a.page.localeCompare(b.page);
    });
}
/** A column in which no page has a number is not sent by this website */
export const hasColumn = (pages: readonly PageCount[], column: 'seconds_in_sight' | 'scroll_percent' | 'left_here'): boolean => pages.some(one => Boolean(one[column]));

/** The parts of a page, the one that is looked at the longest first. The server orders by the sum of all visitors, and the page shows the average, so it is ordered here. */
export function attention(sections: readonly SectionCount[]): { items: { id: string; label: string; value: number; text: string; detail: string }[]; most: string | null } {
    const all = Math.max(0, ...sections.map(one => one.seen)), sorted = [...sections].sort((a, b) => b.seconds_in_sight - a.seconds_in_sight), top = sorted[0]?.seconds_in_sight ? sorted[0] : null;
    return {
        most: top?.section ?? null,
        items: sorted.map(({ section, seen, seconds_in_sight, clicks }, at) => ({ id: `${at}-${section}`, label: section, value: seconds_in_sight, text: durationText(seconds_in_sight * 1000),
            detail: [`Seen by ${all > 0 ? Math.round((seen / all) * 100) : 0}%`, `${clicks.toLocaleString()} ${clicks === 1 ? 'click' : 'clicks'}`].join(', ') })),
    };
}
/** An hour or a day, as wide as the steps are */
export function timeLabels(rows: readonly TimeCount[]): string[] {
    const hours = rows.length > 1 && rows[1].at_ms - rows[0].at_ms < 20 * 3_600_000, days = new Set(rows.map(one => new Date(one.at_ms).toDateString())).size;
    return rows.map(({ at_ms }) => (hours ? new Date(at_ms).toLocaleString([], { hour: 'numeric', ...(days > 1 && { day: 'numeric', month: 'short' }) }) : new Date(at_ms).toLocaleDateString([], { day: 'numeric', month: 'short' })));
}
