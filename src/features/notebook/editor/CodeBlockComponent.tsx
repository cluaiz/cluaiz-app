import React, { useState } from 'react';
import { NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import * as NotebookIcons from '../icons';
import hljs from 'highlight.js';
// Highlight colours come from ThemeProvider (Settings > Theme > Code blocks); a second global highlight.js
// stylesheet here used to override the chosen one.
import { Button } from '@cluaiz/ui/button';
const { Check, Copy } = NotebookIcons;

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(" ");

export const CodeBlockComponent = ({ node, updateAttributes, extension }: any) => {
    const [copied, setCopied] = useState(false);

    const textContent = node.textContent || '';
    let displayLanguage = node.attrs.language;
    
    if (!displayLanguage && textContent) {
        try {
            const detected = hljs.highlightAuto(textContent);
            displayLanguage = detected.language;
        } catch (e) {
            // ignore
        }
    }
    
    const finalLangName = displayLanguage || 'Code';
    const linesCount = textContent.split('\n').length;
    const lineNumbers = Array.from({ length: linesCount || 1 }, (_, i) => i + 1);

    const handleCopy = () => {
        navigator.clipboard.writeText(textContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <NodeViewWrapper className="relative group my-sm rounded-[var(--radius-lg)] overflow-hidden bg-[var(--code-bg,var(--bg-primary))] border border-[var(--border-color)] shadow-[var(--shadow-sm)] transition-all hover:shadow-[var(--shadow-md)]">
            {/* Header / Actions */}
            <div className="flex items-center justify-between px-lg py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
                <span className="text-xs font-bold tracking-widest text-neutral-400 uppercase select-none">
                    {finalLangName}
                </span>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleCopy}
                    className="h-6 w-6 rounded-[var(--radius-md)] hover:bg-neutral-700/50 hover:text-white text-neutral-400 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
                    title="Copy code"
                >
                    {copied ? <Check className="h-3 w-3 text-[var(--accent-color)]" /> : <Copy className="h-3 w-3" />}
                </Button>
            </div>
            
            {/* Code Content with Line Numbers */}
            <div className="flex items-stretch overflow-hidden bg-[var(--code-bg,var(--bg-primary))]">
                {/* Line Numbers Column */}
                <div className="flex flex-col text-right px-md py-md select-none border-r border-[var(--border-color)] text-[var(--code-fg,var(--text-muted))]/45 bg-[var(--code-bg,var(--bg-primary))] font-mono text-px-13 leading-[1.5rem]">
                    {lineNumbers.map((n) => (
                        <span key={n} className="inline-block">{n}</span>
                    ))}
                </div>

                {/* Actual Code content */}
                <pre className="m-0 py-md px-lg overflow-x-auto text-[var(--code-fg,var(--text-primary))] !bg-transparent custom-scrollbar !border-none font-mono text-px-13 leading-[1.5rem] flex-1">
                    <NodeViewContent as="code" className={cn(displayLanguage ? `language-${displayLanguage}` : '')} />
                </pre>
            </div>
        </NodeViewWrapper>
    );
};
