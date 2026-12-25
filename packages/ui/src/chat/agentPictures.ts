/** What the faces are put together from: a colour of the wheel, the head, what is on top of it, the eyes and the mouth. */
export const FACE = { hues: 12, heads: 4, tops: 4, eyes: 3, mouths: 3 };
/** A colour and a head tell two faces apart at a small size; so many pairs there are. */
const PAIRS = FACE.hues * FACE.heads, ALL = PAIRS * FACE.tops * FACE.eyes * FACE.mouths;

/** Always the same number for the same name. */
function nameNumber(name: string): number {
    let hash = 2166136261;
    for (const char of name.trim().toLowerCase()) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
    // Short names differ little in the last bits; this spreads them
    hash ^= hash >>> 15; hash = Math.imul(hash, 2246822507); hash ^= hash >>> 13;
    return hash >>> 0;
}

/** The value from `first` on, round once, that is used least. */
const least = (first: number, count: number, used: number[]): number => {
    const times = Array.from({ length: count }, (_, value) => used.filter(item => item === value).length), few = Math.min(...times);
    for (let step = 0; step < count; step++) if (times[(first + step) % count] === few) return (first + step) % count;
    return first;
};

/**
 * The face for a name, as a number: its own, with the next free colour, and then the next free head, when other agents of the
 * chat have them. `taken` are the faces of the others.
 */
export function pickPicture(name: string, taken: number[] = []): number {
    const own = nameNumber(name) % ALL, hue = least(own % FACE.hues, FACE.hues, taken.map(face => face % FACE.hues));
    const head = least(Math.floor(own / FACE.hues) % FACE.heads, FACE.heads, taken.filter(face => face % FACE.hues === hue).map(face => Math.floor(face / FACE.hues) % FACE.heads));
    return own - own % PAIRS + head * FACE.hues + hue;
}

/** The parts of a face. `hue` in degrees; the others count from 0. */
export function pictureOf(face: number): { hue: number; head: number; top: number; eyes: number; mouth: number } {
    let rest = Math.abs(Math.trunc(face)) || 0;
    const part = (count: number) => { const value = rest % count; rest = Math.floor(rest / count); return value; };
    return { hue: part(FACE.hues) * 360 / FACE.hues, head: part(FACE.heads), top: part(FACE.tops), eyes: part(FACE.eyes), mouth: part(FACE.mouths) };
}

/** The letters of a name, for a place without a picture: the first of the name, and the first of its last word or its number, in any script. */
export function initials(name: string): string {
    const words = name.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [], first = (word = '') => word.match(/^(\p{N}{1,2}|\p{L}\p{M}*)/u)?.[0] ?? '';
    return (words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0]) || 'A').toLocaleUpperCase();
}
