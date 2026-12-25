import type { RefObject } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { Columns3, Download, Search, SlidersHorizontal } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { LeadForm } from '../../data/leadRecords.ts';
import { ALL_FORMS, toggleFilter, type FilterField, type LeadsChoice } from './leadsQuery.ts';

export type ShowAs = 'table' | 'board';
interface LeadsToolsProps {
    choice: LeadsChoice;
    onChoice: (next: LeadsChoice) => void;
    forms: readonly LeadForm[];
    counts: Record<string, number>;
    fields: readonly FilterField[];
    columns: readonly { id: string; label: string }[];
    hidden: readonly string[];
    onHidden: (hidden: string[]) => void;
    showAs: ShowAs;
    onShowAs: (next: ShowAs) => void;
    /** Without the forms there are no stages of a form, so no board */
    board: boolean;
    narrow: boolean;
    onExport?: () => void;
    exporting: boolean;
    searchBox?: RefObject<HTMLInputElement | null>;
}

/** Form, search, filter, columns, table or board, export */
export function LeadsTools({ choice, onChoice, forms, counts, fields, columns, hidden, onHidden, showAs, onShowAs, board, narrow, onExport, exporting }: LeadsToolsProps) {
    const unfinished = choice.view === 'unfinished', chosen = Object.values(choice.filters).reduce((sum, ids) => sum + ids.length, 0);
    const present = forms.filter(form => !form.removed), removed = forms.filter(form => form.removed);
    const entry = (form: LeadForm) => ({ value: form.id, label: form.name, hint: counts[form.id]?.toLocaleString() });
    return <div className="flex min-h-12 flex-wrap items-center gap-sm px-md py-sm">
        {forms.length > 0 && <Dropdown aria-label="Form" select="single" size="sm" value={choice.form} onChange={form => onChoice({ ...choice, form, filters: {}, sort: null })}
            options={[{ value: ALL_FORMS, label: 'All leads' }, { type: 'separator' }, ...present.map(entry), ...(removed.length ? [{ type: 'section' as const, label: 'Removed forms' }, ...removed.map(entry)] : [])]} />}
        {!unfinished && <Input sizeVariant="sm" wrapperClassName="min-w-[140px] flex-1 max-w-sm" aria-label="Search leads" placeholder="Search name or number" value={choice.search}
            onChange={event => onChoice({ ...choice, search: event.target.value })} leftIcon={<Search size={14} aria-hidden="true" />} clearable onClear={() => onChoice({ ...choice, search: '' })} clearLabel="Clear the search" />}
        <div className="ml-auto flex items-center gap-sm">
            {!unfinished && <Dropdown trigger={narrow ? 'icon' : 'chip'} size="sm" label="Filter" aria-label="Filter" icon={SlidersHorizontal} badge={chosen} align="end"
                options={fields.map(field => ({ value: field.field, label: field.label, items: field.choices.map(one => ({
                    value: one.id, label: one.label, selected: Boolean(choice.filters[field.field]?.includes(one.id)), keepOpen: true, onSelect: () => onChoice({ ...choice, filters: toggleFilter(choice.filters, field, one.id) }) })) }))} />}
            {!narrow && showAs === 'table' && <Dropdown trigger="chip" size="sm" label="Columns" icon={Columns3} align="end" select="multiple" values={columns.filter(column => !hidden.includes(column.id)).map(column => column.id)}
                onValuesChange={shown => onHidden(columns.slice(1).filter(column => !shown.includes(column.id)).map(column => column.id))}
                options={columns.map((column, at) => ({ value: column.id, label: column.label, disabled: at === 0 }))} />}
            {!narrow && board && <Tabs variant="segment" size="sm" overflow={false} aria-label="Show as" value={showAs} onChange={next => onShowAs(next as ShowAs)}
                items={[{ id: 'table', label: 'Table' }, { id: 'board', label: 'Board', disabled: choice.form === ALL_FORMS || unfinished,
                    title: unfinished ? 'A form that was not sent has no stage' : choice.form === ALL_FORMS ? 'Choose one form first: each form has its own stages' : undefined }]} />}
            {onExport && !unfinished && <IconButton size="sm" aria-label="Export these leads" title="Export these leads as a CSV file" disabled={exporting} onClick={onExport}><Download /></IconButton>}
        </div>
    </div>;
}
