import { createHash } from 'node:crypto';
// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readSentFiles } from '../src/features/library/hooks/useSentFiles';
import { documentLines, tableRows, drawingFile, inTurn, withPreview } from '../src/features/library/cardPreview';
import { countGroups, fileName, filtered, groupOf, kindWord, madeAsset, whenWords, sentAssets, type Names } from '../src/features/library/libraryList';
import { filterLibraryAssets } from '../src/features/library/components/LibraryAssetParts';
import { belongsTo } from '../src/features/library/homeArtifacts';
import { removeSent } from '../src/features/library/sentFile';
import { artifactOfView, artifactView, ARTIFACTS_VIEW } from '../src/features/notebook/workNavigation';
import { loadArtifacts, useArtifactItems } from '../src/store/library/useArtifactItems';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import type { SentFile } from '../src/api/engine/chat/chatHistory.api';
import type { ArtifactItem } from '../src/api/engine/artifacts/artifacts.api';
import { FakeArtifacts } from './helpers/fakeArtifacts';

const names: Names = { chat: id => ({ c: 'Budget talk', d: '' } as Record<string, string>)[id], project: id => id === 'p' ? 'Office move' : undefined };
const item = (more: Partial<ArtifactItem>): ArtifactItem => ({ id: 'a', title: 'Plan', type: 'page', extension: 'html', size: 10, version: 1, created: '2026-12-25T09:00:00Z', updated: '2026-12-25T09:00:00Z', starred: false, pinned: false, session_id: 'c', message_id: 'm', ...more });
const file = (more: Partial<SentFile>): SentFile => ({ session_id: 'c', message_id: 'm', name: 'budget.pdf', type: 'application/pdf', size: 5, date: '2026-12-25T09:00:00Z', ...more });
const sent = (files: SentFile[]) => sentAssets(files, names, async () => '', chat => chat === 'c' ? 'p' : undefined);

test('a sent file is grouped by its name, and by its media type without a known ending', () => {
    assert.deepEqual([['png', ''], ['csv', 'text/plain'], ['pdf', ''], ['html', ''], ['', 'image/png'], ['', 'text/plain'], ['mp3', 'audio/mpeg'], ['zip', '']].map(([ending, type]) => groupOf(ending, type)),
        ['pictures', 'data', 'documents', 'pages', 'pictures', 'documents', 'other', 'other']);
});

test('the same file sent twice is one entry with both places; another file of that name is another entry', () => {
    const list = sent([file({ ref: 'r1' }), file({ ref: 'r1', session_id: 'd', message_id: 'n' }), file({ ref: 'r2' }), file({ name: 'x.png', type: 'image/png' })]);
    assert.deepEqual(list.map(({ name, usages, project }) => [name, usages.map(({ sessionTitle }) => sessionTitle), project]),
        [['budget.pdf', ['Budget talk', 'Untitled Chat'], 'Office move'], ['budget.pdf', ['Budget talk'], 'Office move'], ['x.png', ['Budget talk'], 'Office move']]);
    assert.equal(new Set(list.map(({ id }) => id)).size, 3);
    assert.equal(list[2].thumb, undefined, 'without a ref there is no picture to read');
});

test('filters: Trash stands alone, and the counts follow the filter', () => {
    const all = [madeAsset(item({}), names), madeAsset(item({ id: 'b', type: 'document', starred: true, session_id: 'gone' }), names), madeAsset(item({ id: 'x', type: 'table', starred: true, deleted: '2026-12-25T10:00:00Z' }), names), ...sent([file({})])];
    const ids = (filter: Parameters<typeof filtered>[1]) => filtered(all, filter).map(({ id }) => id);
    assert.deepEqual([ids('all').length, ids('made'), ids('sent').length, ids('starred'), ids('trash')], [3, ['a', 'b'], 1, ['b'], ['x']]);
    assert.deepEqual(countGroups(filtered(all, 'all')), { all: 3, documents: 2, pictures: 0, pages: 1, data: 0, other: 0 });
    assert.deepEqual(all[1].usages, [], 'a chat that is gone is not offered');
});

test('a project lists its own items, Personal those of no project', () => {
    const all = [item({ project_id: 'p' }), item({ id: 'b', project_id: 'q' }), item({ id: 'c', project_id: null }), item({ id: 'd' })];
    const of = (projectId?: string) => all.filter(one => belongsTo({ projectId, name: '' }, one)).map(({ id }) => id);
    assert.deepEqual([of('p'), of('q'), of('gone'), of()], [['a'], ['b'], [], ['c', 'd']]);
});

