/** A quarter, half or the whole of a row */
export type CardGridSize = 'small' | 'half' | 'full';
/** Where a carried card lands: beside the card `over`, and its new `index` in the list */
export interface CardPlace { over: number; after: boolean; index: number }
interface Box { left: number; top: number; right: number; bottom: number }

/** The same cards with one of them at another place. A place outside the list is its end. */
export function moveCard<Item extends { id: string }>(items: readonly Item[], id: string, index: number): Item[] {
    const card = items.find(item => item.id === id), others = items.filter(item => item.id !== id);
    if (!card) return [...items];
    others.splice(Math.min(others.length, Math.max(0, index)), 0, card);
    return others;
}

/**
 * The place under the pointer, or null where nothing would change. A card that fills its row is passed at half of its height, the others at
 * half of their width. Between two cards the nearest one counts.
 */
export function cardPlaceAt(boxes: readonly Box[], wide: readonly boolean[], x: number, y: number, from: number): CardPlace | null {
    let over = -1, least = Infinity;
    boxes.forEach(({ left, top, right, bottom }, at) => {
        const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
        if (away < least) { least = away; over = at; }
    });
    if (over < 0 || over === from) return null;
    const { left, top, right, bottom } = boxes[over], after = wide[over] ? y > (top + bottom) / 2 : x > (left + right) / 2;
    const slot = over + Number(after), index = slot > from ? slot - 1 : slot;
    return index === from ? null : { over, after, index };
}
