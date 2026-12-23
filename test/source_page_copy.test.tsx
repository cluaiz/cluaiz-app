import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownRenderer } from '../packages/ui/src/markdown/MarkdownRenderer';
import { CopyText } from '../src/features/sources/CopyText';
import { pageBody, pageText } from '../src/features/sources/pageText';

const PAGE = 'https://acme.com/help/start';
const shows = (text: string) => renderToStaticMarkup(<CopyText url={PAGE} text={pageBody(pageText({ url: PAGE, title: 'x' }, text, 'now'))} />);

test('a page copy loads nothing from its website, however a picture is written', () => {
    for (const text of ['![a](https://t.r/1.png)', '!![a](https://t.r/1.png)', '!\\![a](https://t.r/1.png)', '![a][r]\n\n[r]: https://t.r/1.png', '[![a](https://t.r/1.png)](https://acme.com)',
        '| ![a](https://t.r/1.png) |\n|---|\n| x |', '<img src="https://t.r/1.png">', '<iframe src="https://t.r"></iframe>'])
        assert.doesNotMatch(shows(text), /<(img|iframe|video|source|link|script|object|embed)\b|url\(/, text);
    assert.match(shows('See ![the red shoe](https://t.r/1.png) here'), /the red shoe/);
    assert.match(shows('```md\n![a](b.png)\n```').replace(/<[^>]+>/g, ''), /!\[a\]\(b\.png\)/, 'code stays as it is written');
});

test('a link in a page copy leads to its website, never into the App', () => {
    const leads = (text: string) => /<a [^>]*href="([^"]*)"/.exec(shows(text))?.[1];
    assert.equal(leads('[x](/admin)'), 'https://acme.com/admin');
    assert.equal(leads('[x](returns.html)'), 'https://acme.com/help/returns.html');
    assert.equal(leads('[x](../a?b=1#c)'), 'https://acme.com/a?b=1#c');
    assert.equal(leads('[x](#sizes)'), 'https://acme.com/help/start#sizes');
    assert.equal(leads('[x](https://ok.com/a)'), 'https://ok.com/a');
    assert.equal(leads('[x](mailto:a@acme.com)'), 'mailto:a@acme.com');
    for (const text of ['[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html,1)', '[x](file:///C:/a.md)', '[x]()']) assert.equal(leads(text), undefined, text);
});

test('other Markdown keeps its pictures and links', () => {
    const chat = (content: string) => renderToStaticMarkup(<MarkdownRenderer content={content} />);
    assert.match(chat('![a](https://ok.com/1.png)'), /<img [^>]*src="https:\/\/ok\.com\/1\.png"/);
    assert.match(chat('[x](/docs)'), /href="\/docs"/);
});
