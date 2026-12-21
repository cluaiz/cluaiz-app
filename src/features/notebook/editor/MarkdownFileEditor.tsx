import { useMemo, useRef, useState } from 'react';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { BrainEditor } from './NotebookRichEditor';
import { frontMatterFields, joinFrontMatter, setFrontMatterField, splitFrontMatter } from './frontMatter';

const TRIGGERS = [
    { value: 'always_on', label: 'In every chat' },
    { value: 'model_decision', label: 'When the AI finds it fits' },
    { value: 'glob', label: 'For files that match globs' },
    { value: 'manual', label: 'Only when named' },
];
/** Letters and digits only: what must be the same after Markdown went through the page editor */
const words = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * A Markdown file in the Work page editor ("/" for blocks, a bubble for marks), with its front matter as fields on
 * top and a Text view of the raw file. A file the page editor cannot keep word for word (comments, raw HTML) opens
 * and stays in Text. The parent owns the text; a change from outside (the AI wrote the file) reloads the page.
 */
export function MarkdownFileEditor({ text, onChange, name }: { text: string; onChange: (text: string) => void; name: string }) {
    const [mode, setMode] = useState<'page' | 'text'>('page');
    const [unsafe, setUnsafe] = useState(false);
    const crlf = text.includes('\r\n');
    const { front, body } = splitFrontMatter(text.replace(/\r\n/g, '\n'));
    /** The last text this editor gave out; any other text came from outside */
    const own = useRef(text);
    const version = useRef(0);
    if (text !== own.current) { own.current = text; version.current += 1; }
    const page = `${mode}:${version.current}`;
    const start = useMemo(() => body, [page]); // eslint-disable-line react-hooks/exhaustive-deps
    const latest = useRef(front);
    latest.current = front;
    const give = (next: string) => { const out = crlf ? next.replace(/\n/g, '\r\n') : next; own.current = out; onChange(out); };
    const fields = front === null ? [] : frontMatterFields(front);
    const shown = fields.some(field => field.key === 'trigger' && field.value === 'glob') && !/^globs?:/m.test(front ?? '') ? [...fields, { key: 'globs', value: '' }] : fields;
    const setField = (key: string, value: string) => give(joinFrontMatter(setFrontMatterField(front ?? '', key, value), body));

    return <div className="space-y-md" data-markdown-editor={mode}>
        <div className="flex items-center justify-end gap-sm">
            {unsafe && <p className="text-sm text-[var(--text-muted)]">This file has parts the page view cannot keep, so it opens as text.</p>}
            <Tabs<'page' | 'text'> variant="segment" size="sm" aria-label="View" value={mode} onChange={setMode} overflow={false}
                items={[{ id: 'page', label: 'Page', disabled: unsafe }, { id: 'text', label: 'Text' }]} />
        </div>
        {mode === 'text'
            ? <TextArea aria-label={`${name} text`} value={text.replace(/\r\n/g, '\n')} onChange={event => give(event.target.value)} spellCheck={false}
                className="min-h-[60vh] w-full resize-y font-mono text-base leading-relaxed" />
            : <>
                {shown.length > 0 && <dl className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-sm border-b border-[var(--border-color)] pb-md">
                    {shown.map(({ key, value }) => <div key={key} className="contents">
                        <dt className="truncate text-sm text-[var(--text-muted)]">{key}</dt>
                        <dd>{key === 'trigger'
                            ? <Dropdown size="sm" aria-label={key} value={value} options={TRIGGERS} onChange={next => setField(key, next)} />
                            : <Input sizeVariant="sm" aria-label={key} value={value} onChange={event => setField(key, event.target.value)} />}</dd>
                    </div>)}
                </dl>}
                <BrainEditor key={page} markdown={start} className="pb-2xl" onMarkdown={(markdown, edited) => {
                    if (edited) { give(joinFrontMatter(latest.current, `${markdown}\n`)); return; }
                    if (words(markdown) !== words(start)) { setUnsafe(true); setMode('text'); }
                }} />
            </>}
    </div>;
}
