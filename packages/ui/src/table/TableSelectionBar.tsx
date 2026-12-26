import React from 'react';
import { Button } from '../button/Button';
import { NO_SELECTION, selectedCount, type TableSelection } from './selection';

export interface TableSelectionBarProps {
    selection: TableSelection;
    onSelectionChange: (selection: TableSelection) => void;
    /** How many rows match on the server; null when it does not say. */
    total: number | null;
    /** How many rows are loaded, so the bar can say that there are more. */
    loaded: number;
    /** The host's actions can work on "everything that matches". False: only on rows chosen one by one. Default: true. */
    canSelectMatching?: boolean;
    /** Actions for the chosen rows. */
    children?: React.ReactNode;
    className?: string;
}

const say = (count: number) => count.toLocaleString();

/**
 * Says in words what is chosen, loaded rows or everything that matches, and offers the second. Nothing is drawn without a selection.
 * Draw it in place of the row of tools, at the same height: if it pushed the table down, the next click would hit another row.
 */
export function TableSelectionBar({ selection, onSelectionChange, total, loaded, canSelectMatching = true, children, className = '' }: TableSelectionBarProps) {
    const count = selectedCount(selection, total);
    if (count === 0) return null;
    const matching = selection.mode === 'matching';
    const left = matching ? selection.except.size : 0;
    const what = !matching ? `${say(count ?? 0)} ${count === 1 ? 'row' : 'rows'} selected`
        : count === null ? 'Everything that matches is selected' : `${say(count)} matching rows selected`;
    const text = left ? `${what}, ${say(left)} left out` : what;
    const more = !matching && canSelectMatching && (total === null || total > loaded);
    return (
        <div role="region" aria-label="Selected rows" className={`ui-table-bar-row ${className}`}>
            <span role="status" className="ui-table-bar-text">{text}</span>
            {more && (
                <Button type="button" variant="outline" size="sm" onClick={() => onSelectionChange({ mode: 'matching', except: new Set() })}>
                    {total === null ? 'Select everything that matches' : `Select all ${say(total)} that match`}
                </Button>
            )}
            {children}
            <Button type="button" variant="ghost" size="sm" className="ui-table-bar-clear" onClick={() => onSelectionChange(NO_SELECTION)}>Clear</Button>
        </div>
    );
}
