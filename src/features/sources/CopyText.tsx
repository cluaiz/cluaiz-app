import { MarkdownRenderer } from '@cluaiz/ui/markdown';

const plain = (content: string) => <pre className="whitespace-pre-wrap font-mono text-sm">{content}</pre>;

/** The text of a page copy. It is a website's text: no HTML, no pictures loaded from it and no diagrams drawn from it, and its links lead to the website */
export const CopyText = ({ url, text }: { url: string; text: string }) => <MarkdownRenderer content={text} renderMermaid={plain} baseUrl={url}
    renderImage={({ alt }) => alt ? <span className="text-[var(--text-secondary)]">{alt}</span> : null} />;
