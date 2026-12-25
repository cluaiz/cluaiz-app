// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './helpers/hookReact';
import { useOneQuestion } from '../packages/ui/src/chat/useOneQuestion';

/** Several agents wait for a yes or no: which one asks, and which click counts. */
const asks = (id: string) => ({ id, title: id, status: 'waiting' as const, approval: { id: `ask-${id}`, toolName: 'delete_file' } });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const view = (...first: string[]) => {
    let list = first.map(asks);
    const hook = mount(() => useOneQuestion(list));
    return { show: (...ids: string[]) => { list = ids.map(asks); hook.render(); }, get now() { return hook.out.job?.id; }, sure: () => hook.out.sure() };
};

test('a newer question never takes the place of the one that is read', () => {
    const page = view('first');
    page.show('second', 'first');
    assert.equal(page.now, 'first');
    page.show('third', 'second', 'first');
    assert.equal(page.now, 'first');
    // Answered or gone: the one that waits longest is next
    page.show('third', 'second');
    assert.equal(page.now, 'second');
    page.show('fourth', 'third', 'second');
    assert.equal(page.now, 'second');
    page.show();
    assert.equal(page.now, undefined);
});

test('an agent that only works does not ask, and how many wait behind is told', () => {
    const hook = mount(() => useOneQuestion([{ id: 'busy', title: 'busy', status: 'working' }, asks('second'), asks('first')]));
    assert.deepEqual([hook.out.job?.id, hook.out.behind], ['first', 1]);
});

test('a click that was meant for the question before does nothing', async () => {
    const page = view('second', 'first');
    assert.equal(page.sure(), false);
    await nap(520);
    assert.equal(page.sure(), true);
    page.show('second', 'first');
    assert.equal(page.sure(), true);
    page.show('second');
    assert.deepEqual([page.now, page.sure()], ['second', false]);
    await nap(520);
    assert.equal(page.sure(), true);
});
