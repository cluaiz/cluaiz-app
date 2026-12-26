import React from 'react';
import { Button } from '../button/Button';

export interface NumberTableRow {
    id: string;
    /** One cell for each column; the first one names the row. */
    cells: readonly React.ReactNode[];
    onOpen?: () => void;
}

export interface NumberTableProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
    'aria-label': string;
    columns: readonly string[];
    rows: readonly NumberTableRow[];
}

/** The numbers of a chart as a small table: names at the left, numbers at the right. For long lists that are sorted or loaded in parts use `DataTable`. */
export function NumberTable({ columns, rows, className = '', ...props }: NumberTableProps) {
    return (
        <div {...props} aria-label={undefined} className={`max-h-96 overflow-auto ${className}`}>
            <table aria-label={props['aria-label']} className="w-full border-collapse text-sm tabular-nums">
                <thead><tr>{columns.map((name, at) => <th key={at} scope="col" className={`sticky top-0 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] py-[var(--space-1)] font-medium text-[var(--text-secondary)] ${at ? 'whitespace-nowrap pl-[var(--space-3)] text-right' : 'text-left'}`}>{name}</th>)}</tr></thead>
                <tbody>{rows.map(({ id, cells, onOpen }) => <tr key={id} className="border-b border-[var(--border-color)] last:border-b-0">
                    {cells.map((cell, at) => at
                        ? <td key={at} className="py-[var(--space-2)] pl-[var(--space-3)] text-right align-top text-[var(--text-primary)]">{cell}</td>
                        : <th key={at} scope="row" className="py-[var(--space-2)] text-left font-normal text-[var(--text-primary)] [overflow-wrap:anywhere]">{onOpen
                            ? <Button variant="bare" type="button" onClick={onOpen} data-no-press className="cursor-pointer text-left underline-offset-2 hover:underline">{cell}</Button> : cell}</th>)}
                </tr>)}</tbody>
            </table>
        </div>
    );
}
