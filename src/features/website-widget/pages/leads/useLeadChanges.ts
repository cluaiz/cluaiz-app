import { useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { saveFile } from '@cluaiz/ui/chat';
import { tagsAfter } from '../../data/chatChanges.ts';
import type { Lead, LeadChange, LeadForm, LeadView } from '../../data/leadRecords.ts';
import type { ListQuery, Target } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';
import { csvName, readCsv, type Wanted } from './exportLeads.ts';
import { dayAfter } from './leadsQuery.ts';
import type { LeadList } from './useLeads.ts';

const said = (error: unknown) => (error instanceof Error ? error.message : String(error));
/** What a change makes of a lead before the server has answered */
export const changedLead = (lead: Lead, { add_tags, remove_tags, ...plain }: LeadChange): Lead => ({ ...lead, ...plain, tags: tagsAfter(lead.tags, { add_tags, remove_tags }) });

/** Changes of one lead or of many. The lists show a change at once and take it back when the server refuses. */
export function useLeadChanges(source: WidgetSource, onDone: () => void) {
    const [busy, setBusy] = useState(false);
    /** Gives the newest copy of the lead, or null when nothing was changed */
    const changeOne = async (lead: Lead, wanted: LeadChange, list: LeadList | null): Promise<Lead | null> => {
        setBusy(true);
        const send = () => source.updateLeads({ ids: [lead.id] }, wanted, lead.version);
        try {
            const { failed } = await (list ? list.change(id => id === lead.id, row => changedLead(row, wanted), send) : send());
            if (failed.length) toast.error(failed[0].reason);
            const newest = await source.lead(lead.id).then(found => found.lead, () => null);
            if (newest) list?.put(newest);
            onDone();
            return newest ?? (failed.length ? null : changedLead(lead, wanted));
        } catch (error) { toast.error(said(error)); return null; }
        finally { setBusy(false); }
    };
    const changeMany = async (target: Target, covers: (id: string) => boolean, wanted: LeadChange, list: LeadList) => {
        setBusy(true);
        try {
            const { updated, failed } = await list.change(covers, row => changedLead(row, wanted), () => source.updateLeads(target, wanted));
            if (failed.length) toast.error(`${failed.length.toLocaleString()} ${failed.length === 1 ? 'lead was' : 'leads were'} not changed. ${failed[0].reason}`);
            else toast.success(`${updated.toLocaleString()} ${updated === 1 ? 'lead' : 'leads'} changed.`);
            onDone();
        } catch (error) { toast.error(said(error)); }
        finally { setBusy(false); }
    };
    return { busy, changeOne, changeMany };
}

/** Writes leads to a CSV file. The message shows how far it is and can stop it. */
export function useExport(source: WidgetSource): { exporting: boolean; run: (query: ListQuery<LeadView>, form: LeadForm | null, wanted: Wanted, now: number) => Promise<void> } {
    const [exporting, setExporting] = useState(false), on = useRef(false);
    const run = async (query: ListQuery<LeadView>, form: LeadForm | null, wanted: Wanted, now: number) => {
        if (on.current) return;
        on.current = true;
        setExporting(true);
        const stop = new AbortController(), of = wanted.count === null ? '' : ` of ${wanted.count.toLocaleString()}`;
        const id = toast.loading('Reading the leads', { cancel: { label: 'Stop', onClick: () => stop.abort() } });
        try {
            const { text, count } = await readCsv(source, query, form, wanted, rows => toast.update(id, { message: `Reading the leads: ${rows.toLocaleString()}${of}` }), stop.signal);
            saveFile(csvName(form, dayAfter(now, 0)), text, 'text/csv');
            toast.update(id, { type: 'success', message: `${count.toLocaleString()} ${count === 1 ? 'lead' : 'leads'} exported.`, cancel: undefined, duration: 4000 });
        } catch (error) {
            toast.update(id, stop.signal.aborted ? { type: 'info', message: 'The export was stopped. No file was written.', cancel: undefined, duration: 4000 } : { type: 'error', message: `The leads were not exported. ${said(error)}`, cancel: undefined, duration: 8000 });
        } finally { on.current = false; setExporting(false); }
    };
    return { exporting, run };
}
