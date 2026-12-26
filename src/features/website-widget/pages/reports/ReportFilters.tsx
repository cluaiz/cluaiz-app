import { useEffect, useState } from 'react';
import { FileText, Globe } from '@cluaiz/ui/icon/lucide';
import { Dropdown } from '@cluaiz/ui/select';
import type { LeadForm } from '../../data/leadRecords.ts';
import { pageName } from '../inbox/inboxText.ts';
import type { Reader } from './reader.ts';
import type { BlockFilters } from './reportShape.ts';

export interface FilterChoices { pages: string[]; forms: { id: string; name: string }[] }

/** Pages come from the website numbers, or from the leads on a server without them */
export function useFilterChoices(reader: Reader, days: { from: string; to: string }, forms: LeadForm[] | null): FilterChoices {
    const [pages, setPages] = useState<string[]>([]), key = `${days.from} ${days.to}`;
    useEffect(() => {
        let gone = false;
        const asked = { ...days, filters: {} };
        reader.analytics('pages', asked).then(found => (found.pages ?? []).map(one => one.page), () => reader.report(asked).then(found => [...new Set((found.pages ?? []).map(one => pageName(one.page_url)))]))
            .then(found => { if (!gone) setPages(found); }, () => undefined);
        return () => { gone = true; };
    }, [reader, key]); // eslint-disable-line react-hooks/exhaustive-deps
    return { pages, forms: (forms ?? []).filter(one => !one.removed).map(({ id, name }) => ({ id, name })) };
}

/** `usual`: what counts while nothing is chosen here (the filters of the report, for one block) */
export function ReportFilters({ value, usual = {}, choices, which = ['page', 'form'], onChange }: { value: BlockFilters; usual?: BlockFilters; choices: FilterChoices; which?: readonly ('page' | 'form')[]; onChange(filters: BlockFilters): void }) {
    const set = (field: 'page' | 'form', next: string) => { const { [field]: _old, ...others } = value; onChange(next ? { ...others, [field]: next } : others); };
    const formName = (id: string) => choices.forms.find(one => one.id === id)?.name ?? 'Another form', none = (field: 'page' | 'form', all: string) => (usual[field] ? `As the report: ${field === 'page' ? usual.page : formName(usual.form!)}` : all);
    const pages = [...new Set([...(value.page ? [value.page] : []), ...choices.pages])];
    return <>
        {which.includes('page') && <Dropdown trigger="chip" size="sm" select="single" icon={Globe} label={value.page ?? none('page', 'All pages')} badge={value.page ? 1 : 0} aria-label={`Page: ${value.page ?? 'all'}`} searchable={pages.length > 7} allowCustomInput customInputPlaceholder="/another-page"
            value={value.page ?? ''} options={[{ value: '', label: none('page', 'All pages') }, ...pages.map(page => ({ value: page, label: page }))]} onChange={page => set('page', page.trim())} panelClassName="max-w-80" />}
        {which.includes('form') && choices.forms.length > 0 && <Dropdown trigger="chip" size="sm" select="single" icon={FileText} label={value.form ? formName(value.form) : none('form', 'All forms')} badge={value.form ? 1 : 0} aria-label={`Form: ${value.form ? formName(value.form) : 'all'}`}
            value={value.form ?? ''} options={[{ value: '', label: none('form', 'All forms') }, ...choices.forms.map(({ id, name }) => ({ value: id, label: name }))]} onChange={form => set('form', form)} />}
    </>;
}
