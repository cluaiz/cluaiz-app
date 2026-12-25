import { useEffect, useState } from 'react';
import type { Report, ReportRequest } from '../../data/leadRecords.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';

export interface ReportState { report: Report | null; phase: 'loading' | 'ready' | 'unsupported' | 'error'; error?: Error }

/** The numbers of some days. The old ones stay on the screen while new ones are read. `round` goes up when they have to be read again. */
export function useReport(source: WidgetSource, request: ReportRequest, round = 0): ReportState {
    const [state, setState] = useState<ReportState>({ report: null, phase: 'loading' }), key = JSON.stringify(request);
    useEffect(() => {
        const stop = new AbortController();
        setState(old => ({ ...old, phase: 'loading' }));
        source.report(JSON.parse(key), stop.signal).then(
            report => { if (!stop.signal.aborted) setState({ report, phase: 'ready' }); },
            error => { if (!stop.signal.aborted) setState({ report: null, phase: error instanceof NotSupported ? 'unsupported' : 'error', error }); },
        );
        return () => stop.abort();
    }, [source, key, round]);
    return state;
}
