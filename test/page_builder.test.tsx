import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup as draw } from 'react-dom/server';
import {
    ELEMENT_CATALOG, PAGE_ICON_SUGGESTED, PAGE_TEMPLATES, PageAssetsProvider, PageBody, PageBuilder, PageGlyph, buildStarterPages, coverApex, coverPath, createElementBlock,
    deleteBlockFromTree, duplicateBlockInTree, findBlock, findBlockLocation, getPageIconName, indicatorPlace, insertBlockAt, isFixedPage, moveBlockByDelta, moveBlockInTree, putPageBack, removePage, removedText,
    updateBlockInTree, type BuilderPage, type PageBlock, type PageContent, type PageCoverLook,
} from '@cluaiz/page-builder';
import { ICON_NAMES } from '@cluaiz/ui/picker';
import { resetOptions } from '../packages/page-builder/src/BuilderBar';

const box = (id: string, children: PageBlock[] = []): PageBlock => ({ id, kind: 'container', enabled: true, children });
const text = (id: string): PageBlock => ({ id, kind: 'text', enabled: true, title: id });
const TREE = [text('a'), box('b', [text('c'), box('d', [text('e')])]), text('f')];
const ids = (blocks: PageBlock[]): unknown[] => blocks.map(block => block.children ? [block.id, ids(block.children)] : block.id);
const CONTENT: PageContent = { name: 'Garden Shop', subtitle: 'Open today', placeholder: 'Ask', tagline: '', email: 'a@example.com', website: 'example.com', shortcuts: [], highlights: [], faqs: [], attachments: false };
const COVER: PageCoverLook = { hero: { id: 'h', kind: 'hero', enabled: true }, style: 'brand', logoAlign: 'center', curvePct: -40, banners: [], autoSlide: false, intervalSec: 6, transitionMs: 1200, effect: 'fade', indicatorPos: 'auto', indicatorStyle: 'dots' };
const page = (blocks: PageBlock[], more: Partial<BuilderPage> = {}): BuilderPage => ({ id: 'p', kind: 'custom', label: 'Page', icon: 'layers', enabled: true, blocks, ...more });
const body = (blocks: PageBlock[], more: object = {}) => draw(<PageBody content={CONTENT} cover={COVER} page={page(blocks)} readOnly onRunAction={() => {}} {...more} />);

test('a block is found, changed and removed at any depth, and the old tree stays as it was', () => {
    const before = JSON.stringify(TREE);
    assert.equal(findBlock(TREE, 'e')?.title, 'e');
    assert.deepEqual([findBlockLocation(TREE, 'e')?.parentId, findBlockLocation(TREE, 'f')?.index, findBlockLocation(TREE, 'x')], ['d', 2, null]);
    assert.equal(findBlock(updateBlockInTree(TREE, 'e', { title: 'new' }), 'e')?.title, 'new');
    assert.deepEqual(ids(deleteBlockFromTree(TREE, 'd')), ['a', ['b', ['c']], 'f']);
    assert.equal(JSON.stringify(TREE), before);
});

test('a block is put in, moved and stepped to the place that was asked for', () => {
    assert.deepEqual(ids(insertBlockAt(TREE, 'd', 0, text('n'))), ['a', ['b', ['c', ['d', ['n', 'e']]]], 'f']);
    assert.deepEqual(ids(insertBlockAt(TREE, null, null, text('n'))), ['a', ['b', ['c', ['d', ['e']]]], 'f', 'n']);
    // Down in the same list: the place is counted before the block is taken out
    assert.deepEqual(ids(moveBlockInTree(TREE, 'a', null, 2)), [['b', ['c', ['d', ['e']]]], 'a', 'f']);
    assert.deepEqual(ids(moveBlockInTree(TREE, 'a', 'd', 1)), [['b', ['c', ['d', ['e', 'a']]]], 'f']);
    // A box never goes into itself
    assert.equal(moveBlockInTree(TREE, 'b', 'd', 0), TREE);
    assert.deepEqual(ids(moveBlockByDelta(TREE, 'f', -1)), ['a', 'f', ['b', ['c', ['d', ['e']]]]]);
    assert.equal(moveBlockByDelta(TREE, 'a', -1), TREE);
});

