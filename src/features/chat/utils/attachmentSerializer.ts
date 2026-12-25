import type { StagedAttachment } from '@cluaiz/ui/chat';
import type { ChatMessagePart } from '../../../api/engine/chat/chat.types';
import { cloudAttachmentKind } from './cloudAttachments';
import { getFileExtension } from '../../../utils/filePath';
import { getMimeFromExt } from '../../../utils/mimeSniffer';
import { encodeTextDataUri, formatSnippetPart } from './pastedSnippet';

/**
 * Converts a File or Blob into a Base64 Data URI (e.g. data:image/png;base64,...).
 */
export async function fileToDataUri(file: File | Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
    });
}

export interface SerializedAttachmentsResult {
    parts: ChatMessagePart[];
    hasMultimodal: boolean;
    summary: string;
    attachmentsMeta: Array<{ name: string; size?: number; type?: string; previewUrl?: string; seconds?: number; note?: string }>;
}

/**
 * Serializes staged attachments and prompt text into standard polymorphic ChatMessagePart array.
 * Supports:
 * - Images (PNG, JPG, WEBP, GIF) -> { type: 'image_url', image_url: { url: DataURI } }
 * - Documents (PDF, Word, Code, Text) -> { type: 'file_url', file_url: { url: DataURI, name } }
 * - Videos -> { type: 'video_url', video_url: { url: DataURI } }
 * - Audio -> { type: 'audio_url', audio_url: { url: DataURI } }, retaining its MIME type
 * - Pasted Code / Text Snippets -> { type: 'text', text: formattedCodeBlock }
 * - User Prompt Text -> { type: 'text', text: userPrompt }
 */
export async function serializeStagedAttachments(
    attachments: StagedAttachment[],
    userPrompt: string
): Promise<SerializedAttachmentsResult> {
    const parts: ChatMessagePart[] = [];
    let hasMultimodal = false;
    const summaryNames: string[] = [];

    const attachmentsMeta: Array<{ name: string; size?: number; type?: string; previewUrl?: string }> = [];

    // 1. Process attachments
    for (const att of attachments) {
        summaryNames.push(att.name);

        // Pasted Code Snippet: keep a UTF-8 data URI so sent cards & Library previews stay readable after reload
        if (att.isPastedText && att.pastedContent !== undefined) {
            parts.push({
                type: 'text',
                text: formatSnippetPart(att.name, att.pastedContent)
            });
            attachmentsMeta.push({
                name: att.name,
                size: att.size,
                type: 'text/plain',
                previewUrl: att.previewUrl || encodeTextDataUri(att.pastedContent)
            });
            continue;
        }

        // File object available
        if (att.file instanceof File || att.file instanceof Blob) {
            try {
                const originalType = att.type?.toLowerCase() || att.file.type?.toLowerCase() || '';
                const kind = cloudAttachmentKind(att.name, originalType);
                const generic = !originalType || originalType === 'application/octet-stream';
                const extension = getFileExtension(att.name);
                const mime = generic && kind !== 'text'
                    ? extension === 'avi' ? 'video/x-msvideo' : getMimeFromExt(extension)
                    : originalType;
                const file = mime && mime !== att.file.type ? att.file.slice(0, att.file.size, mime) : att.file;
                const dataUri = await fileToDataUri(file);

                if (mime.startsWith('image/')) {
                    hasMultimodal = true;
                    parts.push({
                        type: 'image_url',
                        image_url: {
                            url: dataUri,
                            detail: 'auto'
                        }
                    });
                    attachmentsMeta.push({
                        name: att.name,
                        size: att.size,
                        type: att.type || mime,
                        previewUrl: dataUri
                    });
                } else if (mime.startsWith('video/')) {
                    hasMultimodal = true;
                    parts.push({
                        type: 'video_url',
                        video_url: {
                            url: dataUri
                        }
                    });
                    attachmentsMeta.push({
                        name: att.name,
                        size: att.size,
                        type: att.type || mime,
                        previewUrl: att.previewUrl
                    });
                } else if (mime.startsWith('audio/')) {
                    hasMultimodal = true;
                    parts.push({
                        type: 'audio_url',
                        audio_url: { url: dataUri }
                    });
                    attachmentsMeta.push({
                        name: att.name,
                        size: att.size,
                        type: att.type || mime
                    });
                } else {
                    // Documents: PDF, DOCX, TXT, JSON, etc.
                    hasMultimodal = true;
                    parts.push({
                        type: 'file_url',
                        file_url: {
                            url: dataUri,
                            name: att.name,
                            detail: 'full'
                        }
                    });
                    attachmentsMeta.push({
                        name: att.name,
                        size: att.size,
                        type: att.type || mime,
                        previewUrl: dataUri
                    });
                }
            } catch (err) {
                console.error(`[attachmentSerializer] Failed to convert ${att.name} to Data URI:`, err);
                attachmentsMeta.push({
                    name: att.name,
                    size: att.size,
                    type: att.type
                });
            }
        }
    }

    // 2. Append User Prompt Text
    const trimmedPrompt = userPrompt.trim();
    if (trimmedPrompt) {
        parts.push({
            type: 'text',
            text: trimmedPrompt
        });
    }

    return {
        parts,
        hasMultimodal,
        summary: summaryNames.join(', '),
        attachmentsMeta
    };
}
