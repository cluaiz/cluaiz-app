import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';

/** What stands before each item */
const marks = (content: string) => [...renderToStaticMarkup(<MarkdownRenderer content={content} />).matchAll(/<li[^>]*><span[^>]*>([^<]*)<\/span>/g)].map(found => found[1]);

test('a numbered list shows its numbers, and points inside it stay points', () => {
    assert.deepEqual(marks('1. Tea\n2. Coffee\n   - with milk\n   - without\n3. Water'), ['1.', '2.', '■', '■', '3.']);
});
test('a list that begins later goes on from there, also inside points', () => {
    assert.deepEqual(marks('9. Nine\n10. Ten'), ['9.', '10.']);
    assert.deepEqual(marks('- one\n  1. first\n  2. second\n- two'), ['■', '1.', '2.', '■']);
});
