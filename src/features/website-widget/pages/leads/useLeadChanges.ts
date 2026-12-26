import { useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { tagsAfter } from '../../data/chatChanges.ts';
import type { Lead, LeadChange } from '../../data/leadRecords.ts';
import type { Target } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';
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
