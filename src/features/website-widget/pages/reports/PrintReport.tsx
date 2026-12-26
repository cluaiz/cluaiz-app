import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { deriveThemeVars, THEMES } from '@cluaiz/ui/theme';
import { readBlock, type Reader } from './reader.ts';
import { BlockCard } from './BlockCard';
import type { ReportDoc } from './reportShape.ts';

const nothing = () => undefined;
/** The light theme of the App without the settings of this user; the font stays */
const { '--font-family': _font, ...LIGHT } = deriveThemeVars(THEMES.light, { dark: false, accent: THEMES.light.properties['--accent-color'], bgGlowOpacity: 0, borderStrength: 50, fontSize: 14, textScale: 1, fontFamily: '', compactMode: false }).vars;
/** Everything else goes away on paper; the page of the App scrolls inside, so it would be cut after one sheet */
const PAPER = `@media print { @page { margin: 14mm; } html, body { height: auto !important; overflow: visible !important; background: #fff !important; } body > *:not([data-paper]) { display: none !important; } [data-paper] { position: static !important; visibility: visible !important; } [data-paper] > div > div { break-inside: avoid; } }`;

/** A report for the print window of the system, which also writes a PDF. White, all rows open, nothing to press. */
export function PrintReport({ report, reader, days, period, sample, onDone }: { report: ReportDoc; reader: Reader; days: { from: string; to: string }; period: string; sample: boolean; onDone(): void }) {
    const [ready, setReady] = useState(false), done = useRef(onDone);
    done.current = onDone;
    useEffect(() => {
        let gone = false;
        void Promise.allSettled(report.blocks.map(block => readBlock(reader, block, days, report.filters))).then(() => { if (!gone) setReady(true); });
        return () => { gone = true; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!ready) return;
        const end = () => done.current(), title = document.title;
        // The name of the PDF
        document.title = report.name;
        window.addEventListener('afterprint', end);
        // The blocks draw themselves once more with the numbers that were read
        const timer = setTimeout(() => { window.print(); }, 200);
        return () => { clearTimeout(timer); window.removeEventListener('afterprint', end); document.title = title; };
    }, [ready, report.name]);
    return createPortal(<div data-paper="" aria-hidden="true" className="pointer-events-none invisible fixed left-0 top-0 w-[720px] bg-white text-[var(--text-primary)]" style={{ ...LIGHT, printColorAdjust: 'exact' } as React.CSSProperties}>
        <style>{PAPER}</style>
        <h1 className="m-0 text-2xl font-semibold">{report.name}</h1>
        <p className="m-0 mb-lg text-sm text-[var(--text-secondary)]">{period}{report.filters.page && `, page ${report.filters.page}`}{sample && '. Sample data, not real numbers'}</p>
        <div className="grid grid-cols-4 gap-md">{report.blocks.map(block => <div key={block.id} className={block.size === 'small' ? 'col-span-1' : block.size === 'half' ? 'col-span-2' : 'col-span-4'}>
            <BlockCard paper block={block} reader={reader} days={days} filters={report.filters} onOpen={nothing} onOpenLevel={nothing} onAgain={nothing} /></div>)}</div>
    </div>, document.body);
}
