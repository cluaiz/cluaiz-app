import type { ProviderModelMetadata } from '../../../api/engine/providers/providers.types';
import { isAudioFile, isImageFile, isPdfFile, isVideoFile } from '../../../utils/mediaResolver';

export function cloudAttachmentKind(name: string, type = '') {
    if (type.startsWith('image/') || isImageFile(name)) return 'image';
    if (type.startsWith('video/') || isVideoFile(name) || /\.avi$/i.test(name)) return 'video';
    if (type.startsWith('audio/') || isAudioFile(name)) return 'audio';
    if (type === 'application/pdf' || isPdfFile(name)) return 'pdf';
    return 'text';
}

export function cloudInputs(metadata: ProviderModelMetadata) {
    return Array.isArray(metadata.inputs) ? metadata.inputs.filter(input => typeof input === 'string' && input.trim()) : undefined;
}

export function cloudAccepts(inputs: string[] | undefined, kind: ReturnType<typeof cloudAttachmentKind>) {
    if (!inputs) return true;
    // The Engine extracts documents to text, so a text model can read that text.
    if (kind === 'pdf' || kind === 'text') return inputs.includes(kind) || inputs.includes('text');
    return inputs.includes(kind);
}

export function attachmentByteLimit(limit: unknown): number | undefined {
    return typeof limit === 'number' && Number.isSafeInteger(limit) && limit > 0 ? limit : undefined;
}
