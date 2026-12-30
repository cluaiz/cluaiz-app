import React, { useState } from 'react';
import { ChevronRight, ChevronLeft, Code, Eye, Search, Pencil } from '@cluaiz/ui/icon/lucide';
import { toCssPx } from '@cluaiz/ui/utils';

const groups = [
    ['Edit', Pencil, ['cut', 'copy', 'paste', 'select_all']],
    ['View', Eye, ['zoom_in', 'zoom_out', 'zoom_reset', 'map', 'numbers', 'toggle_wrap', 'sticky']],
    ['Navigation', Search, ['find', 'line']],
    ['Code', Code, ['format', 'fold_all', 'unfold_all']],
] as const;
const row = 'flex w-full items-center gap-sm pointer-coarse:min-h-11 rounded-[var(--radius-md)] px-sm py-2 text-sm text-left hover:bg-white/10 focus-visible:bg-white/10';
const panel = 'fixed z-[99999] overflow-y-auto custom-scrollbar rounded-[var(--radius-lg)] border border-white/10 bg-zinc-950/95 p-xs text-zinc-200 shadow-[var(--shadow-overlay)] backdrop-blur-md';
type Item = { id: string; label?: string; shortcut?: string; icon?: React.ElementType };
export function EditorGroups({ items, run, x, y }: { items: Item[]; run: (id: string) => void; x: number; y: number }) {
    const [open, setOpen] = useState('');
    const w = toCssPx(window.innerWidth), h = toCssPx(window.innerHeight);
    const width = Math.min(284, w - 20), top = Math.max(10, Math.min(y, h - 308));
    const left = Math.max(10, Math.min(x, w - width - 10));
    const right = left + width;
    const flip = right + width > w - 10;
    const inline = flip && left < width + 10;
    const active = groups.find(([name]) => open === name);
    const style = { top, left, width, maxHeight: h - top - 10 };
    function action(id: string) {
        const item = items.find(i => i.id === id);
        if (!item?.icon) return null;
        const Icon = item.icon;
        return <button key={id} className={row} onMouseEnter={() => { if (['ask_ai', 'command_palette', 'settings'].includes(id)) setOpen(''); }} onClick={() => run(id)}>
            <Icon className="size-4 shrink-0" /><span className="flex-1">{item.label}</span>
            {item.shortcut && <span className="text-2xs text-zinc-400">{item.shortcut}</span>}
        </button>;
    }
    return <>
        {(!active || !inline) && <div className={panel} style={style}>
            {action('ask_ai')}
            <hr className="my-xs border-white/10" />
            {groups.map(([name, Icon]) => <button key={name} aria-expanded={open === name}
                className={row + (open === name ? ' bg-white/10' : '')}
                onPointerEnter={e => { if (e.pointerType === 'mouse' && !inline) setOpen(name); }}
                onClick={() => setOpen(name)}>
                <Icon className="size-4" />{name}<ChevronRight className="ml-auto size-4" />
            </button>)}
            <hr className="my-xs border-white/10" />
            {action('command_palette')}
            {action('settings')}
        </div>}
        {active && <div className={panel} style={{ ...style, left: inline ? left : flip ? left - width + 2 : right - 2 }}>
            {inline && <button className={row} onClick={() => setOpen('')}><ChevronLeft className="size-4" />{open}</button>}
            {active[2].map(action)}
        </div>}
    </>;
}
