/**
 * The condition builder of If, Switch and every `when`, as n8n's If node draws its conditions (value, operator, value,
 * AND or OR, ignore case), written as the Engine's JSON expressions (docs/automation/expressions.md). A reference typed
 * as `${{ path }}` becomes `{ var: path }`; a number, true, false or null typed alone stays that value; the rest is text.
 * An expression the builder cannot show as rows is kept as it is and edited as YAML.
 */

export type OperatorId = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'not_contains' | 'starts_with' | 'ends_with'
    | 'matches' | 'empty' | 'not_empty' | 'exists' | 'not_exists';

export interface Operator { id: OperatorId; label: string;
    /** Takes no right side */
    unary?: boolean;
    /** Compares text: "ignore case" applies */
    text?: boolean }

export const OPERATORS: Operator[] = [
    { id: 'eq', label: 'is equal to', text: true }, { id: 'ne', label: 'is not equal to', text: true },
    { id: 'gt', label: 'is greater than' }, { id: 'gte', label: 'is greater than or equal to' },
    { id: 'lt', label: 'is less than' }, { id: 'lte', label: 'is less than or equal to' },
    { id: 'contains', label: 'contains', text: true }, { id: 'not_contains', label: 'does not contain', text: true },
    { id: 'starts_with', label: 'starts with', text: true }, { id: 'ends_with', label: 'ends with', text: true },
    { id: 'matches', label: 'matches the pattern', text: true },
    { id: 'empty', label: 'is empty', unary: true }, { id: 'not_empty', label: 'is not empty', unary: true },
    { id: 'exists', label: 'exists', unary: true }, { id: 'not_exists', label: 'does not exist', unary: true },
];

export interface ConditionRow { left: string; op: OperatorId; right: string; ignoreCase?: boolean }
export interface Conditions { join: 'all' | 'any'; rows: ConditionRow[] }

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const REF = /^\$\{\{\s*([^{}]+?)\s*\}\}$/;
const BINARY = new Set(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains', 'starts_with', 'ends_with', 'matches']);

/** What the person typed, as an expression argument */
export function operand(text: string): unknown {
    const trimmed = text.trim(), ref = REF.exec(trimmed);
    if (ref) return { var: ref[1] };
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
    if (trimmed === 'true' || trimmed === 'false') return trimmed === 'true';
    if (trimmed === 'null') return null;
    return text;
}

/** An expression argument as the person types it, or null when it is more than a value or a reference */
export function operandText(value: unknown): string | null {
    if (isObject(value)) return Object.keys(value).length === 1 && typeof value.var === 'string' ? `\${{ ${value.var} }}` : null;
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
    return null;
}

const lower = (value: unknown) => ({ lower: value });

/** One row as an expression */
export function rowExpression(row: ConditionRow): unknown {
    const left = operand(row.left);
    const path = REF.exec(row.left.trim())?.[1] ?? row.left.trim();
    if (row.op === 'empty') return { empty: left };
    if (row.op === 'not_empty') return { not: { empty: left } };
    if (row.op === 'exists') return { exists: path };
    if (row.op === 'not_exists') return { not: { exists: path } };
    const right = operand(row.right);
    if (row.op === 'matches') return { matches: row.ignoreCase ? [left, right, 'i'] : [left, right] };
    const [a, b] = row.ignoreCase ? [lower(left), lower(right)] : [left, right];
    if (row.op === 'not_contains') return { not: { contains: [a, b] } };
    return { [row.op]: [a, b] };
}

/** All rows as the expression an `if` or `when` holds: no row is `true`, one row stands alone */
export function toExpression(conditions: Conditions): unknown {
    if (!conditions.rows.length) return true;
    const parts = conditions.rows.map(rowExpression);
    return parts.length === 1 ? parts[0] : { [conditions.join]: parts };
}

const unwrapLower = (value: unknown): { value: unknown; lowered: boolean } =>
    isObject(value) && Object.keys(value).length === 1 && 'lower' in value ? { value: value.lower, lowered: true } : { value, lowered: false };

/** One expression as a row, or null */
export function rowOf(expression: unknown): ConditionRow | null {
    if (!isObject(expression) || Object.keys(expression).length !== 1) return null;
    const [op, args] = Object.entries(expression)[0];
    const single = (value: unknown) => operandText(value);
    if (op === 'empty') { const left = single(args); return left === null ? null : { left, op: 'empty', right: '' }; }
    if (op === 'exists' && typeof args === 'string') return { left: `\${{ ${args} }}`, op: 'exists', right: '' };
    if (op === 'not') {
        if (!isObject(args) || Object.keys(args).length !== 1) return null;
        const inner = rowOf(args);
        if (!inner) return null;
        const flipped: Partial<Record<OperatorId, OperatorId>> = { empty: 'not_empty', exists: 'not_exists', contains: 'not_contains' };
        return flipped[inner.op] ? { ...inner, op: flipped[inner.op]! } : null;
    }
    if (!BINARY.has(op) || !Array.isArray(args)) return null;
    if (op === 'matches') {
        if (args.length !== 2 && !(args.length === 3 && args[2] === 'i')) return null;
        const left = single(args[0]), right = single(args[1]);
        return left === null || right === null ? null : { left, op: 'matches', right, ...(args.length === 3 && { ignoreCase: true }) };
    }
    if (args.length !== 2) return null;
    const a = unwrapLower(args[0]), b = unwrapLower(args[1]);
    if (a.lowered !== b.lowered) return null;
    const left = single(a.value), right = single(b.value);
    if (left === null || right === null) return null;
    return { left, op: op as OperatorId, right, ...(a.lowered && { ignoreCase: true }) };
}

/** An `if` or `when` as rows, or null when the builder cannot show it (it is then edited as YAML) */
export function conditionsOf(expression: unknown): Conditions | null {
    if (expression === true || expression === undefined) return { join: 'all', rows: [] };
    if (isObject(expression) && Object.keys(expression).length === 1 && ('all' in expression || 'any' in expression)) {
        const join = 'all' in expression ? 'all' : 'any', parts = expression[join];
        // `{ any: [] }` never holds (docs/automation/expressions.md); rows with none would read as "always": shown as YAML
        if (!Array.isArray(parts) || (join === 'any' && parts.length === 0)) return null;
        const rows = parts.map(rowOf);
        return rows.every((row): row is ConditionRow => row !== null) ? { join, rows } : null;
    }
    const row = rowOf(expression);
    return row ? { join: 'all', rows: [row] } : null;
}
