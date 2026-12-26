import { IconButton } from '@cluaiz/ui/button';
import { Columns3, Download, LayoutGrid, Search, SlidersHorizontal, Table } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { PeriodFilter } from '@cluaiz/ui/table';
import type { LeadForm } from '../../data/leadRecords.ts';
import { FIELD_ICON, FORM_ICON } from './leadIcons.ts';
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
    now: number;
    /** `phone`: the filters open as a sheet. `tight`: the words of some buttons are left out, so that all stay in one line. */
    room: 'phone' | 'tight' | 'wide';
    onSheet: () => void;
    onExport: () => void;
}

const chosenIn = (choice: LeadsChoice) => Object.values(choice.filters).reduce((sum, ids) => sum + ids.length, 0);

/** Form, search, time, filter, columns, table or board, export: one line at every width */
export function LeadsTools({ choice, onChoice, forms, counts, fields, columns, hidden, onHidden, showAs, onShowAs, board, now, room, onSheet, onExport }: LeadsToolsProps) {
    const unfinished = choice.view === 'unfinished', chosen = chosenIn(choice), wide = room === 'wide', phone = room === 'phone';
    const present = forms.filter(form => !form.removed), removed = forms.filter(form => form.removed);
    const entry = (form: LeadForm) => ({ value: form.id, label: form.name, icon: FORM_ICON, hint: counts[form.id]?.toLocaleString() });
    const rowOf = (field: FilterField) => ({ value: field.field, label: field.label, icon: FIELD_ICON[field.about], hint: choice.filters[field.field]?.length, items: field.choices.map(one => ({
        value: one.id, label: one.label, selected: Boolean(choice.filters[field.field]?.includes(one.id)), keepOpen: true, onSelect: () => onChoice({ ...choice, filters: toggleFilter(choice.filters, field, one.id) }) })) });
    const every = fields.filter(field => !field.asked), asked = fields.filter(field => field.asked);
    return <div className="flex min-h-12 items-center gap-sm px-md py-sm">
        {forms.length > 0 && <Dropdown aria-label="Form" select="single" size="sm" className="min-w-0 max-w-44 shrink-0 max-sm:max-w-32" value={choice.form} onChange={form => onChoice({ ...choice, form, filters: {}, sort: null })}
            options={[{ value: ALL_FORMS, label: 'All leads' }, { type: 'separator' }, ...present.map(entry), ...(removed.length ? [{ type: 'section' as const, label: 'Removed forms' }, ...removed.map(entry)] : [])]} />}
        {!unfinished && <Input sizeVariant="sm" wrapperClassName="min-w-0 max-w-sm flex-1" aria-label="Search leads" placeholder={wide ? 'Search name or number' : 'Search'} value={choice.search}
            onChange={event => onChoice({ ...choice, search: event.target.value })} leftIcon={<Search size={14} aria-hidden="true" />} clearable onClear={() => onChoice({ ...choice, search: '' })} clearLabel="Clear the search" />}
        <div className="ml-auto flex shrink-0 items-center gap-sm">
            <PeriodFilter label={unfinished ? 'Opened' : 'Came in'} value={choice.period} now={now} onChange={period => onChoice({ ...choice, period })} trigger={wide ? 'chip' : 'icon'} align="end" />
            {!unfinished && (phone ? <span className="relative inline-flex"><IconButton size="sm" active={chosen > 0} aria-label={chosen ? `Filter, ${chosen} chosen` : 'Filter'} title="Filter" onClick={onSheet}><SlidersHorizontal size={16} /></IconButton></span>
                : <Dropdown trigger="chip" size="sm" label="Filter" aria-label="Filter" icon={SlidersHorizontal} badge={chosen} align="end"
                    options={asked.length ? [{ type: 'section', label: 'Lead' }, ...every.map(rowOf), { type: 'section', label: 'Answers' }, ...asked.map(rowOf)] : every.map(rowOf)} searchable={false} />)}
            {!phone && showAs === 'table' && <Dropdown trigger="icon" size="sm" label="Columns" aria-label="Columns" title="Columns" icon={Columns3} align="end" select="multiple" values={columns.filter(column => !hidden.includes(column.id)).map(column => column.id)}
                onValuesChange={shown => onHidden(columns.slice(1).filter(column => !shown.includes(column.id)).map(column => column.id))}
                options={columns.map((column, at) => ({ value: column.id, label: column.label, disabled: at === 0 }))} />}
            {!phone && board && <Tabs variant="segment" size="sm" overflow={false} aria-label="Show as" value={showAs} onChange={next => onShowAs(next as ShowAs)}
                items={[{ id: 'table', icon: <Table size={14} />, label: wide ? 'Table' : <span className="sr-only">Table</span>, title: 'Table' }, { id: 'board', icon: <LayoutGrid size={14} />, label: wide ? 'Board' : <span className="sr-only">Board</span>, disabled: choice.form === ALL_FORMS || unfinished,
                    title: unfinished ? 'A form that was not sent has no stage' : choice.form === ALL_FORMS ? 'Choose one form first: each form has its own stages' : 'Board' }]} />}
            {!unfinished && <IconButton size="sm" aria-label="Export leads" title="Export leads" onClick={onExport}><Download size={16} /></IconButton>}
        </div>
    </div>;
}
