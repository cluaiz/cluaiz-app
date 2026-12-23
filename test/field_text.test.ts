import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldParts, withoutSent } from '../packages/ui/src/chat/fieldText';

// Bundle and run as test/README.md says for chat_send.test.ts.

test('what was written behind a sent message stays, and text that was changed stays whole', () => {
    for (const [now, sent, rest] of [
        ['ok', 'ok', ''], [' ok \n', 'ok', ''], ['ok and more', 'ok', 'and more'], ['ok\nmore', 'ok', 'more'],
        ['okay', 'ok', 'okay'], ['book', 'ok', 'book'], ['say ok', 'ok', 'say ok'], ['', 'ok', ''], ['only files were sent', '', 'only files were sent'],
    ]) assert.equal(withoutSent(now, sent), rest, `${now} without ${sent}`);
});

test('sent text becomes the same texts and chips again', () => {
    const files = [{ path: 'src', name: 'src' }, { path: 'a b.ts', name: 'a b.ts', lineRange: 'L1-L2' }, { path: 'c.ts', name: 'c.ts' }];
    assert.deepEqual(fieldParts({ text: 'see @[src/] \u00A0and @[a b.ts:L1-L2] , @[c.ts] @[review] not @[typed]', files, skills: ['review'] }), [
        'see ', { type: 'folder', name: 'src', rawPath: 'src', lineRange: undefined }, 'and ', { type: 'file', name: 'a b.ts', rawPath: 'a b.ts', lineRange: 'L1-L2' },
        ', ', { type: 'file', name: 'c.ts', rawPath: 'c.ts', lineRange: undefined }, { type: 'skill', name: 'review' }, 'not ', '@[typed]',
    ]);
    assert.deepEqual(fieldParts({ text: '', files: [], skills: [] }), []);
    assert.deepEqual(fieldParts({ text: 'as "one @[review]" and "two" @[review]', files: [], skills: ['review'], quotes: [{ quote: 'one @[review]', messageIndex: 3 }, { quote: 'gone' }, { quote: 'two' }] }), [
        'as ', { type: 'quote', quote: 'one @[review]', messageIndex: 3 }, 'and ', { type: 'quote', quote: 'two', messageIndex: undefined }, { type: 'skill', name: 'review' },
    ]);
});
