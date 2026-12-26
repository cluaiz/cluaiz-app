import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatWindow } from '../packages/ui/src/chat/ChatWindow';
import { followsMessage, messageWords, type ChatWindowMessage } from '../packages/ui/src/chat/ChatWindowMessages';
import { ChatWindowMessageView } from '../packages/ui/src/chat/ChatWindowMessages';
import { ChatListRow, type ChatListRowProps } from '../packages/ui/src/chat/ChatListRow';
import { ChatSelectionBar } from '../packages/ui/src/chat/ChatSelectionBar';
import { rowAfterKey } from '../packages/ui/src/chat/useChatRowKeys';
import { ChatPersonLabel } from '../packages/ui/src/chat/ChatPersonLabel';
import { Avatar } from '../packages/ui/src/display/Avatar';
import { ChatRibbon, PLAIN_RIBBON, TAG_COLORS, ribbonColorOf } from '../packages/ui/src/display/ChatRibbon';

const html = (message: Partial<ChatWindowMessage>, follows?: boolean) => renderToStaticMarkup(<ChatWindowMessageView index={0} follows={follows} message={{ id: 'm', role: 'assistant', text: 'Hello', ...message }} />);
/** What can be read, with the words for a screen reader. */
const words = (markup: string) => markup.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
const visitor = { kind: 'visitor' } as const, ai = { kind: 'ai', name: 'Assistant' } as const, asha = { kind: 'team', name: 'Asha' } as const;

test('a message without the new fields is a question or an answer as before', () => {
    for (const role of ['user', 'assistant'] as const) assert.doesNotMatch(html({ role, time: '10:05' }), /data-chat-(from|system|form)/);
    assert.match(html({ role: 'user', text: 'x' }), /rounded-tr-none/);
});

test('the visitor stands on the left, the AI and the team on the right, each with its writer', () => {
    const left = html({ from: visitor }), robot = html({ role: 'user', from: ai }), person = html({ role: 'user', from: asha });
    assert.match(left, /data-chat-from="visitor"[^>]*items-start/);
    assert.match(robot, /data-chat-from="ai"[^>]*items-end/);
    assert.match(person, /data-chat-from="team"[^>]*items-end/);
    assert.deepEqual([left, robot, person].map(words), ['Visitor Hello', 'Assistant Hello', 'Asha Hello']);
    // The next one of the same writer: the name is only for a screen reader
    assert.match(html({ role: 'user', from: asha }, true), /<span class="sr-only">Asha<\/span>/);
});

test('only the text of the AI is Markdown, and a long one is not folded', () => {
    const long = 'word '.repeat(2000), text = '**bold** <img src=x> [link](https://example.com)';
    assert.match(html({ role: 'user', from: ai, text }), /<strong/);
    for (const from of [visitor, asha]) assert.match(html({ from, text }), /\*\*bold\*\* &lt;img src=x&gt; \[link\]\(https:\/\/example\.com\)/);
    assert.doesNotMatch(html({ role: 'user', from: ai, text: long }), /max-h-|Show more/);
    // Words of a visitor that look like an error of the AI chat are only words
    assert.doesNotMatch(html({ from: visitor, text: 'Request failed: help' }), /Not sent/);
});

