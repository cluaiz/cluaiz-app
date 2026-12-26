import { createContext, useContext } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Check } from '@cluaiz/ui/icon/lucide';
import { CopyButton } from '../../shared/CopyButton';
import type { DraftPlace } from './aiHelp.ts';

export interface DraftView {
    /** Whom the reply is for */
    name: string;
    /** The answer is still being written */
    writing: boolean;
    placeOf(text: string): DraftPlace | null;
    onUse(text: string): void;
}
export const DraftViews = createContext<DraftView | null>(null);

const PLACE: Record<DraftPlace, string> = { box: 'In the reply box', waits: 'Waits until you take over', offered: 'Waits at the reply box' };

/** A reply that the AI wrote, as the visitor would read it */
function DraftCard({ text }: { text: string }) {
    const view = useContext(DraftViews);
    if (!view) return null;
    const place = view.placeOf(text);
    return <section aria-label={`Draft for ${view.name}`} data-draft className="my-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm font-sans">
        <h4 className="m-0 truncate text-xs font-semibold text-[var(--text-secondary)]">Draft for <span dir="auto">{view.name}</span></h4>
        <p dir="auto" className="m-0 select-text whitespace-pre-wrap py-xs text-base leading-relaxed text-[var(--text-primary)] [overflow-wrap:anywhere]">{text.trim()}</p>
        {!view.writing && <div className="flex min-h-[var(--control-h-sm)] flex-wrap items-center justify-between gap-xs">
            {place ? <span role="status" className="flex items-center gap-xs text-xs text-[var(--text-secondary)]">{place === 'box' && <Check size={14} aria-hidden="true" />}{PLACE[place]}</span>
                : <Button size="sm" variant="outline" title="Puts this into the reply box. Nothing is sent." onClick={() => view.onUse(text.trim())}>Use as reply</Button>}
            <CopyButton text={text.trim()} what="draft" /></div>}
    </section>;
}

/** For `OwnBlocks`: only a block that is marked as a reply; other code stays code */
export const DRAFT_BLOCK = { reply: (text: string) => <DraftCard text={text} /> };
