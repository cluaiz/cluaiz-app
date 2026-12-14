import type { ChatMessage } from '../../../store/chat/types';

/** What a message holds, for the search filters */
export type MessageKind = 'image' | 'document' | 'code' | 'media';

const isImage = (type = '', name = '') => type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
const isMedia = (type = '', name = '') => type.startsWith('audio/') || type.startsWith('video/') || /\.(mp3|wav|ogg|m4a|mp4|webm|mov)$/i.test(name);

export function messageKinds(message: ChatMessage): Set<MessageKind> {
    const kinds = new Set<MessageKind>();
    for (const file of message.attachments ?? []) {
        kinds.add(isImage(file.type, file.name) ? 'image' : isMedia(file.type, file.name) ? 'media' : 'document');
    }
    for (const part of message.parts ?? []) {
        if (part.type === 'image_url') kinds.add('image');
        else if (part.type === 'input_audio' || part.type === 'video_url') kinds.add('media');
        else if (part.type === 'file_url' || part.type === 'file') kinds.add('document');
    }
    if (/```/.test(message.text)) kinds.add('code');
    return kinds;
}

export { chatFileName, chatToJson, chatToMarkdown } from '@cluaiz/ui/chat';
