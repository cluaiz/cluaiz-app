import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
import { TableSelectionBar, type TableSelection } from '@cluaiz/ui/table';
import type { LeadChange, LeadForm } from '../../data/leadRecords.ts';
import { stagesOf } from '../../data/leadStages.ts';

/** What can be done with several leads at once. It stands in place of the tools, so no row moves. */
export function LeadsSelection({ selection, onSelection, total, loaded, form, me, knownTags, readOnly, onChange, onExport }: {
    selection: TableSelection; onSelection: (next: TableSelection) => void; total: number | null; loaded: number; form: LeadForm | null; me: string | null; knownTags: readonly string[];
    readOnly: boolean; onChange: (change: LeadChange) => void; onExport: () => void;
}) {
    const [tag, setTag] = useState('');
    const addTag = (name: string) => { setTag(''); if (name.trim()) onChange({ add_tags: [name.trim()] }); };
    return <TableSelectionBar className="absolute inset-0 z-10 overflow-x-auto" selection={selection} onSelectionChange={onSelection} total={total} loaded={loaded}>
        {!readOnly && <>
            <Dropdown trigger="chip" size="sm" label="Stage" disabled={!form} title={form ? undefined : 'Choose one form first: each form has its own stages'}
                options={form ? stagesOf(form).map(stage => ({ value: stage.id, label: stage.label, onSelect: () => onChange({ stage: stage.id }) })) : []} />
            <Dropdown trigger="chip" size="sm" label="Owner" options={[...(me ? [{ value: 'me', label: 'Me', onSelect: () => onChange({ owner_user_id: me }) }] : []), { value: 'nobody', label: 'Nobody', onSelect: () => onChange({ owner_user_id: null }) }]} />
            <Dropdown trigger="chip" size="sm" label="Add tag" value={tag} onChange={addTag} options={knownTags.map(name => ({ value: name, label: name }))} allowCustomInput customInputPlaceholder="New tag" />
        </>}
        <Button size="sm" variant="secondary" onClick={onExport}>Export</Button>
    </TableSelectionBar>;
}
