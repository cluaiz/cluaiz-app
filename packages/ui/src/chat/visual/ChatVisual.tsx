import React, { memo, useMemo, useRef } from 'react';
import { ChatChart } from './ChatChart';
import { MermaidDiagram } from '../../markdown/MermaidDiagram';
import { chartText, diagramText, type BlockKind } from './diagram';
import { chartKind, parseChart, parseStats, type Stat } from './parse';
import { useWritten } from './useWritten';

const Stats: React.FC<{ items: Stat[] }> = ({ items }) => (
    <dl data-chat-stats className="my-lg grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-sm">
        {items.map((item, i) => (
            <div key={i} className="min-w-0 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                <dt className="truncate text-xs text-[var(--text-secondary)]" title={item.label}>{item.label}</dt>
                <dd className="mt-xs break-words text-2xl font-semibold text-[var(--text-primary)]">{item.value}</dd>
                {item.note && <dd className="mt-xs text-xs text-[var(--text-muted)]">{item.note}</dd>}
            </div>
        ))}
    </dl>
);

/** Keeps the place of a visual that says nothing yet; not higher than any visual, so the text under it never jumps up */
const Waiting = () => <div role="status" aria-label="Drawing" className="my-lg h-16 animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] motion-reduce:animate-none" />;

/** An error in one visual shows its `fallback` and nothing else is lost; newer text is tried again. */
export class VisualBoundary extends React.Component<{ value: string; fallback: React.ReactNode; children: React.ReactNode }, { value: string; broken: boolean }> {
    state = { value: this.props.value, broken: false };
    static getDerivedStateFromError() { return { broken: true }; }
    static getDerivedStateFromProps({ value }: { value: string }, state: { value: string }) { return value === state.value ? null : { value, broken: false }; }
    render() { return this.state.broken ? this.props.fallback : this.props.children; }
}

export interface ChatVisualProps {
    /** From `blockKind` */
    kind: BlockKind;
    /** Language of the block; for some models it is the kind of the drawing */
    language: string;
    /** The text of the block, also while it is still being written */
    value: string;
    themeKey?: unknown;
    /** Shown when the text says no visual, so the answer is never lost; for example the plain code block */
    fallback: React.ReactNode;
}

/** Draws a chart, number cards or a diagram of an answer; grows with it while the model writes. */
export const ChatVisual = memo(function ChatVisual({ kind, language, value, themeKey, fallback }: ChatVisualProps) {
    const { text, done } = useWritten(value);
    const drawn = useRef(false);
    const chart = useMemo(() => kind === 'chart' ? parseChart(chartText(language, text)) : kind === 'diagram' ? parseChart(text) : null, [kind, language, text]);
    const stats = useMemo(() => kind === 'stats' ? parseStats(text) : [], [kind, text]);
    const diagram = useMemo(() => kind === 'diagram' ? diagramText(language, value) : '', [kind, language, value]);
    if (chart) return <ChatChart data={chart} themeKey={themeKey} />;
    if (stats.length) return <Stats items={stats} />;
    // Not yet: one line is an empty drawing, words still come, and a chart under the name of a diagram has no rows
    drawn.current ||= kind === 'diagram' && (done || (text === value && value.includes('\n') && !chartKind(value.trimStart().split(/[|\n]/, 1)[0])));
    if (drawn.current) return <MermaidDiagram content={diagram} themeKey={themeKey} fallback={fallback} />;
    return done ? <>{fallback}</> : <Waiting />;
}, (before, after) => before.kind === after.kind && before.language === after.language && before.value === after.value && before.themeKey === after.themeKey);
