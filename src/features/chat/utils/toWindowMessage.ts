import type { ChatWindowMessage } from '@cluaiz/ui/chat';
import type { ChatMessage } from '../../../store/chat/types';
import { messageApprovals } from '../approvals';
import { extractToolSources } from './toolSources';
import { messageKinds } from './chatExport';
import { endedTools } from './endedTools';
import { withAutomations } from '../../automation/chat/toolRows';
import { withTasks } from '../../tasks/chat/taskCalls';
import { jobText } from '../jobs/jobText';
import { rowOf } from '../../../store/chat/temporaryRow';
import { jobResult } from '../jobs/jobResult';
import { encodeTextDataUri, extractSnippetPartText } from './pastedSnippet';

const TEXT_FILE = /\.(tsx?|jsx?|rs|py|json|md|txt|html|css|yaml|yml|toml|sh|bat|cmd|env|lock|sql|c|cpp|h|java|go|xml)$/i;

/** A sent text file's content from its data URL, so its card opens to the text. */
function decodeText(url: string | undefined, type: string, name: string) {
    if (!url?.startsWith('data:') || !(type.startsWith('text/') || TEXT_FILE.test(name))) return undefined;
    const base64 = url.split(',')[1] ?? '';
    try {
        const binary = atob(base64);
        return new TextDecoder('utf-8').decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
    } catch {
        return undefined;
    }
}

/**
 * One App store message as a ChatWindowMessage: every part the SDK message view draws. Pure data, no drawing.
 * The result is cached per store message object, so a message that did not change keeps the same object and
 * the SDK view does not redraw it while another answer streams.
 */
const cache = new WeakMap<ChatMessage, { key: string; value: ChatWindowMessage }>();

export function toWindowMessage(msg: ChatMessage, i: number, live: { streaming: boolean; waitingLabel?: string; onRetry?: () => void; installed?: unknown }): ChatWindowMessage {
    const key = `${i}|${live.streaming}|${live.waitingLabel ?? ''}|${Boolean(live.onRetry)}|${live.installed ? 1 : 0}`;
    const hit = cache.get(msg);
    if (hit && hit.key === key) return hit.value;
    const isUser = msg.sender === 'user';
    const value: ChatWindowMessage = {
        id: msg.id || String(i),
        rowKey: rowOf(msg.id),
        role: isUser ? 'user' : 'assistant',
        text: jobText(msg),
        time: msg.time,
        date: msg.date,
        pinned: msg.pinned,
        bookmarked: msg.isBookmarked,
        reactions: msg.reactions,
        kinds: [...messageKinds(msg)],
        replyTo: msg.replyTo?.text ? { from: msg.replyTo.sender === 'user' ? 'You' : (msg.replyTo.sender || (isUser ? 'Assistant' : 'Context')), text: msg.replyTo.text } : undefined,
        // A sent file's preview URL or text comes from the message parts when the attachment has none
        attachments: msg.attachments?.map((att, k) => {
            const part = msg.parts?.find(p => (p.type === 'file_url' && p.file_url?.name === att.name) || (p.type === 'image_url' && p.image_url?.name === att.name));
            const rawUrl = att.previewUrl || part?.file_url?.url || part?.image_url?.url;
            const snippetText = (att as { pastedContent?: string }).pastedContent
                ?? decodeText(rawUrl, att.type || '', att.name)
                ?? extractSnippetPartText(msg.parts, att.name);
            const url = rawUrl || (snippetText !== undefined && (att.type === 'text/plain' || att.name.startsWith('Pasted:'))
                ? encodeTextDataUri(snippetText)
                : undefined);
            return {
                id: (att as { id?: string }).id || `att-${k}`,
                name: att.name,
                size: att.size || 0,
                type: att.type || '',
                previewUrl: url,
                seconds: att.seconds,
                note: att.note,
                pastedContent: snippetText,
            };
        }),
        thinking: msg.thinking,
        thinkingDuration: msg.thinkingDuration,
        postToolThinking: msg.postToolThinking,
        postToolThinkingDuration: msg.postToolThinkingDuration,
        // Saved while a tool ran, when the App was closed: no result comes any more
        toolCalls: withTasks(withAutomations(live.streaming || !msg.toolCalls ? msg.toolCalls : endedTools(msg.toolCalls), msg.id)),
        approvals: messageApprovals(msg),
        sources: msg.text && !live.streaming ? extractToolSources(msg.toolCalls) : undefined,
        telemetry: msg.telemetry,
        streaming: live.streaming,
        waitingLabel: live.waitingLabel,
        failed: msg.finishReason === 'error',
        onRetry: live.onRetry,
        modelLoad: msg.modelLoad,
        modelInstalled: live.installed as ChatWindowMessage['modelInstalled'],
        compaction: msg.compaction,
        job: jobResult(msg),
    };
    cache.set(msg, { key, value });
    return value;
}
