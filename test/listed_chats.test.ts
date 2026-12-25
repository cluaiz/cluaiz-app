import test from 'node:test';
import assert from 'node:assert/strict';
import { listedChats, onlyWords } from '../src/store/chat/listedChats';
import { temporaryRowId } from '../src/store/chat/temporaryRow';
import { useChatStore } from '../src/store/chat/useChatStore';

const row = (id: string, text: string) => ({ id, sender: 'assistant', text, date: 1, time: '' });
const chat = (id: string, messages: object[], more = {}) => ({ id, title: id, messages, updatedAt: 1, tags: [], ...more }) as any;

test('an answer that grows gives the same list back, spoken or typed', () => {
    const live = temporaryRowId(), other = chat('b', []);
    for (const [id, streaming] of [[live, null], ['m1', 'a']] as const) {
        const before = listedChats({}, { a: chat('a', [row(id, 'One')]), b: other }, streaming);
        assert.equal(listedChats(before, { a: chat('a', [row(id, 'One two')], { tags: before.a.tags, updatedAt: 2 }), b: other }, streaming), before);
    }
});

test('the chat page is not drawn for growing words of a call, and for everything else', () => {
    const live = temporaryRowId(), hearing = temporaryRowId(), first = row('m1', 'Hi'), other = chat('b', []), tags: string[] = [];
    const page = (rows: object[], more = {}) => ({ a: chat('a', rows, { tags, ...more }), b: other });
    const answer = (text: string, more = {}) => ({ ...row(live, text), live: true, ...more }), before = page([first, answer('One')]);
    assert.ok(onlyWords(before, page([first, answer('One two')], { updatedAt: 2 })));
    // Words of the user behind the answer, both grow
    assert.ok(onlyWords(page([answer('One'), row(hearing, 'And')]), page([answer('One two'), row(hearing, 'And then')])));
    for (const now of [page([first, answer('One two', { live: false })]), page([first, row('saved', 'One two')]), page([first]), page([first, answer('')]), page([first, answer('One two', { permissionRequest: {} })]),
        page([{ ...first, isBookmarked: true }, answer('One')]), page([row('m1', 'Hi there'), answer('One')]), page([first, answer('One')], { title: 'New' }), page([first, answer('One')], { archived: true }),
        page([first, answer('One'), row(hearing, 'And')]), { a: before.a }, { ...before, c: chat('c', []) }]) assert.ok(!onlyWords(before, now));
});

test('a finished answer, a new row, a new title and a removed chat are seen', () => {
    const live = temporaryRowId(), tags: string[] = [], before = { a: chat('a', [row(live, 'One')], { tags }), b: chat('b', []) };
    const whole = chat('a', [row('saved', 'One two')], { tags });
    assert.equal(listedChats(before, { ...before, a: whole }, null).a, whole);
    assert.notEqual(listedChats(before, { ...before, a: chat('a', [row(live, 'One'), row('x', 'y')], { tags }) }, null), before);
    assert.equal(listedChats(before, { ...before, a: chat('a', [row(live, 'One two')], { tags, title: 'New' }) }, null).a.title, 'New');
    assert.deepEqual(Object.keys(listedChats(before, { a: before.a }, null)), ['a']);
    // A typed answer that has ended is shown whole
    const typed = { a: chat('a', [row('m1', 'One')], { tags }) }, ended = chat('a', [row('m1', 'One two')], { tags });
    assert.equal(listedChats(typed, { a: ended }, null).a, ended);
});

test('a typed answer grows without drawing the page: its text and its thinking, only in the chat that answers', () => {
    const tags: string[] = [], other = chat('b', []), ask = { ...row('m1', 'Hi'), sender: 'user' };
    const page = (more: object, first: object = ask) => ({ a: chat('a', [first, { ...row('m2', 'One'), thinking: 'Hm', ...more }], { tags }), b: other });
    const before = page({});
    for (const grown of [{ text: 'One two' }, { thinking: 'Hm so' }]) {
        assert.ok(onlyWords(before, page(grown), 'a'));
        assert.ok(!onlyWords(before, page(grown), 'b'));
        assert.ok(!onlyWords(before, page(grown)));
    }
    assert.ok(onlyWords(page({ postToolThinking: 'A' }), page({ postToolThinking: 'A b' }), 'a'));
    // The first word changes what the page shows, and so does everything that is not a word
    for (const now of [page({ thinking: undefined }), page({ postToolThinking: 'A' }), page({ text: '' }), page({ toolCalls: [{ id: 't' }] }), page({}, { ...ask, text: 'Hi there' })]) assert.ok(!onlyWords(before, now, 'a'));
});

test('an answer with a spoken row behind it still grows without drawing the page or the list', () => {
    const tags: string[] = [], other = chat('b', []);
    // As in the store, a message that did not change stays the same object
    const aloud = row('voice-1', 'Aloud'), page = (text: string, spoken = aloud) => ({ a: chat('a', [row('m1', text), spoken], { tags }), b: other });
    const before = page('One'), grown = page('One two');
    assert.ok(onlyWords(before, grown, 'a', 'm1'));
    assert.equal(listedChats(before, grown, 'a', 'm1'), before);
    // The spoken row is whole: a change of it is no growing word
    assert.ok(!onlyWords(before, page('One', row('voice-1', 'Aloud too')), 'a', 'm1'));
    assert.notEqual(listedChats(before, page('One', row('voice-1', 'Aloud too')), 'a', 'm1'), before);
    assert.ok(!onlyWords(before, grown, 'a', 'gone'));
});

test('an update that changes nothing is no new state and is not saved', () => {
    const session = chat('a', [row('m2', 'One')]);
    useChatStore.setState({ activeSessionId: 'a', streamingSessionId: null, sessions: { a: session } } as any);
    let states = 0;
    const stop = useChatStore.subscribe(() => { states++; });
    useChatStore.getState().updateMessage('a', 'm2', message => message);
    assert.equal(states, 0);
    assert.equal(useChatStore.getState().sessions.a, session);
    stop();
});