test('a copy stands behind its block and has new ids everywhere', () => {
    const { next, newId } = duplicateBlockInTree(TREE, 'b');
    assert.equal(next[2].id, newId);
    const all: string[] = []; const walk = (list: PageBlock[]) => list.forEach(block => { all.push(block.id); walk(block.children ?? []); }); walk(next);
    assert.equal(new Set(all).size, all.length);
});

test('every element, template and starter page keeps to the saved format and is drawn', () => {
    const known = new Set(['id', 'kind', 'enabled', 'title', 'subtitle', 'body', 'bgMode', 'imageUrl', 'showVerified', 'showDynamicGreeting', 'ctaLabel', 'mediaUrl', 'layout', 'fields', 'style', 'action', 'customCss', 'hideOnMobile', 'heightPx', 'container', 'children']);
    const check = (block: PageBlock) => { for (const key of Object.keys(block)) assert.ok(known.has(key), `${block.kind}: ${key}`); block.children?.forEach(check); };
    for (const { kind } of ELEMENT_CATALOG) { const block = createElementBlock(kind); check(block); assert.equal(block.kind, kind); assert.ok(body([block]).length > body([]).length - 200, kind); }
    PAGE_TEMPLATES.forEach(template => template.build().forEach(check));
    const starter = buildStarterPages(); starter.forEach(item => item.blocks?.forEach(check));
    assert.deepEqual(starter.map(item => [item.id, isFixedPage(item)]), [['home', true], ['chat', true], ['about', false], ['contact', false]]);
});

test('visitors get no tools and no hidden block; the editor gets both', () => {
    const blocks = [text('seen'), { ...text('Secret offer'), enabled: false }];
    assert.match(body(blocks), /seen/); assert.doesNotMatch(body(blocks), /Secret offer|draggable="true"|title="Delete"/);
    const editor = body(blocks, { readOnly: false });
    assert.match(editor, /Secret offer/); assert.match(editor, /draggable="true"/); assert.match(editor, /title="Delete"/);
});

test('a saved picture path becomes the host\'s address, in a block, on the cover and as the logo', () => {
    const url = (value: string) => `store:${value}`;
    const html = draw(<PageAssetsProvider assets={{ url }}><PageBody content={{ ...CONTENT, logoUrl: 'assets/logo.png' }} cover={{ ...COVER, banners: ['assets/one.png', 'assets/two.png'] }}
        page={page([{ id: 'i', kind: 'image', enabled: true, mediaUrl: 'assets/pic.png' }])} readOnly onRunAction={() => {}} /></PageAssetsProvider>);
    for (const name of ['logo', 'one', 'two', 'pic']) assert.ok(html.includes(`src="store:assets/${name}.png"`), name);
    assert.equal(html.match(/aria-label="Banner \d"/g)?.length, 2);
    assert.match(body([{ id: 'i', kind: 'image', enabled: true, mediaUrl: 'https://example.com/x.png' }]), /src="https:\/\/example.com\/x.png"/);
});

test('the cover curve and the place of the slide dots', () => {
    assert.equal(coverPath(0), 'M0,0 L1,0 L1,1 L0,1 Z'); assert.equal(coverApex(50), 1); assert.equal(coverApex(-100), 0.76);
    assert.deepEqual([indicatorPlace('auto', -40, 'center'), indicatorPlace('auto', -60, 'center'), indicatorPlace('bottom', 0, 'left')], ['bottom-left', 'top-left', 'bottom-right']);
});

test('the builder stops at the most pages it may have, and changes nothing for a viewer', () => {
    const more = { pages: [page([], { id: 'home', kind: 'home', label: 'Home' }), page([])], onPages: () => {}, content: CONTENT, cover: COVER, chat: { greeting: 'Hi' }, size: { widthPx: 380, heightPx: 540 }, onSize: () => {}, onHideScrollbar: () => {} };
    const html = (props: object) => draw(<PageBuilder {...more} {...props} />).replace(/<!-- -->/g, '');
    const button = (markup: string, words: string) => markup.match(/<button.*?<\/button>/gs)!.find(part => part.includes(words))!;
    assert.match(html({}), /Pages 2\/7/); assert.doesNotMatch(button(html({}), 'Add page'), /disabled=""/);
    assert.match(html({ maxPages: 2 }), /Pages 2\/2/); assert.match(button(html({ maxPages: 2 }), 'Max 2'), /disabled=""/);
    const viewer = html({ canEdit: false });
    for (const words of ['Add page', 'Container', 'Text block']) { assert.match(button(viewer, words), /disabled=""/); assert.doesNotMatch(button(viewer, words), /draggable="true"/); }
});

