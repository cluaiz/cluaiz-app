import type { EChartsCoreOption } from 'echarts/core';
import { toNumber, type ChartData } from './parse';

/** Colours the chart takes from the theme, as the browser resolved them */
export interface ChartInk { surface: string; text: string; muted: string; grid: string; font: string; dark: boolean; still: boolean }

/** Eight hues in an order whose neighbours stay apart with every kind of colour blindness; a ninth series is grey. */
const HUES = {
    light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};
/** One hue from "nearly nothing" to "most", for a heatmap */
const RAMP = { light: ['#cce3fd', '#84b9f3', '#257de0', '#0e3d7e'], dark: ['#0f2a4d', '#1757ac', '#338ced', '#b6d5f8'] };
/** More slices than this cannot be told apart: the smallest become "Other" */
const SLICES = 7;

export function readable(value: number, unit = '', compact = false): string {
    const number = new Intl.NumberFormat(undefined, compact && Math.abs(value) >= 10_000
        ? { notation: 'compact', maximumFractionDigits: 1 } : { maximumFractionDigits: 2 }).format(value);
    if (!unit) return number;
    return /^[₹$€£¥]$/.test(unit) ? `${value < 0 ? '−' : ''}${unit}${number.replace(/^[-−]/, '')}` : unit === '%' ? `${number}%` : `${number} ${unit}`;
}

/** Long names, or many of them, are read from top to bottom */
export function isSideways({ kind, labels }: ChartData): boolean {
    if (kind !== 'bar' && kind !== 'stack') return false;
    return labels.some(label => label.length > 14) || (labels.length > 12 && labels.length <= 40);
}

export function chartHeight(data: ChartData): number {
    if (isSideways(data)) {
        const row = data.kind === 'stack' ? 30 : Math.max(30, 10 + 16 * data.series.length);
        return Math.min(720, 56 + data.labels.length * row);
    }
    return data.kind === 'heatmap' ? Math.min(640, 90 + data.labels.length * 30) : 270;
}

function slices(data: ChartData) {
    const all = data.labels.map((name, i) => ({ name, value: data.series[0].values[i] ?? 0 })).filter(item => item.value > 0);
    if (all.length <= SLICES + 1) return all;
    const kept = [...all].sort((a, b) => b.value - a.value).slice(0, SLICES);
    return [...all.filter(item => kept.includes(item)),
        { name: 'Other', value: all.filter(item => !kept.includes(item)).reduce((sum, item) => sum + item.value, 0) }];
}

/** Beside a ring there is no room for its names under this width */
const NARROW = 440;

/** Two drawings with the same shape differ only in their numbers and names */
export const chartShape = (data: ChartData, width: number): string =>
    [data.kind, data.series.length, isSideways(data), width < NARROW, data.labels.length <= 12].join();

