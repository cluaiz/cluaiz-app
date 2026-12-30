import { VisualBlock } from './VisualBlock';
import React, { useEffect, useId, useRef, useState } from 'react';
import { CodeBlock } from './CodeBlock';
import { diagramText } from '../chat/visual/diagram';

/** Branches of a mind map and a timeline, drawn half into the ground so that the text on them stays readable */
const BRANCHES = ['#257de0', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

/** Resolve browser CSS Color 4 tokens before passing them to Mermaid's color parser. */
function themeColors() {
    const probe = document.createElement('span'), canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Theme color conversion is unavailable');
    probe.style.cssText = 'position:fixed;visibility:hidden;width:0;height:0';
    document.documentElement.appendChild(probe);
    const color = (name: string) => {
        probe.style.color = 'var(' + name + ')';
        return getComputedStyle(probe).color;
    };
    try {
        const background = color('--bg-primary');
        const hex = (name: string) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = background; context.fillRect(0, 0, 1, 1);
            context.fillStyle = color(name); context.fillRect(0, 0, 1, 1);
            const rgba = context.getImageData(0, 0, 1, 1).data;
            return '#' + [...rgba.slice(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('');
        };
        const ground = hex('--bg-primary'), text = hex('--text-primary');
        const part = (color: string, at: number) => parseInt(color.slice(at, at + 2), 16);
        const branch = (color: string) => '#' + [1, 3, 5].map(at => Math.round((part(color, at) + part(ground, at)) / 2).toString(16).padStart(2, '0')).join('');
        const branches = Object.fromEntries(Array.from({ length: 12 }, (_, i) => {
            const color = branch(BRANCHES[i % BRANCHES.length]);
            return [['cScale' + i, color], ['cScaleLabel' + i, text], ['cScaleInv' + i, color], ['cScalePeer' + i, color]];
        }).flat());
        const slices = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['pie' + (i + 1), branch(BRANCHES[i % BRANCHES.length])]));
        const commits = Object.fromEntries(BRANCHES.flatMap((color, i) => [['git' + i, branch(color)], ['gitBranchLabel' + i, text]]));
        const box = hex('--bg-secondary'), border = hex('--border-color'), [blue, , , , , , , red] = BRANCHES.map(branch);
        return { ...branches, ...slices, ...commits, darkMode: part(ground, 1) + part(ground, 3) + part(ground, 5) < 384,
            pieOpacity: '1', pieStrokeColor: ground, pieOuterStrokeColor: ground, pieSectionTextColor: text, pieTitleTextColor: text, pieLegendTextColor: text,
            taskBkgColor: branch(BRANCHES[2]), taskBorderColor: border, activeTaskBkgColor: blue, activeTaskBorderColor: border, doneTaskBkgColor: border, doneTaskBorderColor: border,
            critBkgColor: red, critBorderColor: border, taskTextColor: text, taskTextLightColor: text, taskTextDarkColor: text, taskTextOutsideColor: text,
            sectionBkgColor: box, sectionBkgColor2: box, altSectionBkgColor: ground, gridColor: border, todayLineColor: red, rowOdd: ground, rowEven: box,
            primaryColor: box, primaryTextColor: text, primaryBorderColor: border, lineColor: hex('--text-muted'), background: ground };
    } finally { probe.remove(); }
}

/** One drawing takes tens of milliseconds, so a diagram that is being written is drawn when its text rests this long */
const REST_MS = 400;
/** A text that is still no diagram after this long is not being written any more */
const DONE_MS = 1500;

export interface MermaidDiagramProps {
    content: string;
    /** Any value that changes when the theme changes; the diagram re-renders with the new CSS colours. */
    themeKey?: unknown;
    /** Shown for a text that is no diagram. Default: the text as a code block. */
    fallback?: React.ReactNode;
}

/** Shared Markdown/API/graph Mermaid renderer. Only one library/configuration owner. */
export function MermaidDiagram({ content, themeKey, fallback }: MermaidDiagramProps) {
    const id = 'mermaid-' + useId().replace(/[^a-z0-9_-]/gi, '');
    const [result, setResult] = useState<{ svg?: string; failed?: boolean }>({});
    const drawn = useRef({ content: '', count: 0 });
    useEffect(() => {
        let active = true, failed: ReturnType<typeof setTimeout> | undefined;
        const since = performance.now(), grows = drawn.current.count > 0 && drawn.current.content !== content;
        const { count } = drawn.current = { content, count: drawn.current.count + 1 };
        // The last drawing stays until the next one is ready
        const start = setTimeout(async () => {
            try {
                const { default: mermaid } = await import('mermaid');
                if (!active) return;
                // HTML foreignObject labels mismeasure their nowrap width at fractional
                // browser zoom. SVG text wraps before layout and grows the owning node.
                mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', htmlLabels: false,
                    suppressErrorRendering: true, themeVariables: themeColors() });
                // Mermaid itself loads the addresses in a text, also with `strict`, so no text goes to it uncleaned.
                // It removes an element with the same id first, which would be the drawing on the page
                const { svg } = await mermaid.render(`${id}-${count}`, diagramText('mermaid', content));
                if (active) setResult({ svg });
            } catch {
                failed = setTimeout(() => { if (active) setResult({ failed: true }); },
                    Math.max(0, since + DONE_MS - performance.now()));
            }
        }, grows ? REST_MS : 0);
        return () => { active = false; clearTimeout(start); clearTimeout(failed); };
    }, [content, id, themeKey]);
    if (result.failed) return <>{fallback ?? <CodeBlock language="mermaid" value={content} />}</>;
    return <figure className="my-lg max-w-full overflow-auto" data-mermaid-diagram>
        {result.svg ? <VisualBlock name="diagram"><div className="[&_svg]:mx-auto" role="img" aria-label="Mermaid diagram" dangerouslySetInnerHTML={{ __html: result.svg }} /></VisualBlock>
            : <div role="status" aria-label="Drawing the diagram" className="h-16 animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] motion-reduce:animate-none" />}
    </figure>;
}
