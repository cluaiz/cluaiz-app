import React, { useEffect, useRef } from 'react';
import { Skeleton } from '../feedback/Skeleton';
import { scrollTo } from './tableModel';
import { useVirtualRows } from './virtualRows';
import type { BoardColumn, Lifted } from './boardModel';

interface BoardListProps<Item> {
    id: string;
    column: BoardColumn<Item>;
    cardHeight: number;
    /** The active card when it is in this column, else -1. */
    activeRow: number;
    /** Only one column of the board is a Tab stop. */
    tabStop: boolean;
    byKeys: boolean;
    openKey?: string | null;
    lifted: Lifted<Item> | null;
    movable: boolean;
    listRef: (element: HTMLDivElement | null) => void;
    itemKey: (item: Item) => string;
    itemLabel: (item: Item) => string;
    renderItem: (item: Item) => React.ReactNode;
    emptyText: React.ReactNode;
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
    onClick: (index: number, item: Item) => void;
    onLift: (item: Item) => void;
    onDragEnd: () => void;
}

const FIRST_CARDS = 4;

/** The cards of one column. Only those in sight are in the page. */
export function BoardList<Item>(props: BoardListProps<Item>) {
    const { id, column, cardHeight, activeRow, openKey, lifted, movable, itemKey } = props;
    const { count, getItem, onNeedItems, loading, error } = column;
    const box = useRef<HTMLDivElement>(null);
    const waiting = count === 0 && Boolean(loading) && !error;
    const drawn = waiting ? FIRST_CARDS : count;
    const { start, end, before, after } = useVirtualRows(box, drawn, cardHeight, 4);
    useEffect(() => { if (count > 0) onNeedItems?.(start, end); }, [onNeedItems, start, end, count]);
    // Follows the keys only: a click never scrolls the column
    useEffect(() => {
        const list = box.current;
        if (list && props.byKeys && activeRow >= 0) list.scrollTop = scrollTo(list.scrollTop, list.clientHeight, activeRow * cardHeight, (activeRow + 1) * cardHeight);
    }, [activeRow, props.byKeys, cardHeight]);

    const cards = [];
    for (let index = start; index < end; index++) {
        const item = waiting ? undefined : getItem(index);
        const key = item === undefined ? undefined : itemKey(item);
        cards.push(
            <div key={index} id={`${id}-${index}`} role="option" aria-selected={key !== undefined && key === openKey} aria-posinset={index + 1} aria-setsize={column.total ?? -1}
                aria-label={item === undefined ? 'Loading' : props.itemLabel(item)} data-card={index} data-active={activeRow === index || undefined}
                data-open={(key !== undefined && key === openKey) || undefined} data-lifted={(key !== undefined && key === lifted?.key) || undefined}
                className="ui-board-slot" draggable={movable && item !== undefined}
                onClick={() => { if (item !== undefined) props.onClick(index, item); }}
                onDragStart={event => { if (item === undefined) return; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', props.itemLabel(item)); props.onLift(item); }}
                onDragEnd={props.onDragEnd}>
                <div className="ui-board-card">{item === undefined ? <><Skeleton className="ui-board-bar" /><Skeleton className="ui-board-bar" /></> : props.renderItem(item)}</div>
            </div>,
        );
    }
    return (
        <div ref={element => { box.current = element; props.listRef(element); }} role="listbox" aria-label={column.label} aria-busy={waiting || undefined} tabIndex={props.tabStop ? 0 : -1}
            aria-activedescendant={activeRow >= start && activeRow < end ? `${id}-${activeRow}` : undefined} data-keys={props.byKeys || undefined}
            className="ui-board-list" onKeyDown={props.onKeyDown}>
            <div style={{ paddingTop: before, paddingBottom: after }}>{cards}</div>
            {count === 0 && !waiting && <div className="ui-board-note">{error || props.emptyText}</div>}
        </div>
    );
}
