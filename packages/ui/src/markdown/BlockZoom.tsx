import React, { useRef, useState } from 'react';
import { Download, Minus, Plus, RotateCcw, Scan } from '../icon/lucide';
import { IconButton } from '../button';

export function downloadBlock(blob: Blob, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function BlockZoom({ children, download }: { children: React.ReactNode; download: () => void }) {
    const [level, setLevel] = useState(1);
    const frame = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const zoom = (value: number) => setLevel(Math.max(0.1, Math.min(5, value)));
    const fit = () => {
        const box = frame.current, item = body.current;
        if (box && item) {
            const content = item.firstElementChild as HTMLElement | null;
            zoom(Math.min(box.clientWidth / (content?.scrollWidth || item.scrollWidth), box.clientHeight / item.scrollHeight));
            box.scrollTo(0, 0);
        }
    };
    const controls = [
        ['Zoom out', Minus, () => zoom(level / 1.25)],
        ['Zoom in', Plus, () => zoom(level * 1.25)],
        ['Reset zoom', RotateCcw, () => zoom(1)],
        ['Fit to screen', Scan, fit],
        ['Download', Download, download],
    ] as const;
    return <>
        <div className="flex flex-wrap items-center justify-end gap-xs px-sm py-xs border-b border-[var(--border-color)]">
            <span className="text-xs tabular-nums text-[var(--text-muted)]">{Math.round(level * 100)}%</span>
            {controls.map(([name, Icon, act]) => <IconButton key={name} size="sm" className="!text-[var(--text-secondary)]" title={name} aria-label={name} onClick={act}><Icon /></IconButton>)}
        </div>
        <div ref={frame} data-own-zoom className="flex-1 min-h-0 overflow-auto custom-scrollbar touch-none"
            onPointerDown={e => {
                if (e.pointerType === 'mouse' && e.button !== 1 && !e.altKey) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onLostPointerCapture={e => pointers.current.delete(e.pointerId)}
            onPointerMove={e => {
                const old = pointers.current.get(e.pointerId);
                if (!old) return;
                const next = { x: e.clientX, y: e.clientY };
                const other = [...pointers.current.values()].find(p => p !== old);
                if (other) {
                    const dist = (p: typeof next) => Math.hypot(other.x - p.x, other.y - p.y);
                    if (dist(old) > 0) zoom(level * dist(next) / dist(old));
                } else e.currentTarget.scrollBy(old.x - next.x, old.y - next.y);
                pointers.current.set(e.pointerId, next);
            }}>
            <div ref={body} style={{ zoom: level }} className="w-max min-w-full">{children}</div>
        </div>
    </>;
}
