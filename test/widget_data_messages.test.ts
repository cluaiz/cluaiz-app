import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChatMessage, MessagePage } from '../src/features/website-widget/data/chatRecords.ts';
import { MessageLog } from '../src/features/website-widget/data/messageLog.ts';
import { NotSupported } from '../src/features/website-widget/data/source.ts';

const message = (at: number, more: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${at}`, sender: 'visitor', kind: 'text', text: `text ${at}`, created_at: at, ...more });
function server(count: number) {
    const all = Array.from({ length: count }, (_, i) => message(i)), sent: string[] = [], state = { fail: false, reads: 0, wait: undefined as Promise<void> | undefined };
    const read = async ({ before, after, limit }: { before?: string; after?: string; limit: number }): Promise<MessagePage> => {
        state.reads++;
        const seen = [...all];
        await state.wait;
        const end = before ? Number(before) : after ? Math.min(seen.length, Number(after) + limit) : seen.length, start = after ? Number(after) : Math.max(0, end - limit);
        return { messages: seen.slice(start, end), older_cursor: start > 0 ? String(start) : null, newer_cursor: String(end) };
    };
    const send = async ({ id, text }: { id: string; text: string }) => {
        if (state.fail) throw new Error('No connection');
        if (!sent.includes(id)) { sent.push(id); all.push(message(all.length, { sender: 'operator', text })); }
    };
    return { all, sent, state, log: new MessageLog({ read, send, limit: 10 }) };
}
const texts = (log: MessageLog) => log.state().messages.map(one => one.id);

test('the last page comes first, older pages go before it', async () => {
    const { log } = server(25);
    await log.start();
    assert.deepEqual([texts(log)[0], texts(log).at(-1), log.state().more], ['m15', 'm24', true]);
    await Promise.all([log.loadOlder(), log.loadOlder()]);
    assert.equal(log.state().messages.length, 20);
    await log.loadOlder();
    await log.loadOlder();
    assert.deepEqual([texts(log)[0], log.state().messages.length, log.state().more], ['m0', 25, false]);
});

test('news go behind, also when more came than one page holds, and none twice', async () => {
    const { log, all } = server(3);
    await log.start();
    for (let i = 3; i < 28; i++) all.push(message(i));
    await Promise.all([log.loadNewer(), log.loadNewer()]);
    assert.deepEqual(texts(log), all.map(one => one.id));
});

test('a sent message is there at once and stands once when the server has it', async () => {
    const { log } = server(2);
    await log.start();
    const sending = log.send('hello', false);
    assert.equal(log.state().outgoing[0].state, 'sending');
    await sending;
    assert.equal(log.state().outgoing.length, 0);
    assert.equal(log.state().messages.filter(one => one.text === 'hello').length, 1);
});

test('a message sent while news are being read does not vanish in between', async () => {
    const { log, state } = server(2);
    await log.start();
    let go!: () => void;
    state.wait = new Promise(done => { go = done; });
    const news = log.loadNewer(), sending = log.send('hello', false);
    let gap = false;
    log.subscribe(() => { gap ||= !log.state().outgoing.length && !log.state().messages.some(one => one.text === 'hello'); });
    go();
    await Promise.all([news, sending]);
    assert.equal(gap, false);
    assert.equal(log.state().outgoing.length, 0);
});

test('a message that failed stays with its reason, and a second try has the same id', async () => {
    const { log, state, sent } = server(2);
    await log.start();
    state.fail = true;
    await log.send('hello', true);
    const [failed] = log.state().outgoing;
    assert.deepEqual([failed.state, failed.reason, failed.note], ['failed', 'No connection', true]);
    state.fail = false;
    await log.retry(failed.id);
    assert.deepEqual(sent, [failed.id]);
    assert.equal(log.state().outgoing.length, 0);
});

test('a chat that was left does not change any more', async () => {
    const { log } = server(5);
    const reading = log.start();
    log.stop();
    await reading;
    assert.equal(log.state().phase, 'loading');
});

test('a server that cannot give messages is told apart from an error', async () => {
    const log = new MessageLog({ read: async () => { throw new NotSupported('widgets.messages'); }, send: async () => {} });
    await log.start();
    assert.equal(log.state().phase, 'unsupported');
});
