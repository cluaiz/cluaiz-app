import { useRef, useState } from 'react';
import { useChatSession, type ChatResponder } from './useChatSession';
import { useDictation } from './useDictation';
import type { ChatWindowProps } from './ChatWindow';
import type { ChatWindowComposerHandle } from './ChatWindowComposer';
import type { ChatSamplingSettings } from './ChatSettingsDialog';

/** Structural subset of the App connection. No credentials or Engine address enter the component. */
export interface ChatConnection {
    ai: {
        stream(request: { model: string; input: string; maxTokens?: number;
            conversation: Omit<ChatSamplingSettings, 'max_tokens'> & {
                history: { role: 'user' | 'assistant'; content: string; images?: string[] }[];
                images: string[]; think_mode: 'auto' | 'on' | 'off'; reasoning_effort: string | number;
            } }, listener: (event: { type: 'text' | 'reasoning'; text: string }) => void
        ): { result: Promise<void>; cancel(): void };
    };
    audio?: { transcribe(request: { file: string }): { result: Promise<{ text: string }>; cancel?(): void } };
    grantedCapabilities?: readonly string[];
}

function readImage(file: Blob) {
    return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
    });
}

/** Stateless streams use the window's current transcript. Editing or retrying never appends a duplicate saved turn. */
export function appChatResponder(connection: ChatConnection, model: string): ChatResponder {
    return async (turn, update, signal) => {
        if (!model.trim()) throw Error('Select a model first.');
        if (turn.files.length || turn.skills.length) throw Error('Project paths and tools need a host handler.');
        const images: string[] = [];
        const content = async (text: string, quote: string | undefined, files: typeof turn.attachments, images: string[]) => {
            const lines = quote ? ['[In reply to: "' + quote + '"]', text] : [text];
            for (const attachment of files) {
                if (signal.aborted) return '';
                const file: File | undefined = attachment.file;
                if (attachment.pastedContent !== undefined) lines.push(attachment.pastedContent);
                else if (file && /^image\/(png|jpeg|webp|gif)$/.test(file.type)) images.push(await readImage(file));
                else if (file && (/^text\//.test(file.type) || /\.(md|txt|json|csv|ts|tsx|js|py)$/i.test(file.name)))
                    lines.push(file.name + '\n' + await file.text());
                else throw Error('Attach a text file or a PNG, JPEG, WebP or GIF image.');
            }
            return lines.join('\n\n').trim() || files.map(file => file.name).join(', ');
        };
        const history = [];
        for (const row of turn.history) {
            if (row.failed || row.compaction) continue;
            const pictures: string[] = [];
            const value = await content(row.text, row.replyTo?.text, turn.historyFiles.get(row.id) ?? [], pictures);
            if (value) history.push({ role: row.role, content: value, ...(pictures.length ? { images: pictures } : {}) });
        }
        const input = await content(turn.text, turn.reply?.text, turn.attachments, images);
        if (signal.aborted) return;
        const { max_tokens, ...settings } = turn.settings;
        const conversation = { ...Object.fromEntries(Object.entries(settings).filter(([, v]) => v !== undefined)),
            history, images, think_mode: turn.thinkMode, reasoning_effort: typeof turn.effort === 'number' ? turn.effort : turn.effort.toLowerCase() };
        if (new TextEncoder().encode(JSON.stringify({ model, input, conversation })).length > 1024 * 1024)
            throw Error('This conversation exceeds the App connection limit. Shorten it or remove files.');
        let text = '', thinking = '';
        const job = connection.ai.stream({ model, input, conversation, ...(max_tokens == null ? {} : { maxTokens: max_tokens }) }, event => {
            if (signal.aborted) return;
            if (event.type === 'text') text += event.text;
            else thinking += event.text;
            update({ text, thinking });
        });
        const cancel = () => job.cancel();
        signal.addEventListener('abort', cancel, { once: true });
        try { await job.result; }
        finally { signal.removeEventListener('abort', cancel); }
    };
}

/** Use with the connection supplied by the App. Remount when the connection or account changes. */
export function useAppChat(connection: ChatConnection, model: string) {
    const [issue, report] = useState('');
    const [level, onLevel] = useState(0);
    const [privateMode, setPrivate] = useState(false);
    const composerRef = useRef<ChatWindowComposerHandle>(null);
    const prefix = useRef('');
    const session = useChatSession(appChatResponder(connection, model), [], privateMode);
    const allowed = (capability: string) => !connection.grantedCapabilities || connection.grantedCapabilities.includes(capability);
    const mic = useDictation('record', {
        onText: text => composerRef.current?.setText([prefix.current, text].filter(Boolean).join(' ')),
        onLevel, onError: report, onTurnEnd: text => composerRef.current?.send(text), onInterrupt: () => session.props.onStop?.(),
    }, async (file, signal) => {
        if (!connection.audio || !allowed('audio.transcribe')) throw Error('Microphone transcription permission required.');
        const job = connection.audio.transcribe({ file: file.replace(/;codecs=[^;]+;base64,/, ';base64,') });
        const cancel = () => job.cancel?.();
        signal?.addEventListener('abort', cancel, { once: true });
        try { return (await job.result).text; }
        finally { signal?.removeEventListener('abort', cancel); }
    });
    const reset = () => { mic.cancel(); session.reset(); composerRef.current?.clear(); report(''); };
    const props: ChatWindowProps = {
        ...session.props, composerRef, readOnly: !allowed('ai.stream'), disabled: !model,
        showApproval: false, onApprovalChange: undefined, onBudgetMessageChange: undefined,
        onPrivateChange: value => { reset(); setPrivate(value); }, onDeleteChat: reset,
        accept: 'text/*,.md,.json,.ts,.tsx,.js,.py,image/png,image/jpeg,image/webp,image/gif',
        onFilesRejected: (_, reason) => report('File refused: ' + reason),
        voiceActive: mic.active, voiceProcessing: mic.processing, voiceLevel: level, onVoiceCancel: mic.cancel,
        onVoiceStart: connection.audio && allowed('audio.transcribe') ? () => {
            report(''); prefix.current = composerRef.current?.getText() ?? ''; void mic.start('record');
        } : undefined,
        onVoiceStop: reason => {
            if (['tap', 'release', 'key'].includes(reason)) void mic.stop();
            else mic.cancel();
        },
    };
    return { props, issue, reset };
}