test('a removed page comes back to its place with everything in it, and the links to it are counted', () => {
    const link = (value: string): PageBlock => ({ id: `to-${value}`, kind: 'button', enabled: true, action: { type: 'page', value } });
    const pages = [page([link('about'), box('b', [link('about'), link('chat')])], { id: 'home', kind: 'home', label: 'Home' }), page([], { id: 'chat', kind: 'chat', label: 'Chat' }),
        page([text('x'), link('about')], { id: 'about', kind: 'about', label: 'About' }), page([], { id: 'p2', label: 'More' })];
    const gone = removePage(pages, 'about');
    assert.deepEqual([gone.pages.map(one => one.id), gone.index, gone.brokenLinks], [['home', 'chat', 'p2'], 2, 2], 'a link on the removed page itself does not count');
    assert.equal(gone.pages[0], pages[0], 'the other pages are not touched');
    assert.deepEqual(putPageBack(gone.pages, pages[2], gone.index), pages);
    // Pages were added and removed in between, and Undo was pressed twice
    assert.deepEqual(putPageBack([pages[0]], pages[2], gone.index).map(one => one.id), ['home', 'about']);
    assert.equal(putPageBack(pages, pages[2], 0).length, 4);
    assert.equal(removePage([page([{ id: 's', kind: 'shortcuts', enabled: true }], { id: 'home', kind: 'home' }), pages[2]], 'about').brokenLinks, 1, 'the cards of a shortcuts block');
    assert.match(removedText(pages[2], 2), /“About” was removed\. 2 links led to it and do nothing until you choose another page for them\./);
    assert.equal(removedText(pages[2], 0), '“About” was removed.');
});

test('a page and its remove button are two buttons beside each other, so that Enter and Space reach both', () => {
    const html = draw(<PageBuilder pages={[page([], { id: 'home', kind: 'home', label: 'Home' }), page([], { id: 'a', label: 'About' })]} onPages={() => {}} content={CONTENT} cover={COVER} chat={{ greeting: 'Hi' }} size={{ widthPx: 380, heightPx: 540 }} onSize={() => {}} onHideScrollbar={() => {}} />);
    const bar = html.slice(html.indexOf('<footer'));
    assert.doesNotMatch(bar, /role="button"/);
    assert.match(bar, /<button(?:(?!<\/button>).)*About<\/span><\/button><button(?:(?!<\/button>).)*aria-label="Remove About"/s);
});

test('every row of the Reset menu does its work, and Clear is there only when there is something to clear', () => {
    const done: string[] = [], rows = (canClear: boolean) => resetOptions({ canClear, onLoadStarter: () => done.push('starter'), onResetSize: () => done.push('size'), onClearPage: () => done.push('clear') });
    rows(true).forEach(row => row.onSelect());
    assert.deepEqual(done, ['starter', 'size', 'clear']);
    assert.deepEqual(rows(false).map(row => row.value), ['starter', 'size']);
});

test('every page draws an icon, also with a picked name that the icon set does not have', () => {
    const nav = (pages: BuilderPage[]) => pages.map(one => draw(<PageGlyph page={one} />));
    for (const [at, html] of nav([...buildStarterPages(), page([], { icon: 'home', iconName: 'Home' })]).entries()) assert.match(html, /<svg/, `page ${at}`);
    assert.equal(getPageIconName(page([], { icon: 'home', iconName: 'Home' })), 'House');
    for (const name of PAGE_ICON_SUGGESTED) assert.ok(ICON_NAMES.includes(name), name);
});

test('the package names no product and no company', () => {
    const folder = 'packages/page-builder/src/';
    for (const file of readdirSync(folder)) assert.doesNotMatch(readFileSync(folder + file, 'utf8').replace(/@cluaiz\/ui/g, ''), /cluaiz|elementor/i, file);
});
