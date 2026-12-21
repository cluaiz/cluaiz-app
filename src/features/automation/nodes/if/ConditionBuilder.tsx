import { Button, IconButton } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Plus, X } from '@cluaiz/ui/icon';

import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { TextField, YamlPart } from '../fields';
import { conditionsOf, OPERATORS, toExpression, type ConditionRow, type Conditions } from './conditions';

const JOINS = [{ id: 'all' as const, label: 'All must hold (AND)' }, { id: 'any' as const, label: 'Any one holds (OR)' }];
const NEW_ROW: ConditionRow = { left: '', op: 'eq', right: '' };

/**
 * Conditions as rows, as n8n's If node: a value (type `${{` for the names this step can read, or drag a field from the
 * Input pane), an operator, a value; all or any of the rows. It writes the Engine's expression (`./conditions.ts`).
 * An expression the rows cannot show is edited as YAML, never rewritten.
 */
export function ConditionBuilder({ value, onChange, empty = 'No condition: it always holds.' }: { value: unknown; onChange: (next: unknown) => void; empty?: string }) {
    const conditions = conditionsOf(value);
    if (!conditions) return <div className="space-y-sm">
        <p className="text-xs text-[var(--text-muted)]">This condition uses operators the rows do not show, so it is edited as an expression (docs: Automation expressions).</p>
        <YamlPart value={value} onChange={onChange} height={180} />
        <Button size="sm" variant="outline" onClick={() => { if (window.confirm('Replace this expression with an empty condition?')) onChange(true); }}>Start again with rows</Button>
    </div>;
    const put = (next: Conditions) => onChange(toExpression(next));
    const change = (index: number, row: Partial<ConditionRow>) => put({ ...conditions, rows: conditions.rows.map((item, at) => at === index ? { ...item, ...row } : item) });
    return <div className="space-y-sm">
        {conditions.rows.length > 1 && <Tabs variant="segment" size="sm" aria-label="How the conditions join" items={JOINS} value={conditions.join} onChange={join => put({ ...conditions, join })} overflow={false} />}
        {!conditions.rows.length && <p className="text-xs text-[var(--text-muted)]">{empty}</p>}
        {conditions.rows.map((row, index) => {
            const op = OPERATORS.find(item => item.id === row.op);
            return <div key={index} className="space-y-1 rounded-[var(--radius-md)] border border-[var(--border-color)] p-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                    <TextField sizeVariant="sm" wrapperClassName="min-w-[180px] flex-1" aria-label="Value to check" placeholder="${{ steps.x.output }}" value={row.left}
                        onText={text => change(index, { left: text })} />
                    <Dropdown size="sm" aria-label="Operator" value={row.op} options={OPERATORS.map(item => ({ value: item.id, label: item.label }))}
                        onChange={next => change(index, { op: next as ConditionRow['op'] })} />
                    {!op?.unary && <TextField sizeVariant="sm" wrapperClassName="min-w-[140px] flex-1" aria-label="Value to compare with" placeholder="value" value={row.right}
                        onText={text => change(index, { right: text })} />}
                    <IconButton size="xs" aria-label="Remove this condition" onClick={() => put({ ...conditions, rows: conditions.rows.filter((_, at) => at !== index) })}><X /></IconButton>
                </div>
                {op?.text && <label className="flex items-center gap-1.5 text-2xs text-[var(--text-muted)]">
                    <Checkbox checked={Boolean(row.ignoreCase)} onChange={event => change(index, { ignoreCase: event.target.checked || undefined })} />Ignore case
                </label>}
            </div>;
        })}
        <Button size="sm" variant="outline" onClick={() => put({ ...conditions, rows: [...conditions.rows, NEW_ROW] })}><Plus className="h-3.5 w-3.5" />Add condition</Button>
        <p className="text-2xs text-[var(--text-muted)]">A number, true, false or null typed alone is that value; anything else is text. "5" and 5 are not equal.</p>
    </div>;
}
