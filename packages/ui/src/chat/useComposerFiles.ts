import React from 'react';
import type { StagedAttachment } from './AttachmentStagingDeck';
import type { InlinePromptInputHandle } from './InlinePromptInput';
import { chatFileKind, modelAccepts, type ChatModelInputs } from './modelInputs';

/** Archives and programs never go to a model. */
export const BLOCKED_FILE = /\.(zip|tar|gz|tgz|rar|7z|bz2|xz|exe|msi|bin|dll|iso|dmg|apk|sys)$/i;

/** Why files were left out: the model does not take the kind, over the size limit, or an archive / program. */
export type ChatFileRejectReason = 'type' | 'size' | 'blocked';

const IMAGE_OR_VIDEO = /\.(png|jpe?g|webp|gif|svg|bmp|ico|mp4|mov|avi|mkv|webm)$/i;
const isVisual = (name: string, type: string) => type.startsWith('image/') || type.startsWith('video/') || IMAGE_OR_VIDEO.test(name);
const baseName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
const looksLikePath = (text: string) => !/^https?:\/\//.test(text) && (/^[a-zA-Z]:[\\/]/.test(text) || text.startsWith('/') || text.startsWith('./') || text.startsWith('.\\'));

interface Options {
    input: React.RefObject<InlinePromptInputHandle | null>;
    /** Staged files are the owner's (controlled); otherwise the composer keeps them. */
    controlled?: StagedAttachment[];
    modelInputs?: ChatModelInputs;
    /** Archives and programs pass too. */
    allowBlocked?: boolean;
    off?: boolean;
    onRejected?(files: File[], reason: ChatFileRejectReason): void;
    /** Owner's handler for accepted files; when the composer stages them itself it is told too. */
    onFiles?(files: File[]): void;
    onPasteLargeText?(text: string): boolean;
}

/**
 * The composer's files, as the App had them in useChatAttachments: the filter by the model's inputs and size, the
 * staging deck with image and video previews, long pastes as text cards, and drops of App paths and pasted cards.
 */
