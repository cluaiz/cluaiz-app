import { useArtifactItems } from '../../store/library/useArtifactItems';
import type { Glance } from './cardPreview';

/** What was read for a card: the address of a picture in memory, or what a text, a table or a page shows */
export interface Preview { picture?: string; glance?: Glance; failed?: boolean; /** The Engine could not be asked, also not after a while */ unread?: boolean }

const MOST = 200, MOST_BYTES = 60_000_000;
const kept = new Map<string, { found: Preview; size: number }>();
let bytes = 0, epoch = -1;

function drop(content: string): void {
    const one = kept.get(content);
    if (!one) return;
    kept.delete(content);
    bytes -= one.size;
    // A picture that is on the screen stays there: the browser has it already
    if (one.found.picture) URL.revokeObjectURL(one.found.picture);
}

/** Another Engine or another user: nothing of the one before stays */
function check(): void {
    const now = useArtifactItems.getState().epoch;
    if (now === epoch) return;
    for (const content of [...kept.keys()]) drop(content);
    epoch = now;
}

/** `content` names an entry with its version. */
export function keptPreview(content: string): Preview | undefined {
    check();
    return kept.get(content)?.found;
}

/** `from`: the epoch in which the reading began; what comes from an earlier one is not kept. */
export function keepPreview(content: string, found: Preview, size: number, from: number): void {
    check();
    if (from !== epoch) { if (found.picture) URL.revokeObjectURL(found.picture); return; }
    drop(content);
    kept.set(content, { found, size });
    bytes += size;
    for (const oldest of kept.keys()) {
        if (kept.size <= MOST && bytes <= MOST_BYTES || oldest === content) break;
        drop(oldest);
    }
}
