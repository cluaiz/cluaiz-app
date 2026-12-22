import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildChatHistory, chatHistoryOptions, contextPreviewRequest, processingLabel, selectChatContext } from '../src/features/chat/utils/chatRequest.ts';
import type { ChatMessage } from '../src/store/chat/useChatStore.ts';

function message(sender: ChatMessage['sender'], text: string, extra: Partial<ChatMessage> = {}): ChatMessage {
    return { id: crypto.randomUUID(), sender, text, time: '', date: Date.now(), ...extra };
}
const document = [{ type: 'file_url', file_url: { url: 'data:text/plain;base64,SGVsbG8=', name: 'receipt.txt' } }];

test('failed attachment stays visible but next hi is sent without the failed turn', () => {
    const messages = [message('user', 'earlier'), message('assistant', 'answer'),
        message('user', 'read this', { parts: document, finishReason: 'error' }),
        message('assistant', 'Request failed: extraction unavailable', { finishReason: 'error' }),
        message('user', 'hi'), message('assistant', '')];
    assert.equal(messages.length, 6);
    assert.deepEqual(buildChatHistory(messages).map(item => item.content), ['earlier', 'answer', 'hi']);
});

test('legacy blank attachment and system error do not poison an old chat', () => {
    const messages = [message('user', 'read this', { parts: document }),
        message('system', '[System Error]: Failed to fetch'), message('user', 'unanswered hi'),
        message('user', 'hi'), message('assistant', '')];
    assert.deepEqual(buildChatHistory(messages), [{ role: 'user', content: 'hi' }]);
});

test('current and successfully answered documents retain original parts and replies', () => {
    const user = message('user', 'read this', { parts: document });
    const messages = [user, message('assistant', 'Hello'), message('user', 'explain', { replyTo: { text: 'Hello' } })];
    assert.equal(buildChatHistory(messages)[0].content, document);
    assert.match(String(buildChatHistory(messages)[2].content), /In reply to: "Hello"/);
    assert.equal(buildChatHistory([user, message('assistant', '')])[0].content, document);
});

test('progress identifies the actual file and only reports counts supplied by the engine', () => {
    const messages = selectChatContext([message('user', 'old', { finishReason: 'error' }),
        message('user', 'read', { parts: [{ type: 'text', text: 'read' }, ...document], attachments: [{ name: 'receipt.txt' }] }),
        message('assistant', '')]);
    const event = { stage: 'encoding', state: 'running', elapsed_ms: 1900,
        attachment: { message_index: 0, part_index: 1 } } as const;
    assert.equal(processingLabel(event, messages), 'Encoding attachment · receipt.txt');
    assert.equal(processingLabel({ ...event, work: { completed: 2, total: 5, unit: 'frames' } }, messages),
        'Encoding attachment · receipt.txt (2/5 frames)');
    assert.ok(!processingLabel(event, messages).includes('%'));
});

test('code upload distinguishes historical PNG encoding from reading the current source file', () => {
    const oldImage = [{ type: 'image_url', image_url: { url: 'old.png' } }];
    const code = [{ type: 'file_url', file_url: { url: 'squares.py', name: 'squares.py' } }];
    const messages = selectChatContext([message('user', 'describe', {
        parts: oldImage, attachments: [{ name: 'architecture.png' }]
    }), message('assistant', 'Architecture diagram.'), message('user', '', { parts: code }), message('assistant', '')]);
    const event = { stage: 'encoding', state: 'running', elapsed_ms: 1500,
        attachment: { message_index: 0, part_index: 0 } } as const;
    assert.equal(processingLabel(event, messages), 'Encoding attachment · earlier attachment · architecture.png');
    assert.equal(processingLabel({ ...event, stage: 'reading', attachment: { message_index: 2, part_index: 0 } }, messages),
        'Reading attachment · squares.py');
    assert.equal(buildChatHistory(messages)[2].content, code);
});

test('plain-text prompt stays in context after assistant failure so continue works across model switch', () => {
    const messages = [
        message('user', 'hi bro'),
        message('assistant', 'Hey bro!'),
        message('user', 'Cluaiz buyer search'),
        message('assistant', 'Request failed: groq/qwen3.8-27b (413) Request too large (ITPM)', { finishReason: 'error' }),
        message('user', 'contine'),
        message('assistant', '')
    ];
    assert.deepEqual(buildChatHistory(messages), [
        { role: 'user', content: 'hi bro' },
        { role: 'assistant', content: 'Hey bro!' },
        { role: 'user', content: 'Cluaiz buyer search' },
        { role: 'user', content: 'contine' }
    ]);
});

test('hindi follow-up preserves failed plain-text turn while still stripping failed media turns', () => {
    const messages = [
        message('user', 'read this', { parts: document }),
        message('assistant', 'Request failed: extraction unavailable', { finishReason: 'error' }),
        message('user', 'Cluaiz pricing compare karo'),
        message('assistant', 'Request failed: rate limit 429', { finishReason: 'error' }),
        message('user', 'aage batao'),
        message('assistant', '')
    ];
    assert.deepEqual(buildChatHistory(messages).map(item => item.content), [
        'Cluaiz pricing compare karo',
        'aage batao'
    ]);
});

test('main chat preserves legacy saved error flag on plain-text prompt while dropping failed media', () => {
    const messages = [
        message('user', 'hi bro'),
        message('assistant', 'Hey bro!'),
        message('user', 'read broken file', { parts: document, finishReason: 'error' }),
        message('assistant', 'Request failed: extraction failed', { finishReason: 'error' }),
        message('user', 'Cluaiz buyer search', { finishReason: 'error' }),
        message('assistant', 'Request failed: Limit 7000', { finishReason: 'error' }),
        message('user', 'contine'),
        message('assistant', '')
    ];
    assert.deepEqual(buildChatHistory(messages, { preservePlainUserErrors: true }), [
        { role: 'user', content: 'hi bro' },
        { role: 'assistant', content: 'Hey bro!' },
        { role: 'user', content: 'Cluaiz buyer search' },
        { role: 'user', content: 'contine' }
    ]);
});

