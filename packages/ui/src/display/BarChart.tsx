import React from 'react';

export interface BarChartItem {
    id: string;
    /** Under the first and the last bar, and in the line above the bars. */
    label: string;
    value: number;
}

export interface BarChartProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
    /** What the bars are, for a screen reader: "Chats per day". */
    'aria-label': string;
    /** One measure in its order, for example a day or an hour each. */
    items: readonly BarChartItem[];
    /** Height of the highest bar in pixels. Default: 150. */
    height?: number;
    /** The line above the bars, for the bar that is pointed at, or the highest one. Default: "249, 13 Dec". */
    describe?: (item: BarChartItem, highest: boolean) => React.ReactNode;
}

const plain = (item: BarChartItem) => `${item.value.toLocaleString()}, ${item.label}`;

/** Standing bars of one measure over time. The line above names the highest bar; the pointer or the arrow keys choose another one. */
export function BarChart({ items, height = 150, describe = plain, className = '', ...props }: BarChartProps) {
    const [chosen, setChosen] = React.useState<string | null>(null);
    if (!items.length) return null;
    const max = Math.max(...items.map(item => item.value)), top = items.findIndex(item => item.value === max);
    const found = items.findIndex(item => item.id === chosen), shown = found < 0 ? top : found;
    const move = (event: React.KeyboardEvent) => {
        const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: items.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        setChosen(items[Math.min(items.length - 1, Math.max(0, to))].id);
    };
    return (
        <div {...props} aria-label={undefined} className={className}>
            <div className="mb-[var(--space-2)] text-sm tabular-nums text-[var(--text-secondary)]">{describe(items[shown], shown === top)}</div>
            <div role="slider" tabIndex={0} aria-label={props['aria-label']} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={shown + 1} aria-valuetext={plain(items[shown])}
                onKeyDown={move} onBlur={() => setChosen(null)} onPointerLeave={() => setChosen(null)}
                className="flex items-end rounded-sm outline-offset-[var(--focus-ring-w)] focus-visible:outline-[length:var(--focus-ring-w)] focus-visible:outline-[var(--focus-ring-color)]" style={{ height }}>
                {items.map((item, index) => (
                    <div key={item.id} onPointerEnter={() => setChosen(item.id)} onPointerDown={() => setChosen(item.id)} className="flex h-full min-w-0 flex-1 items-end px-[min(1px,10%)]">
                        <div className={`w-full rounded-t-sm bg-[var(--accent-color)] ${index === shown ? '' : 'opacity-45'}`} style={{ height: max > 0 ? `${(item.value / max) * 100}%` : 0, minHeight: item.value > 0 ? 2 : 0 }} />
                    </div>
                ))}
            </div>
            <div aria-hidden="true" className="mt-[var(--space-1)] flex justify-between border-t border-[var(--border-color)] pt-[var(--space-1)] text-xs text-[var(--text-secondary)]"><span>{items[0].label}</span>{items.length > 1 && <span>{items[items.length - 1].label}</span>}</div>
        </div>
    );
}
