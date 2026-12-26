import { chatRecordsApi, type SentFile } from '../../api/engine/chat/chatHistory.api';
import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { useChatStore } from '../../store/chat/useChatStore';
import type { ChatMessage } from '../../store/chat/types';
import { sha256 } from '../../extensions/packages/admission';
import { base64ToBlob } from '../../utils/mimeSniffer';
import type { AssetUsage, LibraryAsset } from './types';

const typeOf = (file: SentFile) => file.type || 'application/octet-stream';

/** The address of a blob with the picture. Who asks frees it. */
export async function sentPicture(file: SentFile): Promise<string> {
    const { base64 } = await chatRecordsApi.getBlob(file.session_id, file.ref!);
    return URL.createObjectURL(base64ToBlob(base64, typeOf(file)));
}

/** The asset with its content, for the preview and the download. Null: the content is only inside the message. */
export async function sentContent(asset: LibraryAsset): Promise<LibraryAsset | null> {
    const { file } = asset;
    if (file?.ref) return { ...asset, previewUrl: `data:${typeOf(file)};base64,${(await chatRecordsApi.getBlob(file.session_id, file.ref)).base64}` };
    return file?.url ? { ...asset, previewUrl: file.url } : null;
}

type Attachment = NonNullable<ChatMessage['attachments']>[number];
type Part = NonNullable<ChatMessage['parts']>[number];

/** What a part holds for the model: a file, a picture, sound or a video, with its address. */
const heldBy = (part: Part): { url?: string; name?: string } | undefined => /^(file|image|audio|video)_url$/.test(part.type) ? part[part.type] : undefined;

/** Where the content of each attachment is. Sound and video from the computer have no lasting address of their own, only their part, and it
 *  has no name: as the Engine does, the parts of a kind are taken in order when there is one for each. */
function addressesIn({ attachments = [], parts = [] }: ChatMessage): (string | undefined)[] {
    const found = attachments.map(({ previewUrl }) => previewUrl?.startsWith('blob:') ? undefined : previewUrl);
    for (const kind of ['audio', 'video']) {
        const without = attachments.flatMap(({ type }, at) => type?.startsWith(kind) && !found[at] ? [at] : []);
        const urls = parts.filter(part => part.type === `${kind}_url`).map(part => heldBy(part)?.url).filter(url => !found.includes(url));
        if (urls.length === without.length) without.forEach((at, place) => { found[at] = urls[place]; });
    }
    return found;
}

/** The addresses that hold the bytes of this file. A message keeps the content itself, and the Engine names it by its hash. */
async function addressesOf(file: SentFile, messages: readonly ChatMessage[]): Promise<Set<string>> {
    const found = new Set([file.ref!]);
    const inside = messages.flatMap(message => addressesIn(message).filter((address, at) => message.attachments![at].name === file.name && address?.startsWith('data:')));
    for (const address of inside) {
        const bytes = new Uint8Array(await base64ToBlob(address!, typeOf(file)).arrayBuffer());
        if (`sha256:${await sha256(bytes)}` === file.ref) found.add(address!);
    }
    return found;
}

/** The attachment is this file, as the Engine lists it. Two screenshots in one message are both called image.png. */
const isFile = (file: SentFile, { name, size = 0, type = '' }: Attachment, address?: string, addresses?: ReadonlySet<string>): boolean => name === file.name && (addresses ? !!address && addresses.has(address)
    : file.url ? address?.split(/[?#]/)[0] === file.url : Math.trunc(size) === file.size && (type.startsWith('data:') ? '' : type) === file.type);

/** The parts are what a model reads: a picture, sound or video there has its address and no name. */
function without(message: ChatMessage, file: SentFile, addresses?: ReadonlySet<string>): ChatMessage {
    const places = addressesIn(message), gone = (message.attachments ?? []).map((attachment, at) => isFile(file, attachment, places[at], addresses));
    if (!gone.includes(true)) return message;
    const stays = message.attachments!.filter((_, at) => !gone[at]), urls = new Set(places.filter((address, at) => gone[at] && address)), nameStays = stays.some(({ name }) => name === file.name);
    return { ...message, attachments: stays, parts: message.parts?.filter(part => {
        const held = heldBy(part);
        return !held || !(urls.has(held.url) || (!nameStays && held.name === file.name));
    }) };
}

/** Takes a sent file out of the messages it was sent with. Reads only those chats, and writes only those messages. Throws when a message
 *  still has a file of this name that is not known as this one: nothing may be called removed that is still there. */
export async function removeSent(file: SentFile, usages: readonly AssetUsage[]): Promise<void> {
    let unknown = false;
    for (const chatId of new Set(usages.map(usage => usage.sessionId))) {
        const ids = new Set(usages.filter(usage => usage.sessionId === chatId).map(usage => usage.messageId));
        const loaded = useChatStore.getState().sessions[chatId]?.messages ?? [];
        const all = [...ids].every(id => loaded.some(message => message.id === id)) ? loaded : await chatStorageManager.loadSessionMessages(chatId);
        const addresses = file.ref ? await addressesOf(file, [...all, ...loaded].filter(message => ids.has(message.id))) : undefined;
        const sent = all.filter(message => ids.has(message.id)), changed = sent.flatMap(message => { const left = without(message, file, addresses); return left === message ? [] : [left]; });
        if (!changed.length) { unknown ||= sent.some(message => message.attachments?.some(({ name }) => name === file.name)); continue; }
        await chatStorageManager.saveMessages(chatId, changed);
        const now = new Map(changed.map(message => [message.id, message]));
        useChatStore.setState(state => {
            const chat = state.sessions[chatId];
            return chat?.messages.length ? { sessions: { ...state.sessions, [chatId]: { ...chat, messages: chat.messages.map(message => now.has(message.id) ? without(message, file, addresses) : message) } } } : state;
        });
    }
    if (unknown) throw new Error('This file could not be found in its message. Nothing was removed there.');
}
