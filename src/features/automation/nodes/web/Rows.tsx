import { useEffect, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Plus, X } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';

/** Rows of two or three text fields with a remove button each, and an Add button (query pairs, form pairs, page fields).
 * The file keeps only filled rows, so the rows being typed are kept here; a change from outside (YAML, undo) replaces them */
export function Rows<T extends Record<string, string>>({ rows, columns, empty, max, keep, onChange }: { rows: T[]; columns: { key: keyof T & string; label: string; maxLength?: number }[]; empty: T; max?: number;
    /** Which rows the file keeps (default: any field filled) */
    keep?: (row: T) => boolean; onChange: (rows: T[]) => void }) {
    const [draft, setDraft] = useState(rows);
    const filled = keep ?? ((row: T) => columns.some(column => row[column.key]));
    useEffect(() => { if (JSON.stringify(rows) !== JSON.stringify(draft.filter(filled))) setDraft(rows); }, [JSON.stringify(rows)]); // eslint-disable-line react-hooks/exhaustive-deps
    const change = (next: T[]) => { setDraft(next); onChange(next); };
    return <div className="space-y-xs">
        {draft.map((row, index) => <div key={index} className="flex items-center gap-xs">
            {columns.map(column => <Input key={column.key} sizeVariant="sm" wrapperClassName="min-w-0 flex-1" aria-label={column.label} placeholder={column.label} maxLength={column.maxLength} value={row[column.key]}
                onChange={event => change(draft.map((item, at) => at === index ? { ...item, [column.key]: event.target.value } : item))} />)}
            <IconButton size="sm" aria-label="Remove row" onClick={() => change(draft.filter((_, at) => at !== index))}><X /></IconButton>
        </div>)}
        {(max === undefined || draft.length < max) && <Button size="sm" variant="ghost" className="-ml-3" onClick={() => setDraft([...draft, empty])}><Plus className="h-3.5 w-3.5" />Add</Button>}
    </div>;
}