export function chartOption(data: ChartData, ink: ChartInk, width = 700): EChartsCoreOption {
    const { kind, labels, series, unit } = data;
    const hues = HUES[ink.dark ? 'dark' : 'light'];
    const hue = (i: number) => hues[i] ?? ink.muted;
    const value = (n: unknown) => typeof n === 'number' ? readable(n, unit) : '–';
    const words = { color: ink.muted, fontFamily: ink.font, fontSize: 11 };
    const many = series.length > 1;
    const base = {
        animation: !ink.still, animationDuration: 450, animationDurationUpdate: 250, textStyle: { fontFamily: ink.font }, color: hues,
        tooltip: { trigger: 'item', confine: true, backgroundColor: ink.surface, borderColor: ink.grid, borderWidth: 1, padding: [6, 10],
            textStyle: { color: ink.text, fontSize: 12, fontFamily: ink.font }, valueFormatter: value },
        legend: { show: many, type: 'scroll', top: 0, left: 0, itemWidth: 10, itemHeight: 10, itemGap: 14, icon: 'roundRect',
            textStyle: words, pageTextStyle: words, pageIconColor: ink.muted, pageIconInactiveColor: ink.grid },
    };

    if (kind === 'pie' || kind === 'donut' || kind === 'funnel') {
        const parts = slices(data);
        const total = parts.reduce((sum, item) => sum + item.value, 0);
        const share = (name: string) => {
            const n = parts.find(item => item.name === name)?.value ?? 0;
            return kind === 'funnel' ? value(n) : `${value(n)}${unit === '%' ? '' : ` · ${Math.round(n / total * 100)}%`}`;
        };
        const item = { borderColor: ink.surface, borderWidth: 2, borderRadius: 4 };
        const colored = parts.map((part, i) => ({ ...part, itemStyle: { ...item, color: hue(i) } }));
        const below = width < NARROW;
        return { ...base, tooltip: { ...base.tooltip, formatter: (p: { name: string }) => `${escape(p.name)}<br><b>${escape(share(p.name))}</b>` },
            legend: { ...base.legend, show: true, ...(below ? { type: 'plain', left: 'center', bottom: 0, top: undefined } : { orient: 'vertical', left: '56%', top: 'middle' }),
                formatter: (name: string) => `${name}   ${share(name)}` },
            series: [kind === 'funnel'
                ? { type: 'funnel', left: below ? '10%' : 8, width: below ? '80%' : '48%', top: 8, bottom: below ? 90 : 8, gap: 2, sort: 'none', label: { show: false }, data: colored }
                : { type: 'pie', center: below ? ['50%', '33%'] : ['27%', '50%'], radius: [kind === 'donut' ? (below ? '38%' : '52%') : 0, below ? '60%' : '82%'], label: { show: false }, data: colored }] };
    }
    if (kind === 'radar') {
        const most = Math.max(...series.flatMap(item => item.values.map(n => n ?? 0)), 0);
        return { ...base, radar: { indicator: labels.map(name => ({ name, max: most * 1.05 || 1 })), radius: '68%', center: ['50%', many ? '56%' : '50%'],
            axisName: words, splitNumber: 4, splitArea: { show: false }, axisLine: { lineStyle: { color: ink.grid } }, splitLine: { lineStyle: { color: ink.grid } } },
        series: [{ type: 'radar', symbolSize: 6, data: series.map((item, i) => ({ name: item.name, value: item.values,
            itemStyle: { color: hue(i) }, lineStyle: { width: 2, color: hue(i) }, areaStyle: { color: hue(i), opacity: 0.1 } })) }] };
    }

    const numbers = { type: 'value', scale: kind === 'line' || kind === 'scatter', splitNumber: width < NARROW ? 3 : 4, axisLabel: { ...words, hideOverlap: true, formatter: (n: number) => readable(n, unit, true) },
        splitLine: { lineStyle: { color: ink.grid } }, axisLine: { show: false }, axisTick: { show: false } };
    const names = { type: 'category', data: labels, boundaryGap: kind !== 'line' && kind !== 'area', axisTick: { show: false },
        axisLine: { lineStyle: { color: ink.grid } }, axisLabel: { ...words, hideOverlap: true } };
    const grid = { left: 4, right: 12, top: many ? 34 : 12, bottom: 2, containLabel: true };

    if (kind === 'heatmap') {
        const flat = series.flatMap((item, x) => item.values.map((n, y) => [x, y, n]));
        const known = flat.map(point => point[2]).filter((n): n is number => n !== null);
        return { ...base, legend: { show: false }, grid: { ...grid, top: 8, bottom: 40 },
            xAxis: { ...names, data: series.map(item => item.name), splitLine: { show: false } }, yAxis: { ...names, inverse: true },
            visualMap: { min: Math.min(...known), max: Math.max(...known), orient: 'horizontal', left: 'center', bottom: 0, itemHeight: 120, itemWidth: 8,
                textStyle: words, text: [readable(Math.max(...known), unit, true), readable(Math.min(...known), unit, true)], inRange: { color: RAMP[ink.dark ? 'dark' : 'light'] } },
            tooltip: { ...base.tooltip, formatter: (p: { data: [number, number, number | null] }) =>
                `${escape(labels[p.data[1]])} · ${escape(series[p.data[0]].name)}<br><b>${escape(value(p.data[2]))}</b>` },
            series: [{ type: 'heatmap', data: flat, itemStyle: { borderColor: ink.surface, borderWidth: 2, borderRadius: 4 } }] };
    }
    if (kind === 'scatter') {
        return { ...base, grid: { ...grid, bottom: 22 }, xAxis: { ...numbers, boundaryGap: ['4%', '4%'], axisLabel: { ...words }, name: data.axis, nameLocation: 'middle', nameGap: 26, nameTextStyle: words }, yAxis: { ...numbers, boundaryGap: ['6%', '6%'] },
            series: series.map((item, i) => ({ type: 'scatter', name: item.name, symbolSize: 9, itemStyle: { color: hue(i), borderColor: ink.surface, borderWidth: 1 },
                data: labels.map((x, row) => [toNumber(x), item.values[row]]) })) };
    }

    const sideways = isSideways(data);
    // The value at the end of each bar, only where every one has room
    const told = !many && labels.length <= (sideways ? 40 : 12);
    const drawn = series.map((item, i) => {
        const color = hue(i);
        if (kind === 'line' || kind === 'area') {
            return { type: 'line', name: item.name, data: item.values, connectNulls: false, symbol: 'circle', symbolSize: 8, showSymbol: labels.length <= 12,
                lineStyle: { width: 2, color, cap: 'round', join: 'round' }, itemStyle: { color, borderColor: ink.surface, borderWidth: 2 },
                areaStyle: kind === 'area' ? { color, opacity: 0.1 } : undefined };
        }
        return { type: 'bar', name: item.name, data: item.values, stack: kind === 'stack' ? 'all' : undefined, barMaxWidth: 24, barGap: '10%', barCategoryGap: '35%',
            itemStyle: { color, borderRadius: kind === 'stack' ? 0 : sideways ? [0, 4, 4, 0] : [4, 4, 0, 0],
                ...(kind === 'stack' ? { borderColor: ink.surface, borderWidth: 1 } : {}) },
            label: { show: told, position: sideways ? 'right' : 'top', color: ink.text, fontSize: 11, fontFamily: ink.font,
                formatter: (p: { value: unknown }) => typeof p.value === 'number' ? readable(p.value, unit, true) : '' } };
    });
    return { ...base, tooltip: { ...base.tooltip, trigger: 'axis', axisPointer: kind === 'line' || kind === 'area'
        ? { type: 'line', lineStyle: { color: ink.muted, width: 1, type: 'solid' } } : { type: 'shadow', shadowStyle: { color: ink.muted, opacity: 0.08 } } },
    grid: sideways ? { ...grid, right: told ? 48 : 12 } : told ? { ...grid, top: 24 } : grid,
    xAxis: sideways ? numbers : names,
    yAxis: sideways ? { ...names, inverse: true, axisLabel: { ...names.axisLabel, width: Math.min(170, Math.round(width * 0.32)), overflow: 'truncate' } } : numbers, series: drawn };
}

/** Names and units come from a model and go into the tooltip's HTML. All that a formatter of a tooltip gives must pass here. */
const escape = (name: string) => name.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
