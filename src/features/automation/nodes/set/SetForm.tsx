import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Plus, X } from '@cluaiz/ui/icon';
import { Dropdown } from '@cluaiz/ui/select';
import type { NodeContext } from '../types';
import { Section, TextField } from '../fields';
import { PathPicker } from '../pickers';

type Type = 'text' | 'number' | 'boolean' | 'json';
const TYPES = [{ value: 'text', label: 'Text' }, { value: 'number', label: 'Number' }, { value: 'boolean', label: 'Yes / no' }, { value: 'json', label: 'List or object (JSON)' }];
const typeOf = (value: unknown): Type => typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : typeof value === 'string' || value === undefined || value === null ? 'text' : 'json';
const shown = (value: unknown) => typeof value === 'string' ? value : value === undefined || value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
function convert(text: string, type: Type): unknown {
    if (type === 'number') return text.trim() === '' || Number.isNaN(Number(text)) ? text : Number(text);
    if (type === 'boolean') return text === 'true';
    if (type === 'json') { try { return JSON.parse(text); } catch { return text; } }
    return text;
}

/**
 * Set values, as n8n's Edit Fields (Set) in manual mode: a name, a type and a value per row. Later steps read them as
 * `${{ vars.<name> }}`. A text value may hold `${{ }}` references; a whole `${{ x }}` keeps x's type (a list stays a list).
 * The order of the rows is the file's order; renaming a row keeps its place.
 */
export function SetForm({ ctx }: { ctx: NodeContext }) {
    const values = ctx.value.set !== null && typeof ctx.value.set === 'object' && !Array.isArray(ctx.value.set) ? ctx.value.set as Record<string, unknown> : {};
    const rows = Object.entries(values);
    // The type picked for a row stays while its value is typed: "-" on the way to "-5" or "[1," on the way to "[1, 2]" is
    // kept as text for a moment, and the row is still a number or JSON row
    const [types, setTypes] = useState<Record<number, Type>>({});
    const [clash, setClash] = useState<number | null>(null);
    const put = (next: [string, unknown][]) => ctx.set(['set'], Object.fromEntries(next));
    const change = (index: number, name: string, value: unknown) => put(rows.map((row, at) => at === index ? [name, value] : row));
    const rename = (index: number, typed: string) => {
        const name = typed.replace(/[^\w]/g, '_');
        // Two rows with one name would become one in the file: the name is kept only when no other row has it
        if (!name || rows.some(([other], at) => at !== index && other === name)) { setClash(index); return; }
        setClash(null); change(index, name, rows[index][1]);
    };
    return <Section title="Values" hint="Each is kept for later steps as ${{ vars.<name> }}.">
        {rows.map(([name, value], index) => {
            const type = types[index] ?? typeOf(value);
            const pending = typeof value === 'string' && (type === 'number' || type === 'json') && value !== '' && !value.includes('${{');
            return <div key={index} className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                    <TextField sizeVariant="sm" wrapperClassName="w-40" aria-label="Name" placeholder="name" value={name} onText={typed => rename(index, typed)}
                        onBlur={() => setClash(null)} />
                    <Dropdown size="sm" aria-label="Type" value={type} options={TYPES} onChange={next => { setTypes(now => ({ ...now, [index]: next as Type })); change(index, name, convert(shown(value), next as Type)); }} />
                    {type === 'boolean'
                        ? <Dropdown size="sm" aria-label="Value" value={String(value === true)} options={[{ value: 'true', label: 'Yes (true)' }, { value: 'false', label: 'No (false)' }]} onChange={next => change(index, name, next === 'true')} />
                        : <TextField sizeVariant="sm" wrapperClassName="min-w-[180px] flex-1" aria-label="Value" placeholder={type === 'json' ? '[1, 2] or {"a": 1}' : 'value or ${{ steps.x.output }}'}
                            value={shown(value)} onText={text => { setTypes(now => ({ ...now, [index]: type })); change(index, name, convert(text, type)); }} />}
                    <IconButton size="xs" aria-label={`Remove ${name || 'this value'}`} onClick={() => { setTypes({}); put(rows.filter((_, at) => at !== index)); }}><X /></IconButton>
                </div>
                {clash === index && <p className="text-2xs text-[var(--status-error)]">Another value has this name, or it is empty: the name is not changed.</p>}
                {pending && <p className="text-2xs text-[var(--status-warning)]">{type === 'number' ? 'Not a number yet' : 'Not valid JSON yet'}: it is kept as text.</p>}
                {name === 'folder' && type === 'text' && <PathPicker value={value} mode="folder" onChange={(next, folder) => ctx.setPaths([['set', 'folder']], next, folder)} />}
            </div>;
        })}
        <Button size="sm" variant="outline" onClick={() => { let name = 'value', n = 1; while (name in values) name = `value_${++n}`; put([...rows, [name, '']]); }}>
            <Plus className="h-3.5 w-3.5" />Add value</Button>
    </Section>;
}
