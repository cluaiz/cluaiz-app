import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { toCssPx } from '../utils/toCssPx';
import { BoardList } from './BoardList';
import { moveCard, type BoardColumn, type BoardPlace, type Lifted } from './boardModel';

export interface DataBoardProps<Item> {
    'aria-label': string;
    columns: readonly BoardColumn<Item>[];
    itemKey: (item: Item) => string;
    /** The card in words, for screen readers and messages. */
    itemLabel: (item: Item) => string;
    /** The inside of a card. All cards have the same height (`--board-card-h`), so keep to three lines. */
    renderItem: (item: Item) => React.ReactNode;
    /** Key of the card whose details are open. */
    activeKey?: string | null;
    onItemOpen?: (item: Item) => void;
    /** Without it no card can be moved. The host moves the card between its lists. */
    onMove?: (item: Item, to: string, from: string) => void;
    /** In a column without cards. Default: "Nothing here". */
    emptyText?: React.ReactNode;
    className?: string;
}

/** Cards in columns of any length. A card moves by dragging, or with the keys: Space lifts it, left and right choose the column, Space puts it down. */
export function DataBoard<Item>({ columns, itemKey, itemLabel, renderItem, activeKey, onItemOpen, onMove, emptyText = 'Nothing here', className = '', ...props }: DataBoardProps<Item>) {
    const id = useId();
    const probe = useRef<HTMLSpanElement>(null);
    const lists = useRef(new Map<string, HTMLDivElement | null>());
    const [cardHeight, setCardHeight] = useState(88);
    const [wanted, setWanted] = useState<BoardPlace>({ col: 0, row: 0 });
    const [byKeys, setByKeys] = useState(false);
    const [lifted, setLifted] = useState<Lifted<Item> | null>(null);
    const [said, setSaid] = useState('');
    const col = Math.min(wanted.col, Math.max(0, columns.length - 1));
    const place = { col, row: Math.min(wanted.row, (columns[col]?.count ?? 0) - 1) };

    // The height is a token, so Compact mode changes it; the virtual list needs it in px
    useLayoutEffect(() => {
        const element = probe.current;
        if (!element) return;
        const read = () => { const next = toCssPx(element.getBoundingClientRect().height); if (next > 0) setCardHeight(next); };
        read();
        const size = new ResizeObserver(read);
        size.observe(element);
        return () => size.disconnect();
    }, []);
    // When the dragged card was scrolled out of the page the browser sends no dragend. The pointer moves again only after a drag.
    const dragging = lifted?.by === 'pointer';
    useEffect(() => {
        if (!dragging) return;
        const end = () => setLifted(null);
        window.addEventListener('pointermove', end);
        return () => window.removeEventListener('pointermove', end);
    }, [dragging]);

    const nameOf = (column: string) => columns.find(one => one.id === column)?.label ?? '';
    const drop = (to: string) => {
        if (!lifted) return;
        setLifted(null);
        if (to === lifted.from) { setSaid(`${itemLabel(lifted.item)} stays in ${nameOf(to)}`); return; }
        setSaid(`${itemLabel(lifted.item)} moved to ${nameOf(to)}`);
        onMove?.(lifted.item, to, lifted.from);
    };
    const show = (at: number) => lists.current.get(columns[at].id)?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
        const item = columns[place.col]?.getItem(place.row);
        const { key } = event;
        if (lifted) {
            const at = columns.findIndex(column => column.id === lifted.to);
            const next = key === 'ArrowLeft' ? Math.max(0, at - 1) : key === 'ArrowRight' ? Math.min(columns.length - 1, at + 1) : at;
            if (key === 'Tab') { setLifted(null); return; }
            event.preventDefault();
            if (key === 'Escape') { event.stopPropagation(); setLifted(null); setSaid('Not moved'); }
            else if (key === ' ' || key === 'Enter') drop(lifted.to);
            else if (next !== at) { setLifted({ ...lifted, to: columns[next].id }); show(next); }
            return;
        }
        if (key === 'Enter' || key === ' ') {
            event.preventDefault();
            if (item === undefined) return;
            setByKeys(true);
            const from = columns[place.col].id;
            if (key === 'Enter') onItemOpen?.(item);
            else if (onMove) setLifted({ item, key: itemKey(item), from, to: from, by: 'keys' });
            return;
        }
        const page = Math.max(1, Math.floor(event.currentTarget.clientHeight / cardHeight) - 1);
        const next = moveCard(place, key, columns.map(column => column.count), page);
        if (!next) return;
        event.preventDefault();
        setByKeys(true);
        setWanted(next);
        if (next.col !== place.col) { lists.current.get(columns[next.col].id)?.focus({ preventScroll: true }); show(next.col); }
    };

    const help = lifted?.by === 'keys' ? `${itemLabel(lifted.item)}: ${nameOf(lifted.to)}. Left and right choose the column, Space puts it down, Escape cancels.` : '';
    return (
        <div role="group" aria-label={props['aria-label']} className={`ui-board ${className}`}>
            <span ref={probe} aria-hidden="true" className="ui-board-probe" />
            <div className="ui-board-scroll">
                {columns.map((column, at) => (
                    <section key={column.id} className="ui-board-column" data-over={(lifted && lifted.to === column.id && lifted.from !== column.id) || undefined}
                        onDragOver={event => { if (lifted?.by !== 'pointer') return; event.preventDefault(); if (lifted.to !== column.id) setLifted({ ...lifted, to: column.id }); }}
                        onDrop={event => { event.preventDefault(); drop(column.id); }}>
                        <div className="ui-board-head">
                            {column.heading ?? <span className="ui-board-title">{column.label}</span>}
                            {column.total != null && <span className="ui-board-count">{column.total.toLocaleString()}</span>}
                        </div>
                        <BoardList id={`${id}-${at}`} column={column} cardHeight={cardHeight} activeRow={at === place.col ? place.row : -1} tabStop={at === place.col} byKeys={byKeys}
                            openKey={activeKey} lifted={lifted} movable={Boolean(onMove)} listRef={element => { lists.current.set(column.id, element); }}
                            itemKey={itemKey} itemLabel={itemLabel} renderItem={renderItem} emptyText={emptyText} onKeyDown={onKeyDown}
                            onClick={(row, item) => { setByKeys(false); setWanted({ col: at, row }); onItemOpen?.(item); }}
                            onLift={item => setLifted({ item, key: itemKey(item), from: column.id, to: column.id, by: 'pointer' })} onDragEnd={() => setLifted(null)} />
                    </section>
                ))}
            </div>
            {help && <div className="ui-board-help">{help}</div>}
            <span role="status" className="sr-only">{help || said}</span>
        </div>
    );
}