test('a card says the kind and the time in plain words', () => {
    const words = (more: Partial<ArtifactItem>) => kindWord(madeAsset(item(more), names));
    assert.deepEqual([words({}), words({ type: 'drawing', extension: 'svg' }), words({ type: 'file', extension: 'pdf' }), words({ type: 'file', extension: 'mp4' }), words({ type: 'file', extension: 'mp3' }), words({ type: 'file', extension: '' })], ['Web page', 'Drawing', 'PDF', 'Video', 'Sound', 'File']);
    assert.deepEqual(sent([file({ name: 'a.docx', type: '' }), file({ name: 'b.mp3', type: 'audio/mpeg' }), file({ name: 'c.png', type: 'image/png' }), file({ name: 'd', type: '' })]).map(kindWord), ['Word document', 'Sound', 'Picture', 'File']);
    const now = Date.parse('2026-12-28T12:00:00Z');
    assert.deepEqual([whenWords(0, now), whenWords(now - 1000, now)], ['', 'just now']);
    assert.match(whenWords(now - 400 * 86_400_000, now), /2025/);
    assert.doesNotMatch(whenWords(now - 30 * 86_400_000, now), /2026/);
});

test('the first lines of a text stand without its marks', () => {
    assert.deepEqual(documentLines('---\n# Office **move**\n\n- [x] Book [the van](https://a.b/c)\n| What | Price |\n|---|---|\n```\ncode\n<b>bold</b> end'),
        [{ text: 'Office move', heading: true }, { text: '\u2022 Book the van' }, { text: 'What \u00b7 Price' }, { text: 'code' }, { text: 'bold end' }]);
    assert.equal(documentLines(Array(500).fill('a line').join('\n')).length, 14);
    assert.deepEqual(documentLines(' \n\n'), []);
});

test('only what can be shown is read, and nothing too big', () => {
    const can = (more: Partial<ArtifactItem>) => { const { thumb, glance } = withPreview(madeAsset(item(more), names)); return [Boolean(thumb), Boolean(glance)]; };
    assert.deepEqual([can({}), can({ type: 'document', extension: 'md' }), can({ type: 'drawing', extension: 'svg' }), can({ type: 'table', extension: 'csv' }), can({ type: 'table', extension: 'xlsx' }), can({ type: 'document', extension: 'pdf' }), can({ size: 2_000_000 })],
        [[false, true], [false, true], [true, false], [false, true], [false, false], [false, false], [false, false]]);
    assert.deepEqual(sent([file({ name: 'a.md', ref: 'r' }), file({ name: 'a.md' }), file({ name: 'a.pdf', ref: 'r' })]).map(one => Boolean(withPreview(one).glance)), [true, false, false]);
    assert.match(drawingFile('<svg viewBox="0 0 1 1"/>'), /xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.equal(drawingFile('<svg xmlns="x"/>'), '<svg xmlns="x"/>');
});

test('contents are read four at a time, one that fails holds up nothing, and one no longer wanted is not read', async () => {
    let now = 0, most = 0, read = 0;
    const work = (at: number) => async () => { read++; most = Math.max(most, ++now); await new Promise(done => setTimeout(done, 2)); now--; if (at === 3) throw new Error('gone'); return at; };
    const all = await Promise.allSettled(Array.from({ length: 30 }, (_, at) => inTurn(work(at), () => at < 20)));
    assert.deepEqual([most, read, all[3].status, all.slice(20).every(one => one.status === 'fulfilled' && one.value === undefined)], [4, 20, 'rejected', true]);
    assert.equal(await inTurn(work(1)), 1);
});

test('search looks in the name, the project and the chat', () => {
    const all = [madeAsset(item({ project_id: 'p' }), names), madeAsset(item({ id: 'b', title: 'Logo', session_id: null }), names)];
    const found = (query: string) => filterLibraryAssets(all, 'all', query, 'newest').map(({ id }) => id);
    assert.deepEqual([found('office move'), found('logo'), found('budget'), found('nothing')], [['a'], ['b'], ['a'], []]);
});

test('a downloaded file has a name every system takes', () => {
    assert.deepEqual([fileName('Plan: a/b?', 'html'), fileName('...', 'md'), fileName('Bericht für März', '')], ['Plan-a-b.html', 'file.md', 'Bericht-für-März']);
});

test('the views of the Artifacts page', () => {
    assert.deepEqual([artifactOfView(ARTIFACTS_VIEW), artifactOfView(artifactView('a_1')), artifactOfView('mode:artifacts'), artifactOfView('all')], [null, 'a_1', undefined, undefined]);
});

function serve(t: TestContext, engine: FakeArtifacts) {
    t.mock.method(globalThis, 'fetch', async (_: unknown, options: any) => Response.json(engine.answer(JSON.parse(options.body))));
}

test('the sent files are read page by page and again while the Engine builds the list; no message is read', async t => {
    const engine = new FakeArtifacts();
    engine.files = Array.from({ length: 1100 }, (_, at) => file({ name: `f${at}.pdf`, message_id: `m${at}` }));
    engine.building = 2;
    serve(t, engine);
    const seen: [number, boolean][] = [];
    await readSentFiles((files, building) => seen.push([files.length, building]), new AbortController().signal);
    assert.deepEqual(seen.at(-1), [1100, false]);
    assert.ok(seen.every(([count], at) => !at || count >= seen[at - 1][0]), `never shorter: ${seen}`);
    assert.ok(seen.slice(0, -1).every(([count, building]) => building || count === 1100));
    assert.deepEqual([...new Set(engine.asked.map(({ method }) => method))], ['sessions.files']);
});

test('leaving the page ends the reading', async t => {
    const engine = new FakeArtifacts(), stop = new AbortController();
    engine.files = [file({})]; engine.building = 1000;
    serve(t, engine);
    const reading = readSentFiles(() => {}, stop.signal);
    await new Promise(done => setTimeout(done, 100));
    stop.abort();
    await reading;
    const { length } = engine.asked;
    await new Promise(done => setTimeout(done, 1000));
    assert.equal(engine.asked.length, length);
});

test('more items than one page are all read, those in Trash too', async t => {
    const engine = new FakeArtifacts();
    engine.chats.add('c');
    for (let at = 0; at < 1203; at++) engine.reply('artifacts.save', { session_id: 'c', key: `k${at}`, title: `T${at}`, type: 'page', extension: 'html', text: 'x' });
    for (const { id } of engine.items.slice(0, 3)) engine.reply('artifacts.delete', { id });
    serve(t, engine);
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 9900 });
    await loadArtifacts();
    const { items, status } = useArtifactItems.getState();
    assert.deepEqual([status, Object.keys(items).length, Object.values(items).filter(({ deleted }) => deleted).length], ['ready', 1203, 3]);
});

