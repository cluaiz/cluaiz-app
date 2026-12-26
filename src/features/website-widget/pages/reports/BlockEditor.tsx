import { useState } from 'react';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Field } from '@cluaiz/ui/form';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown, type DropdownEntry } from '@cluaiz/ui/select';
import { BlockCard } from './BlockCard';
import { ReportFilters, type FilterChoices } from './ReportFilters';
import { AREAS, MEASURES, measureOf, type MeasureId, type SplitId } from './measures.ts';
import type { Reader } from './reader.ts';
import { AREA_ICONS, FORMS } from './reportIcons.ts';
import { blockTitle, formsFor, splitTitle, usualSize, type Block, type BlockFilters, type FormId } from './reportShape.ts';

const CHOICES: DropdownEntry[] = AREAS.flatMap(area => [{ type: 'section' as const, label: area }, ...MEASURES.filter(one => one.area === area).map(({ id, label, says }) => ({ value: id, label, description: says, icon: AREA_ICONS[area] }))]);
const nothing = () => undefined;

/** Another measure or split keeps what still fits and takes the usual value for the rest */
export function refit(block: Block, measure: MeasureId, split: SplitId): Block {
    const { splits, now } = measureOf(measure), fits = splits.includes(split) ? split : splits[0], forms = formsFor(fits);
    return { ...block, measure, split: fits, form: forms.includes(block.form) ? block.form : forms[0], compare: !now && (block.compare === (block.split === 'none') ? fits === 'none' : block.compare), size: block.size === usualSize(block.split) ? usualSize(fits) : block.size };
}

/** What one block shows. The block itself is seen below while it is changed. */
export function BlockEditor({ block, isNew = false, reader, days, filters, choices, onSave, onClose }: { block: Block; isNew?: boolean; reader: Reader; days: { from: string; to: string }; filters: BlockFilters; choices: FilterChoices; onSave(block: Block): void; onClose(): void }) {
    const [draft, setDraft] = useState(block), measure = measureOf(draft.measure), forms = formsFor(draft.split), follows = measure.follows(draft.split);
    const save = () => {
        const { title, filters: own, ...rest } = draft, kept = Object.fromEntries(Object.entries(own ?? {}).filter(([, value]) => value));
        onSave({ ...rest, ...(title?.trim() && { title: title.trim() }), ...(Object.keys(kept).length > 0 && { filters: kept }) });
    };
    return <Dialog open size="lg" onClose={onClose} title={isNew ? 'Add a block' : 'Change the block'} actions={[{ label: 'Cancel', onClick: onClose }, { label: isNew ? 'Add' : 'Done', onClick: save }]}>
        <div className="grid gap-lg sm:grid-cols-2">
            <Field label="What to show" description={measure.says}><Dropdown select="single" size="sm" searchable value={draft.measure} options={CHOICES} onChange={id => setDraft(refit(draft, id as MeasureId, draft.split))} /></Field>
            <Field label="Split by" description={measure.splits.length === 1 ? 'This one has a single way.' : 'One total, or a row for each.'}><Dropdown select="single" size="sm" disabled={measure.splits.length === 1} value={draft.split} options={measure.splits.map(id => ({ value: id, label: splitTitle[id] }))} onChange={id => setDraft(refit(draft, draft.measure, id as SplitId))} /></Field>
            {forms.length > 1 && <div className="flex flex-col gap-sm"><span className="text-sm font-medium text-[var(--text-primary)]">Show as</span>
                <Tabs<FormId> variant="segment" size="sm" fullWidth overflow={false} aria-label="Show as" value={draft.form} onChange={form => setDraft({ ...draft, form })} items={forms.map(id => ({ id, label: FORMS[id].label, icon: FORMS[id].icon }))} /></div>}
            <Field label="Title"><Input sizeVariant="sm" value={draft.title ?? ''} maxLength={80} placeholder={blockTitle({ ...draft, title: undefined })} onChange={event => setDraft({ ...draft, title: event.target.value })} /></Field>
            {!measure.now && <label className="flex min-h-[var(--control-h-sm)] items-center justify-between gap-md text-sm text-[var(--text-primary)]">Compare with as many days before<ToggleSwitch size="sm" active={draft.compare} aria-label="Compare with as many days before" onToggle={() => setDraft({ ...draft, compare: !draft.compare })} /></label>}
            {follows.length > 0 && <div className="flex flex-wrap items-center gap-sm"><span className="text-sm text-[var(--text-secondary)]">Only here:</span><ReportFilters value={draft.filters ?? {}} usual={filters} choices={choices} which={follows} onChange={own => setDraft({ ...draft, filters: own })} /></div>}
        </div>
        <div className={`mt-lg ${draft.split === 'none' ? 'max-w-52' : ''}`} inert><BlockCard block={draft} reader={reader} days={days} filters={filters} onOpen={nothing} onOpenLevel={nothing} onAgain={nothing} /></div>
    </Dialog>;
}
