import { useEffect, useState } from 'react';
import type { Analytics, AnalyticsLive, AnalyticsPart, AnalyticsRequest } from '../../data/analyticsRecords.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { dayAfter } from '../leads/leadsQuery.ts';
import { earlier } from '../reports/reader.ts';

const midnight = (day: string) => new Date(`${day}T00:00:00`).getTime();
/** The days as moments of this place, with as many days before to compare */
export function requestOf(days: { from: string; to: string }, parts: AnalyticsPart[], page?: string): AnalyticsRequest {
    return { from_ms: midnight(days.from), to_ms: midnight(dayAfter(midnight(days.to), 1)), before_ms: midnight(earlier({ ...days, filters: {} }).from), parts, limit: 100, ...(page !== undefined && { page }) };
}

export interface AnalyticsRead { data: Analytics | null; /** The page the numbers are about; undefined: the whole website */ page?: string; error?: Error; loading: boolean }
/** One question for the whole page. The numbers of the days before stay while the new ones are read. */
export function useAnalytics(source: WidgetSource, request: AnalyticsRequest, round: number): AnalyticsRead {
    const [state, setState] = useState<AnalyticsRead>({ data: null, loading: true }), key = JSON.stringify(request);
    useEffect(() => {
        const stop = new AbortController();
        setState(old => ({ ...old, loading: true }));
        const asked = JSON.parse(key) as AnalyticsRequest;
        source.analytics(asked, stop.signal).then(data => { if (!stop.signal.aborted) setState({ data, page: asked.page, loading: false }); }, error => { if (!stop.signal.aborted) setState({ data: null, error, loading: false }); });
        return () => stop.abort();
    }, [source, key, round]);
    return state;
}

/** Who is there now, every 10 seconds, and only while the page is looked at. After an error it waits longer each time. */
export function useLive(source: WidgetSource, on: boolean, everyMs = 10_000): AnalyticsLive | null {
    const [live, setLive] = useState<AnalyticsLive | null>(null);
    useEffect(() => {
        setLive(null);
        if (!on) return;
        const stop = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined, failed = 0;
        const ask = async () => {
            clearTimeout(timer);
            if (document.hidden) return;
            try { const now = await source.analyticsLive(stop.signal); if (!stop.signal.aborted) setLive(now); failed = 0; } catch (error) {
                if (stop.signal.aborted) return;
                setLive(null);
                if (error instanceof NotSupported) return;
                failed++;
            }
            if (!stop.signal.aborted) timer = setTimeout(() => void ask(), everyMs * 2 ** Math.min(failed, 5));
        };
        const seen = () => { if (!document.hidden) void ask(); };
        void ask();
        document.addEventListener('visibilitychange', seen);
        return () => { stop.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', seen); };
    }, [source, on, everyMs]);
    return live;
}
