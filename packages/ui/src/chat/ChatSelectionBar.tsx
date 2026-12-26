import React from 'react';
import { Button, IconButton } from '../button';
import { DANGER_TEXT } from '../button/dangerColours';
import { Spinner } from '../feedback';
import { X } from '../icon/lucide';

export interface ChatSelectionAction {
    id: string;
    label: string;
    icon: React.ReactNode;
    onAct(): void;
    /** Red. The bar itself asks nothing: a dialog must follow. */
    danger?: boolean;
    disabled?: boolean;
}

export interface ChatSelectionBarProps {
    /** How many are selected, in words. */
    text: string;
    /** The button that selects all, or none again. */
    allLabel?: string;
    onAll?(): void;
    actions: readonly ChatSelectionAction[];
    /** Why an action is off, or another short word under the actions. */
    note?: string;
    /** Work that is on its way, in words. It takes the place of everything else in the bar. */
    busy?: string;
    onEnd(): void;
}

/**
 * Stands under a list of chats while some are selected: how many, all or none, and what can be done with them. Each action is
 * a picture over its word, all of one width, so that four of them fit beside each other in a list of 260px.
 */
export function ChatSelectionBar({ text, allLabel, onAll, actions, note, busy, onEnd }: ChatSelectionBarProps) {
    return <div role="toolbar" aria-label="Selected chats" aria-busy={busy ? true : undefined} className="shrink-0 border-t border-[var(--border-color)] p-sm">
        {busy ? <div role="status" className="flex min-h-[var(--control-h-sm)] items-center gap-sm px-xs text-sm text-[var(--text-primary)]"><span aria-hidden="true" className="inline-flex"><Spinner size="sm" /></span><span className="min-w-0 flex-1">{busy}</span></div> : <>
            <div className="mb-xs flex flex-wrap items-center gap-x-xs">
                <IconButton size="sm" iconSize={16} aria-label="End the selection" onClick={onEnd}><X /></IconButton>
                <span role="status" className="min-w-0 text-sm font-medium tabular-nums text-[var(--text-primary)]">{text}</span>
                {allLabel && <Button size="sm" variant="ghost" className="ml-auto px-sm! tabular-nums" onClick={onAll}>{allLabel}</Button>}
            </div>
            <div className="grid auto-cols-fr grid-flow-col gap-xs">
                {actions.map(action => <Button key={action.id} size="sm" variant="ghost" disabled={action.disabled} onClick={action.onAct}
                    className={`h-11! min-w-0 flex-col gap-1! px-0! text-xs! leading-none ${action.danger ? 'text-[var(--danger-text)]!' : ''}`} style={action.danger ? { '--danger-text': DANGER_TEXT } as React.CSSProperties : undefined}>
                    <span aria-hidden="true" className="inline-flex [&>svg]:h-4 [&>svg]:w-4">{action.icon}</span><span className="max-w-full truncate">{action.label}</span></Button>)}
            </div>
            {note && <p className="m-0 px-xs pt-xs text-xs text-[var(--text-secondary)]">{note}</p>}
        </>}
    </div>;
}