test('after a failed turn the next request keeps every earlier message at its position; an edit replaces it', () => {
    const before = [message('user', 'hi bro'), message('assistant', 'Hey bro!'), message('user', 'Cluaiz buyer search')];
    const failed = buildChatHistory([...before, message('assistant', '')], { preservePlainUserErrors: true });
    const next = buildChatHistory([...before,
        message('assistant', 'Request failed: (413) Request too large (TPM)', { finishReason: 'error' }),
        message('user', 'contine'), message('assistant', '')], { preservePlainUserErrors: true });
    // The Engine logs by position: a matching prefix means only `contine` is new, nothing is edited
    assert.deepEqual(next.slice(0, failed.length), failed);
    assert.equal(next.length, failed.length + 1);
    // An edit removes the prompt and what followed it, then sends the new text at the same position
    const edited = buildChatHistory([...before.slice(0, 2), message('user', 'Cluaiz seller search'), message('assistant', '')],
        { preservePlainUserErrors: true });
    assert.equal(edited.length, failed.length);
    assert.equal(edited[2].content, 'Cluaiz seller search');
});

test('main chat keeps a failed attachment turn as its text at the same position and drops only the media', () => {
    const parts = [{ type: 'text', text: 'read this' }, ...document];
    const before = [message('user', 'hi'), message('assistant', 'Hello'),
        message('user', 'read this', { parts, attachments: [{ name: 'receipt.txt' }] })];
    // The failed request as the Engine logged it: the text part of the turn is its logged text
    const failed = buildChatHistory([...before, message('assistant', '')], { preservePlainUserErrors: true });
    assert.deepEqual(failed[2].content, parts);
    const failedTurn = { ...before[2], finishReason: 'error' as const };
    const history = [...before.slice(0, 2), failedTurn,
        message('assistant', 'Request failed: extraction unavailable', { finishReason: 'error' }),
        message('user', 'aage batao'), message('assistant', '')];
    const next = buildChatHistory(history, { preservePlainUserErrors: true });
    assert.deepEqual(next, [
        { role: 'user', content: 'hi' },
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: [{ type: 'text', text: 'read this' }] },
        { role: 'user', content: 'aage batao' },
    ]);
    // Same position and same text as the failed request, so the Engine logs only `aage batao` as new
    assert.equal(next.length, failed.length + 1);
    assert.deepEqual(next.slice(0, 2), failed.slice(0, 2));
    const context = selectChatContext(history, { preservePlainUserErrors: true });
    assert.equal(context[2].attachments, undefined);
    assert.ok(context.every(item => !item.parts?.some(part => part.type !== 'text')));
    // The saved turn keeps its media for display and Retry
    assert.deepEqual(failedTurn.parts, parts);
    // Older saves without the error flag on the user turn get the same treatment
    const legacy = buildChatHistory([...before, ...history.slice(3)], { preservePlainUserErrors: true });
    assert.deepEqual(legacy, next);
    // A failed turn with only media has no text to keep and is still left out
    const mediaOnly = buildChatHistory([before[0], before[1], message('user', '', { parts: document, finishReason: 'error' }),
        ...history.slice(3)], { preservePlainUserErrors: true });
    assert.deepEqual(mediaOnly.map(item => item.content), ['hi', 'Hello', 'aage batao']);
    // Without the main-chat option every failed turn is still left out
    assert.deepEqual(buildChatHistory(history).map(item => item.content), ['hi', 'Hello', 'aage batao']);
    // An edit replaces the turn: the new text is sent at the same position
    const edited = buildChatHistory([...before.slice(0, 2), message('user', 'read this again'), message('assistant', '')],
        { preservePlainUserErrors: true });
    assert.equal(edited[2].content, 'read this again');
    assert.equal(edited.length, failed.length);
});

test('context preview and live send produce identical history across compaction and attachments', () => {
    const messages = [
        message('user', 'earlier prompt'),
        message('assistant', 'earlier reply'),
        message('system', '', { compaction: { status: 'done', summary: 'Buyer research summary', originalTokens: 1200, compactedTokens: 120 } as any }),
        message('user', 'inspect doc', { parts: document }),
        message('assistant', 'Checked receipt.'),
        message('user', 'follow up'),
        message('assistant', '')
    ];
    const live = buildChatHistory(messages, { preservePlainUserErrors: true });
    const preview = contextPreviewRequest(messages, '').messages;
    assert.deepEqual(live, preview);
    assert.equal(live[0].role, 'user');
    assert.match(String(live[0].content), /Buyer research summary/);
    assert.equal(live[2].content, document);
});

test('private chat mode maps personalized to lite and unpersonalized to strict without adaptive recall', () => {
    assert.deepEqual(chatHistoryOptions(undefined, false), {
        temporary_chat: undefined,
        history_mode: 'adaptive',
    });
    assert.deepEqual(chatHistoryOptions(undefined, true, 'personalized'), {
        temporary_chat: 'lite',
        history_mode: undefined,
    });
    assert.deepEqual(chatHistoryOptions(undefined, true), {
        temporary_chat: 'lite',
        history_mode: undefined,
    });
    assert.deepEqual(chatHistoryOptions({ history_mode: 'adaptive' }, true, 'unpersonalized'), {
        temporary_chat: 'strict',
        history_mode: undefined,
    });
});
