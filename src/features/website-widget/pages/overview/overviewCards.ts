import type { CardGridSize } from '@cluaiz/ui/display';
import { blockTitle, makeBlock, readReport, type Block, type Span } from '../reports/reportShape.ts';

/** A card is a short list to work from, or a block as reports have it */
export const LISTS = { waiting: 'Waiting for a person', follow_ups: 'Follow-ups due', latest_chats: 'Latest chats', latest_leads: 'Latest leads' } as const;
export type ListId = keyof typeof LISTS;
export type OverviewCard = { id: string; size: CardGridSize; list: ListId } | { id: string; size: CardGridSize; block: Block };
export interface Layout { span: Span; cards: OverviewCard[] }

export const listCard = (list: ListId): OverviewCard => ({ id: `list-${list}`, size: 'half', list });
export const blockCard = (block: Block): OverviewCard => ({ id: block.id, size: block.size, block });
export const cardLabel = (card: OverviewCard): string => ('list' in card ? LISTS[card.list] : blockTitle(card.block));

/** The work of today stands first, then what happened, then how it goes over time */
export function usualLayout(): Layout {
    const block = (...asked: Parameters<typeof makeBlock>): OverviewCard => blockCard(makeBlock(...asked));
    return { span: { kind: 'days', days: 7 }, cards: [
        block('waiting_now'), block('unread'), block('follow_ups'), block('new_today'), listCard('waiting'), listCard('follow_ups'),
        block('visitors'), block('chats'), block('leads'), block('won'), block('chats', 'time', { compare: true }), block('open_now'), block('answered_by'), block('way'),
        listCard('latest_chats'), listCard('latest_leads'), block('unanswered', 'question', { form: 'table' }), block('chats', 'hour'),
    ] };
}

const isFields = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object';
const isList = (value: unknown): value is ListId => typeof value === 'string' && Object.keys(LISTS).includes(value);
/** What was kept, without the cards that cannot be read. Nothing kept, or nothing readable: the usual cards. A page that somebody emptied stays empty. */
export function readLayout(text: string | null): Layout {
    let kept: unknown;
    try { kept = text === null ? null : JSON.parse(text); } catch { kept = null; }
    if (!isFields(kept) || !Array.isArray(kept.cards)) return usualLayout();
    const seen = new Set<string>(), cards = kept.cards.flatMap((one: unknown): OverviewCard[] => {
        if (!isFields(one)) return [];
        if ('list' in one) return isList(one.list) ? [{ ...listCard(one.list), size: one.size === 'small' || one.size === 'full' ? one.size : 'half' }] : [];
        return (readReport({ blocks: [one.block] }).report?.blocks ?? []).map(blockCard);
    }).filter(card => !seen.has(card.id) && seen.add(card.id));
    return { span: readReport({ span: kept.span, blocks: [] }).report?.span ?? { kind: 'days', days: 7 }, cards };
}
export const writeLayout = ({ span, cards }: Layout): string => JSON.stringify({ version: 1, span, cards });
