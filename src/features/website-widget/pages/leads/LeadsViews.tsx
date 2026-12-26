import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Tag } from '@cluaiz/ui/display';
import { Bookmark, CalendarDays, Plus, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Drawer } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { ANY_TIME, periodText } from '@cluaiz/ui/table';
import { FIELD_ICON, VIEW_ICON } from './leadIcons.ts';
import { toggleFilter, viewsFor, type FilterField, type LeadsChoice, type PageView } from './leadsQuery.ts';
import type { useSavedViews } from './useLeads.ts';

interface FilterProps { choice: LeadsChoice; onChoice: (next: LeadsChoice) => void; fields: readonly FilterField[] }

/** The ready views and the user's own, one click each */
export function LeadsViews({ choice, onChoice, formsKnown, own }: Omit<FilterProps, 'fields'> & { formsKnown: boolean; own: ReturnType<typeof useSavedViews> }) {
    const same = JSON.stringify(choice), mine = own.views.find(one => JSON.stringify(one.choice) === same);
    return <Tabs<string> variant="pill" size="sm" className="min-w-0 max-w-full flex-1" aria-label="View" value={mine?.id ?? choice.view}
        onChange={id => { const saved = own.views.find(one => one.id === id); onChoice(saved ? saved.choice : { ...choice, view: id as PageView }); }}
        items={[...viewsFor(formsKnown).map(({ id, label }) => { const Icon = VIEW_ICON[id]; return { id: id as string, label, icon: <Icon size={14} /> }; }), ...own.views.map(one => ({ id: one.id, label: one.name, icon: <Bookmark size={14} /> }))]} />;
}

function SaveView({ onSave }: { onSave: (name: string) => void }) {
    const [name, setName] = useState('');
    return <Dropdown trigger={<Button size="sm" variant="ghost" title="Kept on this computer"><Plus size={14} aria-hidden="true" />Save as view</Button>} popupRole="dialog" align="end" aria-label="Save as view">
        {({ close }) => <form className="flex w-64 items-center gap-sm p-sm" onSubmit={event => { event.preventDefault(); if (!name.trim()) return; onSave(name.trim()); setName(''); close(); }}>
            <Input autoFocus sizeVariant="sm" wrapperClassName="min-w-0 flex-1" aria-label="Name of the view" placeholder="Name of the view" maxLength={40} value={name} onChange={event => setName(event.target.value)} />
            <Button type="submit" size="sm" disabled={!name.trim()}>Save</Button></form>}
    </Dropdown>;
}

/** What is filtered now, each with its own way out. Nothing is drawn without a filter. */
export function LeadsFilters({ choice, onChoice, fields, own }: FilterProps & { own: ReturnType<typeof useSavedViews> }) {
    const unfinished = choice.view === 'unfinished', timed = choice.period.kind !== 'any';
    const chosen = unfinished ? [] : fields.flatMap(field => field.choices.filter(one => choice.filters[field.field]?.includes(one.id)).map(one => ({ field, one })));
    if (!timed && !chosen.length) return null;
    const same = JSON.stringify(choice), mine = own.views.find(one => JSON.stringify(one.choice) === same);
    return <div role="group" aria-label="Filters in use" className="flex shrink-0 flex-wrap items-center gap-xs border-b border-[var(--border-color)] px-md py-xs">
        {timed && <Tag size="md" icon={<CalendarDays size={14} />} removeLabel="Remove the time" onRemove={() => onChoice({ ...choice, period: ANY_TIME })}>{periodText(choice.period)}</Tag>}
        {chosen.map(({ field, one }) => { const Icon = FIELD_ICON[field.about]; return <Tag key={`${field.field}:${one.id}`} size="md" icon={<Icon size={14} />} removeLabel={`Remove the filter ${field.label}: ${one.label}`}
            onRemove={() => onChoice({ ...choice, filters: toggleFilter(choice.filters, field, one.id) })}>{field.label}: {one.label}</Tag>; })}
        <div className="ml-auto flex items-center gap-xs">
            <Button size="sm" variant="ghost" onClick={() => onChoice({ ...choice, filters: {}, period: ANY_TIME })}>Clear</Button>
            {mine ? <Button size="sm" variant="ghost" title="Kept on this computer" onClick={() => own.remove(mine.id)}><Trash2 size={14} aria-hidden="true" />Delete view</Button> : <SaveView onSave={name => own.save(name, choice)} />}
        </div>
    </div>;
}

/** All filters on one sheet, for a narrow screen: a menu that opens beside a menu has no room there */
export function FilterSheet({ choice, onChoice, fields, open, onClose, total }: FilterProps & { open: boolean; onClose: () => void; total: number | null }) {
    const any = Object.keys(choice.filters).length > 0;
    return <Drawer open={open} onClose={onClose} title="Filter" size="full">
        <div className="flex min-h-full flex-col gap-lg">
            {fields.map(field => { const Icon = FIELD_ICON[field.about]; return <section key={field.field}>
                <h3 className="m-0 mb-sm flex items-center gap-sm text-sm font-semibold text-[var(--text-primary)]"><Icon size={14} />{field.label}</h3>
                <div className="flex flex-wrap gap-sm">{field.choices.map(one => <Tag key={one.id} selected={Boolean(choice.filters[field.field]?.includes(one.id))} onClick={() => onChoice({ ...choice, filters: toggleFilter(choice.filters, field, one.id) })}>{one.label}</Tag>)}</div>
            </section>; })}
            <div className="sticky bottom-0 -mx-lg -mb-lg mt-auto flex gap-sm border-t border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                <Button variant="secondary" disabled={!any} onClick={() => onChoice({ ...choice, filters: {} })}>Clear</Button>
                <Button className="flex-1" onClick={onClose}>{total === null ? 'Show' : `Show ${total.toLocaleString()} ${total === 1 ? 'lead' : 'leads'}`}</Button>
            </div>
        </div>
    </Drawer>;
}
