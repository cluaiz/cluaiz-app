import { CepError } from '../../api/client/cep';
import { artifactsApi, type ArtifactItem } from '../../api/engine/artifacts/artifacts.api';
import { chatRecordsApi, isChat } from '../../api/engine/chat/chatHistory.api';
import { useArtifactItems } from '../../store/library/useArtifactItems';
import { inTurn } from './cardPreview';

/** What made an item whose chat is not in the list of chats. `gone`: that chat was deleted; `none`: the item names no chat */
export type Maker = { kind: 'chat' | 'automation'; id: string; title: string } | { kind: 'gone' | 'none' };

const kept = new Map<string, Promise<unknown>>();
let keptFor = -1;

/** One question for the same thing, also when its row is drawn again. One that got no answer is asked again the next time. */
function once<T>(name: string, ask: () => Promise<T>): Promise<T> {
    const { epoch } = useArtifactItems.getState();
    if (epoch !== keptFor) { kept.clear(); keptFor = epoch; }
    const known = kept.get(name) as Promise<T> | undefined;
    if (known) return known;
    const asked = inTurn(ask) as Promise<T>;
    kept.set(name, asked);
    asked.catch(() => { if (kept.get(name) === asked) kept.delete(name); });
    return asked;
}

/** Where the file of an item is. The list does not say it, so it is asked for each item that is on the screen. Empty: the Engine
 *  is on another computer, or the user is not its owner. */
export const pathOf = ({ id, version }: ArtifactItem): Promise<string> => once(`path\n${id}\n${version}`, async () => (await artifactsApi.describe(id)).path ?? '');

/** What made an item, for one whose chat the App does not list: the session of an automation, or a chat that was deleted. */
export function makerOf({ session_id }: ArtifactItem): Promise<Maker> {
    if (!session_id) return Promise.resolve({ kind: 'none' });
    return once(`maker\n${session_id}`, async () => {
        try {
            const { id, title, kind } = await chatRecordsApi.header(session_id);
            return isChat({ kind } as Parameters<typeof isChat>[0]) ? { kind: 'chat', id, title: title || 'Untitled Chat' } : { kind: 'automation', id, title: title || '' };
        } catch (error) {
            if (error instanceof CepError && (error.data as { type?: string } | undefined)?.type === 'session_not_found') return { kind: 'gone' };
            throw error;
        }
    });
}