test('how far a message has come, and one that was not sent', () => {
    for (const [delivery, sign, word] of [['sending', 'clock', 'Sending'], ['sent', 'check', 'Sent'], ['delivered', 'check-check', 'Delivered'], ['read', 'check-check', 'Read']] as const) {
        const row = html({ role: 'user', from: asha, time: '10:05', delivery });
        assert.match(row, new RegExp(`lucide-${sign}[ "]`), delivery);
        assert.equal(words(row), `Asha Hello 10:05 ${word}`);
    }
    // "Read" can be seen, so it is not told from "Delivered" by a colour
    assert.doesNotMatch(html({ role: 'user', from: asha, delivery: 'read' }), /sr-only">Read/);
    assert.equal(words(html({ role: 'user', from: asha, delivery: 'sending', failed: true, onRetry() {} })), 'Asha Hello Not sent Try again');
    assert.equal(words(html({ role: 'user', from: asha, failed: true })), 'Asha Hello Not sent');
});

test('a private note says so on each one', () => {
    for (const follows of [false, true]) {
        const note = html({ role: 'user', from: asha, privateNote: true }, follows);
        assert.equal(words(note), 'Private note, Asha Hello');
        assert.match(note, /border-dashed/);
        assert.doesNotMatch(note, /chat-bubble-bg-my/);
    }
});

test('a form, a line of the system, a reply and files', () => {
    const form = { title: 'Book a visit', rows: [{ label: 'Name', value: 'Ravi' }, { label: 'Day', value: ' ' }] };
    assert.equal(words(html({ from: visitor, text: '', form })), 'Visitor Sent the form “Book a visit” Name Ravi Day No answer');
    assert.equal(messageWords({ id: 'f', role: 'assistant', text: '', form }), 'Book a visit\nName: Ravi\nDay:  ');
    const line = html({ text: 'Asha joined', system: true });
    assert.equal(words(line), 'Asha joined');
    assert.match(line, /data-chat-system/);
    const reply = html({ from: visitor, replyTo: { from: 'Asha', text: 'Which day?' }, attachments: [{ id: 'a', name: 'plan.pdf', size: 10, type: 'application/pdf' }] });
    assert.match(words(reply), /Asha Which day\? Hello/);
    assert.match(reply, /plan\.pdf/);
});

test('messages of one writer belong together, a note and a system line never join', () => {
    const m = (from: ChatWindowMessage['from'], over: Partial<ChatWindowMessage> = {}): ChatWindowMessage => ({ id: '1', role: from?.kind === 'visitor' ? 'assistant' : 'user', text: 'a', from, ...over });
    assert.equal(followsMessage(m(asha), m(asha)), true);
    for (const [a, b] of [[undefined, m(asha)], [m(ai), m(asha)], [m({ kind: 'team', name: 'Vikas' }), m(asha)], [m(asha), m(asha, { privateNote: true })], [m(asha, { system: true }), m(asha)], [m(undefined), m(undefined)]] as const)
        assert.equal(followsMessage(a, b), false);
});

test('the sign that somebody writes stands behind the messages and is said', () => {
    const list = [{ id: '1', role: 'assistant' as const, text: 'Hi', from: visitor }];
    const row = renderToStaticMarkup(<ChatWindow messages={list} typing={{ kind: 'visitor', name: 'Ravi' }} showComposer={false} />);
    assert.match(row, /Hi[\s\S]*data-chat-typing="visitor"[\s\S]*aria-label="Ravi is typing"/);
    assert.doesNotMatch(renderToStaticMarkup(<ChatWindow messages={list} showComposer={false} />), /data-chat-typing/);
});

test('an avatar: the letter, the picture, nobody known, and here now', () => {
    for (const [name, letter] of [['Ravi Kumar', 'R'], ['élodie', 'É'], ['\u0915\u094d\u0937\u092e\u093e', '\u0915\u094d\u0937'], ['\u092a\u094d\u0930\u093f\u092f\u093e', '\u092a\u094d\u0930\u093f']]) assert.equal(words(renderToStaticMarkup(<Avatar name={name} />)), letter);
    for (const name of [undefined, '', '+91 98000 00000']) assert.match(renderToStaticMarkup(<Avatar name={name} />), /lucide-ghost/);
    assert.match(renderToStaticMarkup(<Avatar name="R" picture="https://example.com/r.png" />), /<img src="https:\/\/example\.com\/r\.png" alt=""/);
    assert.equal(words(renderToStaticMarkup(<Avatar name="Ravi" online />)), 'R Online');
});

const listRow = (more: Partial<ChatListRowProps> = {}) => renderToStaticMarkup(<ChatListRow id="s1" title="Ravi" text="Hello" onOpen={() => {}} {...more} />);
test('a row of the list has a menu only when there is something to do, and can be found by its id', () => {
    assert.doesNotMatch(listRow(), /More for/);
    assert.match(listRow({ onMenu() {} }), /aria-label="More for Ravi"/);
    assert.match(listRow(), /data-chat-row="s1"/);
    for (const [delivery, word] of [['sending', 'Sending'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['read', 'Read']] as const) assert.match(words(listRow({ delivery, by: 'You' })), new RegExp(`${word}\\. You: Hello`));
});

/** WCAG contrast of two hex colours, written apart from the code under test. */
const contrast = (a: string, b: string) => {
    const light = (hex: string) => [0.2126, 0.7152, 0.0722].reduce((sum, share, at) => {
        const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex, part = parseInt(full.slice(1 + at * 2, 3 + at * 2), 16) / 255;
        return sum + share * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
    }, 0);
    const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
};
test('a ribbon can be read: 4.5:1 for each colour, the colours of the theme without one, no 9px text', () => {
    for (const [name, { bg, text }] of Object.entries(TAG_COLORS)) assert.ok(contrast(bg, text) >= 4.5, `${name}: ${contrast(bg, text).toFixed(2)}`);
    const plain = renderToStaticMarkup(<ChatRibbon tags={['VIP']} />);
    assert.match(plain, /var\(--text-primary\)/);
    assert.doesNotMatch(plain, /#[0-9a-f]{3}|text-\[/);
    assert.match(plain, /text-2xs/);
    assert.match(renderToStaticMarkup(<ChatRibbon tags="Deal:urgent" />), /#ef4444/);
});

test('the name of a person has the full line height, so that the signs over and under Hindi letters are not cut', () => {
    const label = renderToStaticMarkup(<ChatPersonLabel title="सुनीता" note="Online" />), name = /<span dir="auto" class="([^"]*)"/.exec(label)![1];
    assert.match(name, /truncate/);
    assert.doesNotMatch(name, /leading-(tight|none|snug)/);
});

test('a list can have one Tab stop, and the keys stay inside it', () => {
    assert.match(listRow(), /tabindex="0"/i);
    assert.match(listRow({ tabStop: false }), /data-chat-row="s1"/);
    assert.doesNotMatch(listRow({ tabStop: false }), /tabindex="0"/i);
    assert.deepEqual([rowAfterKey('ArrowDown', 4, 6, 3), rowAfterKey('ArrowDown', 5, 6, 3), rowAfterKey('ArrowUp', 0, 6, 3), rowAfterKey('PageDown', 0, 100, 10), rowAfterKey('End', 0, 6, 3), rowAfterKey('Home', 5, 6, 3)], [5, 5, 0, 9, 5, 0]);
    assert.deepEqual([rowAfterKey('a', 1, 6, 3), rowAfterKey('ArrowDown', -1, 0, 3)], [null, null]);
});

test('the bar for selected chats has a word for each action, says why one is off, and only says what it does while it works', () => {
    const bar = (more = {}) => renderToStaticMarkup(<ChatSelectionBar text="3 selected" allLabel="Select all 312" onEnd={() => {}} note="Delete: only for admins." actions={[{ id: 'a', label: 'Archive', icon: 'i', onAct() {} }, { id: 'd', label: 'Delete', icon: 'i', danger: true, disabled: true, onAct() {} }]} {...more} />);
    assert.match(words(bar()), /3 selected Select all 312 i Archive i Delete Delete: only for admins\./);
    assert.equal((bar().match(/ disabled=""/g) ?? []).length, 1);
    assert.doesNotMatch(bar({ busy: 'Deleting 312 chats…' }), /<button/);
    assert.match(words(bar({ busy: 'Deleting 312 chats…' })), /Deleting 312 chats…/);
});

test('a tag has one colour, wherever it is drawn', () => {
    assert.deepEqual([ribbonColorOf('VIP'), ribbonColorOf('VIP:hot')], [PLAIN_RIBBON, TAG_COLORS.hot]);
});
