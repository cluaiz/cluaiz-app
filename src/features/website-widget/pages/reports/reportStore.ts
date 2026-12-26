import { newId, readReport, startingReports, type ReportDoc } from './reportShape.ts';

/** Where reports are kept. Today: this computer. When the server keeps them, only this file changes. */
export interface ReportKeep { read(): string | null; write(text: string): boolean }
export const onThisComputer = (key: string): ReportKeep => ({
    read: () => { try { return localStorage.getItem(key); } catch { return null; } },
    write: text => { try { localStorage.setItem(key, text); return true; } catch { return false; } },
});

export interface ReportBook {
    reports: ReportDoc[];
    /** Reports of a newer App that this one cannot read. They are written back as they came. */
    others: unknown[];
}

export function readBook(text: string | null): ReportBook {
    if (text === null) return { reports: startingReports(), others: [] };
    let kept: unknown;
    try { kept = (JSON.parse(text) as { reports?: unknown } | null)?.reports; } catch { kept = null; }
    if (!Array.isArray(kept)) return { reports: startingReports(), others: [] };
    const reports: ReportDoc[] = [], others: unknown[] = [];
    for (const one of kept) {
        const { report, problems } = readReport(one);
        if (report && !problems.length) reports.push(report); else others.push(one);
    }
    return { reports, others };
}
export const writeBook = ({ reports, others }: ReportBook): string => JSON.stringify({ version: 1, reports: [...reports, ...others] });

/** "Sales", "Sales 2", "Sales 3" */
export function freeName(name: string, reports: readonly Pick<ReportDoc, 'name'>[]): string {
    const wanted = name.trim() || 'New report', taken = new Set(reports.map(one => one.name)), plain = wanted.replace(/ \d+$/, '');
    if (!taken.has(wanted)) return wanted;
    for (let at = 2; ; at++) if (!taken.has(`${plain} ${at}`)) return `${plain} ${at}`;
}
export const copyReport = (report: ReportDoc, reports: readonly ReportDoc[], name = report.name): ReportDoc =>
    ({ ...structuredClone(report), id: newId(), name: freeName(name, reports), blocks: report.blocks.map(block => ({ ...block, id: newId() })) });
