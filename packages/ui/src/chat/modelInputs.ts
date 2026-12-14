/**
 * What the chosen model takes as input, and the file rules that follow from it. One owner for the rule: the App
 * and ChatWindowComposer both read it from here, so the file picker, the Upload row and the drop filter agree.
 */

export type ChatInputKind = 'text' | 'pdf' | 'image' | 'video' | 'audio';

export interface ChatModelInputs {
    /** Cloud model: its provider lists the inputs. A local model reads documents, plus images and video when vision is on. */
    isCloud?: boolean;
    /** Local model with a vision projector. */
    vision?: boolean;
    /** The inputs the provider lists for a cloud model; left out means "not listed" (every kind is allowed). */
    inputs?: string[];
    /** The App's own limit per file, in bytes. */
    maxFileBytes?: number;
    /** The provider's PDF limit in bytes, with the page that states it. */
    pdfLimitBytes?: number;
    fileInputDocs?: string;
    /** The model's documentation page. */
    docs?: string;
}

export const BASE_DOC_AND_CODE_ACCEPT = '.pdf,.docx,.doc,.txt,.md,.csv,.json,.toml,.yaml,.yml,.rs,.ts,.tsx,.js,.jsx,.py,.c,.cpp,.h,.go,.html,.css,.sql,.sh,.log';
export const VISION_MEDIA_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.bmp,image/*';

const IMAGE = /\.(png|jpe?g|webp|gif|svg|bmp|ico)$/i;
const VIDEO = /\.(mp4|mov|avi|mkv|webm)$/i;
const AUDIO = /\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i;

/** The input kind of a file, from its MIME type or name. */
export function chatFileKind(name: string, type = ''): ChatInputKind {
    if (type.startsWith('image/') || IMAGE.test(name)) return 'image';
    if (type.startsWith('video/') || VIDEO.test(name)) return 'video';
    if (type.startsWith('audio/') || AUDIO.test(name)) return 'audio';
    if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
    return 'text';
}

/** Whether a listed-inputs model takes this kind. Documents count as text: the Engine extracts them to text. */
export function cloudAccepts(inputs: string[] | undefined, kind: ChatInputKind) {
    if (!inputs) return true;
    if (kind === 'pdf' || kind === 'text') return inputs.includes(kind) || inputs.includes('text');
    return inputs.includes(kind);
}

/** Whether the model takes this kind of file. */
export function modelAccepts(model: ChatModelInputs, kind: ChatInputKind) {
    if (model.isCloud) return cloudAccepts(model.inputs, kind);
    if (kind === 'image' || kind === 'video') return Boolean(model.vision);
    return true;
}

/** The file picker's accept list for the model: documents and code always, audio, images and video when it takes them. */
export function modelAcceptList(model: ChatModelInputs) {
    return [
        BASE_DOC_AND_CODE_ACCEPT,
        modelAccepts(model, 'audio') && 'audio/*',
        modelAccepts(model, 'image') && VISION_MEDIA_ACCEPT,
        modelAccepts(model, 'video') && 'video/*',
    ].filter(Boolean).join(',');
}
