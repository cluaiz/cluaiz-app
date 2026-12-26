const assert = require('node:assert/strict');
const { test } = require('node:test');
const { load } = require('./cepHarness.cjs');

test('scroll events without a state change do not schedule React updates', () => {
    const updates = [];
    const { useChatScroll } = load('packages/ui/src/chat/useChatScroll.ts', {
        react: {
            useState: value => [value, next => updates.push(next)],
            useRef: current => ({ current }),
            useCallback: callback => callback,
            useEffect: () => {},
        },
    });
    const { handleScroll } = useChatScroll({ messages: [] });
    const scroll = (scrollTop, scrollHeight = 1000) => handleScroll({ currentTarget: { scrollTop, scrollHeight, clientHeight: 500 } });

    scroll(0, 500);
    scroll(0, 500);
    assert.deepEqual(updates, []);

    scroll(100);
    assert.deepEqual(updates, [false, false, true]);
    updates.length = 0;
    scroll(100);
    assert.deepEqual(updates, []);

    scroll(500);
    assert.deepEqual(updates, [true, 0, false]);
    updates.length = 0;
    scroll(500);
    assert.deepEqual(updates, []);
});

test('a new message of the user brings the list down when it was moved up; an answer alone and older messages do not', async () => {
    const runtime = require('./helpers/hookReact'), wait = () => new Promise(done => setTimeout(done, 10));
    const { useChatScroll } = load('packages/ui/src/chat/useChatScroll.ts', { react: runtime },
        { ResizeObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: run => setTimeout(run), cancelAnimationFrame: clearTimeout });
    const row = (id, role) => ({ id, role, text: id });
    let messages = [row('q1', 'user'), row('a1', 'assistant')];
    const view = runtime.mount(() => useChatScroll({ messages })), list = { scrollTop: 0, scrollHeight: 2000, clientHeight: 500, downs: 0, scrollTo({ top }) { this.downs++; this.scrollTop = top; view.out.handleScroll({ currentTarget: this }); }, addEventListener() {}, removeEventListener() {} };
    view.out.viewportRef.current = list;
    const show = async next => { messages = next; list.downs = 0; view.render(); await wait(); return list.downs > 0; };
    await new Promise(done => setTimeout(done, 120));
    // Reading aloud moves the list to the first words
    const up = async () => { list.scrollTop = 0; view.out.handleScroll({ currentTarget: list }); await wait(); assert.equal(view.out.isAtBottom, false); };
    await up();
    assert.equal(await show([row('q0', 'user'), row('a0', 'assistant'), ...messages]), false, 'older messages');
    assert.equal(await show([...messages, row('a2', 'assistant')]), false, 'an answer alone');
    assert.equal(await show([...messages, row('q3', 'user'), row('a3', 'assistant')]), true, 'a question');
    assert.deepEqual([view.out.isAtBottom, view.out.unreadCount], [true, 0]);
    list.scrollHeight = 2400;
    assert.equal(await show([...messages.slice(0, -1), { ...row('a3', 'assistant'), text: 'more words' }]), true, 'its answer is followed');
    list.scrollHeight = 3000;
    await up();
    assert.equal(await show([...messages.slice(0, -1), { ...row('a3', 'assistant'), text: 'still more words' }]), false, 'its answer, when the user has gone up');
    assert.equal(await show([...messages, row('job-start:1', 'assistant')]), false, 'an agent begins');
    // The card of the agent goes, and its result and what is said about it come under other ids
    assert.equal(await show([...messages.slice(0, -1), row('r1', 'assistant'), row('t1', 'assistant')]), false, 'an agent is done');
    assert.equal(view.out.unreadCount, 2);
    assert.equal(await show([...messages, { ...row('live', 'user') }]), true, 'spoken words');
    await up();
    assert.equal(await show([...messages.slice(0, -1), { ...row('logged', 'user'), rowKey: 'live' }, row('a4', 'assistant')]), false, 'the same words under the id of the log, and an answer');
    view.unmount();
});

test('messages without ids: an answer alone does not bring the list down, a question does', async () => {
    const runtime = require('./helpers/hookReact'), wait = () => new Promise(done => setTimeout(done, 10));
    const { useChatScroll } = load('packages/ui/src/chat/useChatScroll.ts', { react: runtime },
        { ResizeObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: run => setTimeout(run), cancelAnimationFrame: clearTimeout });
    let messages = [{ role: 'user' }, { role: 'assistant' }, { role: 'user' }], downs = 0;
    const view = runtime.mount(() => useChatScroll({ messages })), list = { scrollTop: 0, scrollHeight: 2000, clientHeight: 500, scrollTo() { downs++; }, addEventListener() {}, removeEventListener() {} };
    view.out.viewportRef.current = list;
    await new Promise(done => setTimeout(done, 120));
    view.out.handleScroll({ currentTarget: list });
    await wait();
    const show = async more => { messages = [...messages, more]; downs = 0; view.render(); await wait(); return downs > 0; };
    // In a chat between people the AI stands on the same side as the team: its answer leaves a reader where they are
    assert.equal(await show({ role: 'user', from: { kind: 'ai' } }), false);
    assert.deepEqual([await show({ role: 'assistant' }), await show({ role: 'user' })], [false, true]);
    view.out.handleScroll({ currentTarget: list });
    await wait();
    assert.equal(await show({ role: 'user', from: { kind: 'team' } }), true);
    view.unmount();
});

test('only messages that came are unread: not older ones that were loaded, and not a card that has gone', async () => {
    const runtime = require('./helpers/hookReact'), wait = () => new Promise(done => setTimeout(done, 10));
    const { useChatScroll } = load('packages/ui/src/chat/useChatScroll.ts', { react: runtime },
        { ResizeObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: run => setTimeout(run), cancelAnimationFrame: clearTimeout });
    const row = id => ({ id, role: 'assistant', text: id });
    let messages = [row('m1'), row('m2')];
    const view = runtime.mount(() => useChatScroll({ messages })), list = { scrollTop: 0, scrollHeight: 2000, clientHeight: 500, scrollTo() {}, addEventListener() {}, removeEventListener() {} };
    view.out.viewportRef.current = list;
    await new Promise(done => setTimeout(done, 120));
    view.out.handleScroll({ currentTarget: list });
    await wait();
    const unread = async next => { messages = next; view.render(); await wait(); return view.out.unreadCount; };
    assert.equal(await unread([row('m-1'), row('m0'), ...messages]), 0, 'two older ones');
    assert.equal(await unread([row('m-2'), ...messages, row('m3')]), 1, 'an older one and a new one at once');
    assert.equal(await unread([...messages, row('card')]), 2);
    assert.equal(await unread([...messages.slice(0, -1), row('m4'), row('m5')]), 3, 'the card has gone');
    list.scrollTop = 1500;
    view.out.handleScroll({ currentTarget: list });
    await wait();
    assert.equal(view.out.unreadCount, 0);
    view.unmount();
});
