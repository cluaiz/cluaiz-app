import { useMemo, useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { onThisComputer, readBook, writeBook, type ReportBook } from './reportStore.ts';
import type { ReportDoc } from './reportShape.ts';

/** The reports of this computer. Every change is written at once, so nothing is lost when the page is left. */
export function useBook(key: string): { reports: ReportDoc[]; change(reports: ReportDoc[]): void } {
    const keep = useMemo(() => onThisComputer(key), [key]);
    const [book, setBook] = useState<ReportBook>(() => readBook(keep.read())), told = useRef(false);
    return {
        reports: book.reports,
        change: reports => {
            const next = { ...book, reports };
            setBook(next);
            if (keep.write(writeBook(next)) || told.current) return;
            told.current = true;
            toast.error('This computer could not keep the change. It is there until the App is closed.');
        },
    };
}
