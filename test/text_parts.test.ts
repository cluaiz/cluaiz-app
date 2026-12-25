import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { drawnParts, textParts } from '../src/features/chat/utils/textParts';

const long = 'These words fill a paragraph of an answer. '.repeat(12).trim();
const code = '```ts\nconst a = 1;\n\n# not a heading\n\nplain\n```';

test('the parts are the whole text, and a short text is one part', () => {
    assert.deepEqual(textParts('Short'), ['Short']);
    const text = [long, `## Two\n\n${long}`, code, long, `- one\n- two`, long].join('\n\n'), parts = textParts(text);
    assert.ok(parts.length > 2);
    assert.equal(parts.join(''), text);
});

/** Every cut position: a part that was closed once is the same string for ever. */
const grows = (text: string, step = 1) => {
    const closed: string[] = [];
    let most = 0;
    for (let end = 1; end <= text.length; end += step) {
        const now = textParts(text.slice(0, end)), done = now.slice(0, -1);
        assert.equal(now.join(''), text.slice(0, end));
        assert.ok(done.length >= closed.length, `parts were joined again at ${end}: ${text.slice(end - 20, end)}`);
        closed.forEach((part, at) => assert.equal(done[at], part, `part ${at} changed at ${end}`));
        closed.push(...done.slice(closed.length));
        most = now.length;
    }
    return most;
};

test('while a text grows, a closed part never changes, whatever comes later', () => {
    assert.ok(grows(Array.from({ length: 8 }, (_, at) => `### Part ${at}\n\n${long}\n\n${code}\n\n1. one\n2. two`).join('\n\n')) > 5);
    const chart = '```chart\nbar\nA, 1\n```';
    for (const late of ['---', '***', '[site]: https://example.com', '[^1]: A note', 'A mark[^1] here', '<!-- a remark -->', '<!DOCTYPE html>', '<script>\n\nlet a;\n\n</script>', '<style>\n\nb {}\n\n</style>', '```html\n<!DOCTYPE html>\n<script>\n\n---\n\n</script>\n```', '- item\n\n  ```js\n  a\n\n  b\n  ```', '> ```\n> a\n\nout'])
        assert.ok(grows([long, chart, long, late, long, long].join('\n\n')) >= (late.includes('[^') ? 2 : 4), late);
});

test('data, code and remarks in the middle do not stop the cutting', () => {
    const count = (middle: string) => textParts([long, middle, long, long, long].join('\n\n')).length;
    for (const middle of ['---', '```html\n<!DOCTYPE html>\n<script>let a;</script>\n<!-- x -->\n```', '```yaml\n---\na: 1\n---\n```', '```md\n[a]: b\n[^1]: c\n```', '<!-- x -->', '[site]: https://example.com']) assert.equal(count(middle), count('Words'), middle);
    // Behind a head of data at the start as well, and never in it
    const head = `---\ntitle: x\n\n${long}\n\nwords\n---`;
    const parts = textParts([head, long, long, long].join('\n\n'));
    assert.ok(parts.length > 1 && parts[0].startsWith(head));
});

test('a code block ends as CommonMark says', () => {
    const inside = (block: string) => { const text = `${long}\n\n${block}\n\nThe end ${long}`; assert.ok(textParts(text).some(part => part.includes(block)), block.slice(0, 40)); };
    for (const no of ['- ```', '> ```', '    ```', '```js', '``', '~~~', '1. ```', 'a ```']) inside(`\`\`\`\n${no}\n\n${long}\n\nwords\n\n${long}\n\`\`\``);
    for (const yes of ['```', '   ```', '````', '```  ']) assert.ok(textParts(`\`\`\`\na\n${yes}\n\n${long}\n\n${long}\n\n${long}`).length > 1, yes);
});

/** What the page shows, without the line ends between blocks. The page takes a head of data off the first part. */
const drawn = ([first, ...more]: string[]) => [first.replace(/^---\n[\s\S]*?\n---\n?/, ''), ...more].map(text => renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, text))).join('').replace(/\n+(?=<)|(?<=>)\n+/g, '');

test('the parts together are drawn as the whole text', () => {
    const pieces = [long, `${long} See [the site][Site] and [site].`, '[site]: https://example.com "T"', '---', '***', '## Head', code, '- one\n\n  ```js\n  a\n\n  b\n  ```\n- two', '1. one\n\n   ```\n   - ```\n\n   x\n   ```\n\n2. two', '- ```\n  a\nout', '> ```\n> a\n\nout', '> quoted\nlazy', '| a | b |\n|---|---|\n| 1 | 2 |',
        '<!-- x\n\nwords\n\n-->', '<pre>\n\nwords\n\n</pre>', '<details>\n\nwords\n\n</details>', '```md\n- ```\n\nwords\n\n~~~\n\nmore\n```', '~~~\n```\n\nwords\n~~~', 'A mark[^1].', '[^1]: The note', '    code\n\n    more', '- a\n  - b\n\n    ```\n    c\n\n    d\n    ```', '**Bold** words', '\\[site] and `[site]`'];
    let seed = 7, cut = 0;
    const next = (most: number) => (seed = seed * 48271 % 2147483647) % most;
    for (let run = 0; run < 400; run += 1) {
        const text = Array.from({ length: 4 + next(9) }, () => pieces[next(pieces.length)]).join('\n\n'), parts = drawnParts(text);
        cut += Number(parts.length > 1);
        assert.equal(drawn(parts), drawn([text]), text);
    }
    assert.ok(cut > 100, `${cut} texts were cut`);
});

test('a link target that comes at the end reaches the part that uses it, and no other one', () => {
    const text = [`See [the site][1]. ${long}`, long, long, `[1]: https://example.com`].join('\n\n'), parts = drawnParts(text);
    assert.ok(parts.length > 2);
    assert.match(parts[0], /\[1\]: https:\/\/example\.com$/);
    assert.equal(parts[1], textParts(text)[1]);
    // Behind an open code block the line would be code
    assert.doesNotMatch(drawnParts(`[1]: https://a.b\n\n${long}\n\n${long}\n\n\`\`\`\n[1]\n`).at(-1)!, /https/);
});

test('a fence, a list, a table and a quotation are never cut', () => {
    const fence = `\`\`\`\`md\n${long}\n\n\`\`\`\n\n${long}\n\`\`\`\n\n${long}\n\`\`\`\``;
    const list = `- one\n\n  ${long}\n\n  ${long}\n\n- two\n\n    deep\n\n1. three`;
    for (const block of [fence, list, `> ${long}\n>\n> ${long}`, `| a |\n|---|\n${`| ${long} |\n`.repeat(3)}`]) {
        const parts = textParts(`${long}\n\n${block}\n\nThe end ${long}`);
        assert.ok(parts.some(part => part.includes(block)), block.slice(0, 20));
    }
});

test('from the first mark of a note on the text stays whole', () => {
    const parts = textParts([long, long, 'A mark[^1].', long, long, long, '[^1]: A note'].join('\n\n'));
    assert.equal(parts.length, 3);
    assert.ok(parts[2].startsWith('A mark') && parts[2].endsWith('[^1]: A note'));
});