test('a sent file is taken out of its message only', async t => {
    const row = (id: string) => ({ id, sender: 'user', text: id, attachments: [{ name: 'budget.pdf' }, { name: 'other.pdf' }], parts: [{ type: 'text', text: id }, { type: 'file_url', file_url: { name: 'budget.pdf', url: 'x' } }] });
    const written: any[] = [];
    t.mock.method(chatStorageManager, 'loadSessionMessages', async () => [row('m'), row('n')] as any);
    t.mock.method(chatStorageManager, 'saveMessages', async (chat: string, messages: any[]) => { written.push([chat, messages]); });
    useChatStore.setState({ sessions: { c: { id: 'c', messages: [] } } } as any);
    await removeSent(file({ size: 0, type: '' }), [{ sessionId: 'c', sessionTitle: '', messageId: 'm', timestamp: 0 }]);
    assert.equal(written.length, 1);
    assert.deepEqual(written[0][1].map(({ id, attachments, parts }: any) => [id, attachments, parts]), [['m', [{ name: 'other.pdf' }], [{ type: 'text', text: 'm' }]]]);
    assert.deepEqual(useChatStore.getState().sessions.c.messages, [], 'the chat is not loaded for it');
});

test('two sent pictures with one name: only the chosen one goes, also out of the parts', async t => {
    const picture = (url: string, size: number) => ({ name: 'image.png', type: 'image/png', size, previewUrl: url }), written: any[] = [];
    t.mock.method(chatStorageManager, 'loadSessionMessages', async () => [{ id: 'm', sender: 'user', text: 'Compare', attachments: [picture('data:red', 201), picture('data:blue', 177)],
        parts: [{ type: 'image_url', image_url: { url: 'data:red' } }, { type: 'image_url', image_url: { url: 'data:blue' } }, { type: 'text', text: 'Compare' }] }] as any);
    t.mock.method(chatStorageManager, 'saveMessages', async (_: string, messages: any[]) => { written.push(...messages); });
    useChatStore.setState({ sessions: {} } as any);
    const [red] = sent([file({ name: 'image.png', type: 'image/png', size: 201 }), file({ name: 'image.png', type: 'image/png', size: 177 })]);
    await removeSent(red.file!, red.usages);
    assert.deepEqual(written[0].attachments.map(({ size }: any) => size), [177]);
    assert.deepEqual(written[0].parts.map((part: any) => part.image_url?.url ?? part.text), ['data:blue', 'Compare']);
});