export function useComposerFiles({ input, controlled, modelInputs, allowBlocked, off, onRejected, onFiles, onPasteLargeText }: Options) {
    const [own, setOwn] = React.useState<StagedAttachment[]>([]);
    const staged = controlled ?? own;

    const filter = (picked: File[], recording: boolean) => {
        const blocked = allowBlocked ? [] : picked.filter(f => BLOCKED_FILE.test(f.name));
        const rest = picked.filter(f => !blocked.includes(f));
        const wrongType = modelInputs ? rest.filter(f => !modelAccepts(modelInputs, recording ? 'image' : chatFileKind(f.name, f.type))) : [];
        const tooBig = rest.filter(f => !wrongType.includes(f) && modelInputs?.maxFileBytes && f.size > modelInputs.maxFileBytes);
        if (blocked.length) onRejected?.(blocked, 'blocked');
        if (wrongType.length) onRejected?.(wrongType, 'type');
        if (tooBig.length) onRejected?.(tooBig, 'size');
        return rest.filter(f => !wrongType.includes(f) && !tooBig.includes(f));
    };

    /** With `seconds` the file is a screen recording: the host can send it as pictures, so a model that reads pictures takes it. */
    const stageFiles = (picked: File[], extra: Pick<StagedAttachment, 'seconds' | 'sound'> = {}) => {
        if (off || picked.length === 0) return;
        const ok = filter(picked, extra.seconds !== undefined);
        if (!ok.length) return;
        onFiles?.(ok);
        if (controlled) return;
        setOwn(prev => [...ok.map(file => ({
            id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name || 'attachment', size: file.size || 0, type: file.type || 'application/octet-stream', file,
            previewUrl: isVisual(file.name, file.type) && typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : undefined,
            ...extra,
        })), ...prev]);
    };

    const remove = (id: string) => setOwn(prev => {
        const target = prev.find(a => a.id === id);
        if (target?.previewUrl) try { URL.revokeObjectURL(target.previewUrl); } catch { /* already gone */ }
        return prev.filter(a => a.id !== id);
    });

    /** A long paste (or text from elsewhere in the page) becomes a text card in the deck. */
    const snippetFields = (text: string, customName?: string) => {
        const lineCount = text.split('\n').length;
        const first = text.trim().split('\n')[0].slice(0, 24);
        return {
            name: customName || (first ? `Pasted: "${first}..."` : `Pasted Document (${lineCount} lines)`),
            size: new Blob([text]).size,
            pastedContent: text,
            lineCount,
        };
    };

    const stageText = (text: string, name?: string) => {
        if (off) return false;
        if (onPasteLargeText) return onPasteLargeText(text);
        if (controlled) return false;
        setOwn(prev => [{ id: `snippet-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            type: 'text/plain', isPastedText: true, ...snippetFields(text, name) }, ...prev]);
        return true;
    };

    const updateText = (id: string, text: string) => {
        if (off || controlled) return;
        setOwn(prev => prev.map(item => {
            if (item.id !== id || !item.isPastedText) return item;
            const autoNamed = item.name.startsWith('Pasted:') || item.name.startsWith('Pasted Document');
            return { ...item, ...snippetFields(text, autoNamed ? undefined : item.name) };
        }));
    };

    const expand = (item: StagedAttachment) => {
        if (!item.pastedContent) return;
        input.current?.insertText(item.pastedContent);
        remove(item.id);
    };

    /** A file or folder of the App's project as a chip in the text. */
    const insertPath = (rawPath: string, isFolder = false, name?: string, lineRange?: string) => {
        if (!rawPath || /^https?:\/\//.test(rawPath)) return;
        const path = rawPath.trim();
        input.current?.insertChip({ type: isFolder ? 'folder' : 'file', name: name || baseName(path), rawPath: path, lineRange });
    };

    /** A drop on the box: a pasted card back into text, a project path as a chip, files to the deck, a path as a chip, text as text. */
    const drop = (e: React.DragEvent) => {
        if (off) return;
        const pasted = e.dataTransfer.getData('application/cluaiz-pasted-text');
        const snippetId = e.dataTransfer.getData('application/cluaiz-snippet-id');
        if (pasted || snippetId) { if (pasted) input.current?.insertText(pasted); if (snippetId) remove(snippetId); return; }
        const custom = e.dataTransfer.getData('application/cluaiz-path');
        if (custom) {
            try { const parsed = JSON.parse(custom); if (parsed.path) { insertPath(parsed.path, Boolean(parsed.isFolder), parsed.name); return; } } catch { /* not a path */ }
        }
        if (e.dataTransfer.files?.length) { stageFiles(Array.from(e.dataTransfer.files)); return; }
        const text = e.dataTransfer.getData('text/plain').trim();
        if (!text) return;
        if (looksLikePath(text)) insertPath(text);
        else { input.current?.insertText(text); if (snippetId) remove(snippetId); }
    };

    // A model that cannot take images or video: those already in the deck leave it
    const visionOff = Boolean(modelInputs && !modelAccepts(modelInputs, 'image'));
    React.useEffect(() => {
        if (!visionOff || controlled) return;
        const visual = own.filter(a => isVisual(a.name, a.type));
        if (!visual.length) return;
        setOwn(prev => prev.filter(a => !visual.includes(a)));
        onRejected?.(visual.flatMap(a => a.file instanceof File ? [a.file] : []), 'type');
    }, [visionOff]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Files of a message that was not sent, back into the deck. One the chosen model does not take is reported, as when it is picked. */
    const restage = (items: StagedAttachment[]) => {
        if (off || controlled || !items.length) return;
        const refused = visionOff ? items.filter(a => isVisual(a.name, a.type)) : [];
        if (refused.length) onRejected?.(refused.flatMap(a => a.file instanceof File ? [a.file] : []), 'type');
        setOwn(prev => [...prev, ...items.filter(item => !refused.includes(item) && !prev.some(a => a.id === item.id))]);
    };
    /** The files that were sent leave the deck; one added since stays. */
    const drain = (items: StagedAttachment[]) => setOwn(prev => prev.filter(a => !items.some(item => item.id === a.id)));

    return { staged, stageFiles, stageText, updateText, remove, expand, insertPath, drop, restage, drain, clear: () => setOwn([]) };
}
