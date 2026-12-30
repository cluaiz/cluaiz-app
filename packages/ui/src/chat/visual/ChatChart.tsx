import { VisualBlock } from '../../markdown/VisualBlock';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { EChartsType } from 'echarts/core';
import { Activity, Check, Copy, Table } from '../../icon/lucide';
import { IconButton } from '../../button';
import { chartHeight, chartOption, chartShape, readable, type ChartInk } from './options';
import type { ChartData } from './parse';

/** The page has its new colours this long after the theme was picked */
const THEME_MS = 160;

/** A new chart is the largest step of an answer, so it waits for a frame with room, for a moment at most */
const rest = () => new Promise<void>(go => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => go(), { timeout: 150 }); else setTimeout(go, 16); });

/** The parts of the library that the kinds here use. Loaded with the first chart, one after the other: together they stop the page for 0.1 s. */
async function library() {
    const core = await import('echarts/core');
    await rest();
    const charts = await import('echarts/charts');
    await rest();
    const parts = await import('echarts/components');
    await rest();
    const { SVGRenderer } = await import('echarts/renderers');
    core.use([charts.BarChart, charts.LineChart, charts.PieChart, charts.ScatterChart, charts.RadarChart, charts.FunnelChart, charts.HeatmapChart,
        parts.GridComponent, parts.TooltipComponent, parts.LegendComponent, parts.RadarComponent, parts.VisualMapComponent, SVGRenderer]);
    return core;
}

/** The theme's colours as plain values, for a library that reads no CSS variables */
function inkOf(element: HTMLElement): ChartInk {
    const probe = element.appendChild(document.createElement('span'));
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const plain = (name: string) => {
        probe.style.color = `var(${name})`;
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = getComputedStyle(probe).color;
        canvas.fillRect(0, 0, 1, 1);
        return canvas.getImageData(0, 0, 1, 1).data;
    };
    const css = (name: string) => { const [r, g, b, a] = plain(name); return `rgba(${r},${g},${b},${a / 255})`; };
    const [r, g, b] = plain('--bg-primary');
    const ink = { surface: css('--bg-primary'), text: css('--text-primary'), muted: css('--text-secondary'), grid: css('--border-color'),
        font: getComputedStyle(element).fontFamily, dark: 0.299 * r + 0.587 * g + 0.114 * b < 128,
        still: matchMedia('(prefers-reduced-motion: reduce)').matches };
    probe.remove();
    return ink;
}

const Plot: React.FC<{ data: ChartData; themeKey?: unknown }> = ({ data, themeKey }) => {
    const box = useRef<HTMLDivElement>(null);
    const chart = useRef<EChartsType | null>(null);
    const latest = useRef(data);
    latest.current = data;
    const ink = useRef<ChartInk | null>(null);
    const shape = useRef('');
    // A chart that gets more rows can change its layout; it never gets lower, so the text under it does not jump up
    const tallest = useRef(0);
    const height = tallest.current = Math.max(tallest.current, chartHeight(data));
    const draw = useRef(() => {
        if (!chart.current || !box.current) return;
        const width = box.current.clientWidth, next = chartShape(latest.current, width);
        ink.current ??= inkOf(box.current);
        // Same shape: the library moves the bars it has. Everything new would start again from zero with each row.
        chart.current.setOption(chartOption(latest.current, ink.current, width), { notMerge: next !== shape.current });
        shape.current = next;
    }).current;
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const element = box.current!;
        let open = true, watch: ResizeObserver | undefined;
        library().then(async core => {
            await rest();
            if (!open) return;
            const drawn = chart.current = core.init(element, null, { renderer: 'svg' });
            let width = element.clientWidth;
            draw();
            watch = new ResizeObserver(() => {
                drawn.resize();
                if (Math.abs(element.clientWidth - width) > 40) { width = element.clientWidth; draw(); }
            });
            watch.observe(element);
        }).catch(error => { console.error('[Chart]', error); if (open) setFailed(true); });
        return () => { open = false; watch?.disconnect(); chart.current?.dispose(); chart.current = null; };
    }, [draw]);

    useEffect(() => draw(), [data, draw]);
    useEffect(() => {
        const timer = setTimeout(() => { ink.current = null; draw(); }, THEME_MS);
        return () => clearTimeout(timer);
    }, [themeKey, draw]);

    if (failed) return <DataTable data={data} />;
    return <div ref={box} style={{ height }} role="img" aria-label={`${data.kind} chart${data.title ? `: ${data.title}` : ''}, ${data.labels.length} rows`} />;
};

const DataTable: React.FC<{ data: ChartData }> = ({ data }) => (
    <div className="max-h-96 overflow-auto custom-scrollbar">
        <table className="min-w-full border-collapse text-left text-xs text-[var(--text-secondary)]">
            <thead><tr>{[data.axis, ...data.series.map(item => item.name)].map((name, i) =>
                <th key={i} className={`border-b border-[var(--border-color)] px-sm py-xs font-semibold text-[var(--text-primary)] ${i ? 'text-right' : ''}`}>{name}</th>)}</tr></thead>
            <tbody>{data.labels.map((label, row) => <tr key={row}>
                <td className="px-sm py-xs">{label}</td>
                {data.series.map((item, i) => <td key={i} className="px-sm py-xs text-right tabular-nums">
                    {item.values[row] === null ? '–' : readable(item.values[row]!, data.unit)}</td>)}
            </tr>)}</tbody>
        </table>
    </div>
);

export interface ChatChartProps {
    data: ChartData;
    /** Any value that changes with the theme; the chart takes the new colours */
    themeKey?: unknown;
    /** False: only the drawing, for a card that has its own title and its own table. Default: true. */
    frame?: boolean;
}

/** A chart in an answer: drawn from its data, with the same numbers as a table one click away. */
export const ChatChart: React.FC<ChatChartProps> = ({ data, themeKey, frame = true }) => {
    const [asTable, setAsTable] = useState(false);
    const [copied, setCopied] = useState(false);
    const sheet = useMemo(() => [[data.axis, ...data.series.map(item => item.name)],
        ...data.labels.map((label, row) => [label, ...data.series.map(item => item.values[row] ?? '')])].map(row => row.join('\t')).join('\n'), [data]);
    const copy = () => {
        void navigator.clipboard.writeText(sheet).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    };
    if (!frame) return <Plot data={data} themeKey={themeKey} />;
    return (
        <figure data-chat-chart={data.kind} className="group my-lg w-full max-w-full rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
            <figcaption className="mb-sm flex min-h-[var(--space-6)] items-center justify-between gap-sm">
                <span className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{data.title}</span>
                <span className="flex shrink-0 items-center gap-xs">
                    <IconButton size="xs" onClick={() => setAsTable(!asTable)} aria-pressed={asTable} aria-label={asTable ? 'Show the chart' : 'Show the numbers'} title={asTable ? 'Show the chart' : 'Show the numbers'}>
                        {asTable ? <Activity aria-hidden="true" /> : <Table aria-hidden="true" />}
                    </IconButton>
                    <IconButton size="xs" onClick={copy} aria-label={copied ? 'Copied' : 'Copy the numbers'} title={copied ? 'Copied' : 'Copy the numbers'}>
                        {copied ? <Check className="text-[var(--status-success)]" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                    </IconButton>
                </span>
            </figcaption>
            {asTable ? <DataTable data={data} /> : <VisualBlock name="chart"><Plot data={data} themeKey={themeKey} /></VisualBlock>}
        </figure>
    );
};