test('a file inside its message is found by the hash the Engine lists, also beside one of the same name and size', async t => {
    const red = Buffer.from('red!'), blue = Buffer.from('blue'), url = (bytes: Buffer) => `data:image/png;base64,${bytes.toString('base64')}`, written: any[] = [];
    const picture = (bytes: Buffer) => ({ name: 'image.png', type: 'image/png', size: 4, previewUrl: url(bytes) });
    const row = () => ({ id: 'm', sender: 'user', text: 'Compare', attachments: [picture(red), picture(blue)], parts: [red, blue].map(bytes => ({ type: 'image_url', image_url: { url: url(bytes) } })) });
    t.mock.method(chatStorageManager, 'loadSessionMessages', async () => [row()] as any);
    t.mock.method(chatStorageManager, 'saveMessages', async (_: string, messages: any[]) => { written.push(...messages); });
    useChatStore.setState({ sessions: { c: { id: 'c', messages: [row()] } } } as any);
    const [asset] = sent([file({ name: 'image.png', type: 'image/png', size: 4, ref: `sha256:${createHash('sha256').update(blue).digest('hex')}` })]);
    await removeSent(asset.file!, asset.usages);
    for (const message of [written[0], useChatStore.getState().sessions.c.messages[0]] as any[]) {
        assert.deepEqual(message.attachments.map(({ previewUrl }: any) => previewUrl), [url(red)]);
        assert.deepEqual(message.parts.map((part: any) => part.image_url.url), [url(red)]);
    }
});

test('sound and video, whose content is only a part for the model, are taken out with that part; a screen recording too', async t => {
    const bytes = (text: string) => Buffer.from(text), url = (type: string, text: string) => `data:${type};base64,${bytes(text).toString('base64')}`, hash = (text: string) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
    const row = () => ({ id: 'm', sender: 'user', text: 'Listen', attachments: [{ name: 'one.mp3', type: 'audio/mpeg', size: 3 }, { name: 'two.mp3', type: 'audio/mpeg', size: 3 },
        { name: 'film.mp4', type: 'video/mp4', size: 4, previewUrl: 'blob:http://localhost/1' }, { name: 'screen.mp4', type: 'video/mp4', size: 6, previewUrl: url('video/mp4', 'screen') }],
        parts: [{ type: 'audio_url', audio_url: { url: url('audio/mpeg', 'one') } }, { type: 'audio_url', audio_url: { url: url('audio/mpeg', 'two') } },
            { type: 'video_url', video_url: { url: url('video/mp4', 'film') } }, { type: 'video_url', video_url: { url: url('video/mp4', 'screen') } }, { type: 'text', text: 'Listen' }] });
    for (const [name, type, content] of [['two.mp3', 'audio/mpeg', 'two'], ['film.mp4', 'video/mp4', 'film'], ['screen.mp4', 'video/mp4', 'screen']]) {
        const written: any[] = [];
        t.mock.method(chatStorageManager, 'loadSessionMessages', async () => [row()] as any);
        t.mock.method(chatStorageManager, 'saveMessages', async (_: string, messages: any[]) => { written.push(...messages); });
        useChatStore.setState({ sessions: {} } as any);
        const [asset] = sent([file({ name, type, size: content.length, ref: hash(content) })]);
        await removeSent(asset.file!, asset.usages);
        assert.deepEqual(written.map(({ attachments, parts }) => [attachments.map((one: any) => one.name), parts.length]), [[row().attachments.map(one => one.name).filter(one => one !== name), 4]], name);
        assert.ok(!JSON.stringify(written).includes(bytes(content).toString('base64')), `${name}: its content is gone too`);
    }
});

test('a file that cannot be found in its message is not said to be removed; one that is gone already is', async t => {
    const written: any[] = [];
    t.mock.method(chatStorageManager, 'loadSessionMessages', async () => [{ id: 'm', sender: 'user', text: '', attachments: [{ name: 'budget.pdf', size: 9, type: 'application/pdf' }] }] as any);
    t.mock.method(chatStorageManager, 'saveMessages', async (_: string, messages: any[]) => { written.push(...messages); });
    useChatStore.setState({ sessions: {} } as any);
    const [asset] = sent([file({ ref: `sha256:${'0'.repeat(64)}` })]), [gone] = sent([file({ name: 'gone.pdf' })]);
    await assert.rejects(removeSent(asset.file!, asset.usages), /Nothing was removed/);
    await removeSent(gone.file!, gone.usages);
    assert.deepEqual(written, []);
});

test('the first rows of a table: quotes, the sign between cells, and never more than a card holds', () => {
    assert.deepEqual(tableRows('\uFEFFname,price\r\n"Van, large","3 ""days"""\r\n\r\n'), [['name', 'price'], ['Van, large', '3 "days"']]);
    assert.deepEqual(tableRows('name;price\nVan;3,50'), [['name', 'price'], ['Van', '3,50']]);
    assert.deepEqual(tableRows('a\tb, c', true), [['a', 'b, c']]);
    const big = tableRows(Array.from({ length: 5000 }, () => 'x'.repeat(100) + ',1,2,3,4,5,6').join('\n'));
    assert.deepEqual([big.length, big[0].length, big[0][0].length], [9, 5, 60]);
    assert.deepEqual([tableRows(''), tableRows('"never closed')], [[], [['never closed']]]);
});
