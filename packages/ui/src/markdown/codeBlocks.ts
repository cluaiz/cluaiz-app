import type { ReactNode } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export interface FoundCodeBlock {
    language: string;
    value: string;
    /** Where it begins in the text, counted from 1 */
    line: number;
    /** False: the text ends inside it */
    closed: boolean;
}

/** Language and text of the code block that a `pre` element of react-markdown holds. */
export function readPre(node: any): { language: string; value: string } | null {
    const code = node?.children?.[0];
    if (code?.tagName !== 'code') return null;
    const classes = ([] as string[]).concat(code.properties?.className ?? []).join(' ');
    return {
        language: /language-([^\s]+)/.exec(classes)?.[1] ?? '',
        value: (code.children ?? []).map((child: any) => child.value ?? '').join('').replace(/\n$/, ''),
    };
}

const Pre = () => null;

/** The code blocks of a text, read by the same parser that draws them. */
export function codeBlocks(text: string): FoundCodeBlock[] {
    const lines = text.split('\n'), found: FoundCodeBlock[] = [];
    const walk = (element: ReactNode): void => {
        if (Array.isArray(element)) return element.forEach(walk);
        const { type, props } = (element ?? {}) as { type?: unknown; props?: { node?: any; children?: ReactNode } };
        if (!props) return;
        const block = type === Pre ? readPre(props.node) : null;
        if (!block) return walk(props.children);
        const { start, end } = props.node.position;
        found.push({ ...block, line: start.line, closed: end.line > start.line && /^[\s>]*(?:`{3,}|~{3,})\s*$/.test(lines[end.line - 1] ?? '') });
    };
    walk(Markdown({ children: text, remarkPlugins: [remarkGfm], components: { pre: Pre } }));
    return found;
}
