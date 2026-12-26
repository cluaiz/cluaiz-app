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

/** The attachments' addresses that hold the bytes of this file. A message keeps the content itself, and the Engine names it by its hash. */
async function addressesOf(file: SentFile, messages: readonly ChatMessage[]): Promise<Set<string>> {
    const found = new Set([file.ref!]);
    const inside = messages.flatMap(message => message.attachments ?? []).filter(({ name, previewUrl }) => name === file.name && previewUrl?.startsWith('data:'));
    for (const { previewUrl } of inside) {
        const bytes = new Uint8Array(await base64ToBlob(previewUrl!, typeOf(file)).arrayBuffer());
        if (`sha256:${await sha256(bytes)}` === file.ref) found.add(previewUrl!);
    }
    return found;
}

/** The attachment is this file, as the Engine lists it. Two screenshots in one message are both called image.png. */
const isFile = (file: SentFile, addresses?: ReadonlySet<string>) => ({ name, size = 0, type = '', previewUrl }: Attachment): boolean => name === file.name && (addresses ? !!previewUrl && addresses.has(previewUrl)
    : file.url ? previewUrl?.split(/[?#]/)[0] === file.url : Math.trunc(size) === file.size && (type.startsWith('data:') ? '' : type) === file.type);

/** The parts are what a model reads: a picture there has its address and no name. */
function without(message: ChatMessage, file: SentFile, addresses?: ReadonlySet<string>): ChatMessage {
    const is = isFile(file, addresses), gone = message.attachments?.filter(is) ?? [], stays = message.attachments?.filter(attachment => !is(attachment));
    if (!gone.length) return message;
    const urls = new Set(gone.map(({ previewUrl }) => previewUrl).filter(Boolean)), nameStays = stays?.some(({ name }) => name === file.name);
    return { ...message, attachments: stays, parts: message.parts?.filter(part => {
        const held = part.type === 'file_url' ? part.file_url : part.type === 'image_url' ? part.image_url : undefined;
        return !held || !(urls.has(held.url) || (!nameStays && held.name === file.name));
    }) };
}

/** Takes a sent file out of the messages it was sent with. Reads only those chats, and writes only those messages. */
export async function removeSent(file: SentFile, usages: readonly AssetUsage[]): Promise<void> {
    for (const chatId of new Set(usages.map(usage => usage.sessionId))) {
        const ids = new Set(usages.filter(usage => usage.sessionId === chatId).map(usage => usage.messageId));
        const loaded = useChatStore.getState().sessions[chatId]?.messages ?? [];
        const all = [...ids].every(id => loaded.some(message => message.id === id)) ? loaded : await chatStorageManager.loadSessionMessages(chatId);
        const addresses = file.ref ? await addressesOf(file, [...all, ...loaded].filter(message => ids.has(message.id))) : undefined;
        const changed = all.filter(message => ids.has(message.id)).flatMap(message => { const left = without(message, file, addresses); return left === message ? [] : [left]; });
        if (!changed.length) continue;
        await chatStorageManager.saveMessages(chatId, changed);
        const now = new Map(changed.map(message => [message.id, message]));
        useChatStore.setState(state => {
            const chat = state.sessions[chatId];
            return chat?.messages.length ? { sessions: { ...state.sessions, [chatId]: { ...chat, messages: chat.messages.map(message => now.has(message.id) ? without(message, file, addresses) : message) } } } : state;
        });
    }
}
