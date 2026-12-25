import { beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './helpers/hookReact';
import { view } from './helpers/fakePage';
import { useSpeechHighlightPainter } from '../src/components/ui/speechHighlight';
import { CONTRAST, contrast, dimColour, parseColour } from '../src/components/ui/speechDim';
import { SoundCurve, speakable, spokenText, wordAt, wordsOf } from '../src/components/ui/speechWords';
import { useSpeechHighlightStore } from '../src/store/chat/useSpeechHighlightStore';

/** The mark of the spoken word and the dim rest, on a page that is drawn again and again. */
let painter: { unmount(): void };
const store = () => useSpeechHighlightStore.getState();
beforeEach(() => { view.clear(); store().clear(); painter = mount(() => useSpeechHighlightPainter()); });
afterEach(() => { painter.unmount(); });
const say = (sentenceIndex: number, sentenceText: string, word = 0, messageId = 'a') => {
    if (store().sentenceIndex !== sentenceIndex || store().sentenceText !== sentenceText) store().setActiveSentence({ messageId, sentenceText, sentenceIndex });
    store().updateWordProgress(word, wordsOf(sentenceText)[word].text);
};

test('an answer that waits for its voice is dim; then the word is marked and only what follows is dim; at the end all is normal', () => {
    view.draw('a', ['p', 'One two. Three four.']);
    assert.deepEqual([view.word, view.rest], [null, null]);
    store().expect('a');
    assert.deepEqual([view.word, view.rest], [null, 'One two. Three four.']);
    say(1, 'One two.');
    assert.deepEqual([view.word, view.rest], ['One', ' two. Three four.']);
    say(2, 'Three four.', 1);
    assert.deepEqual([view.word, view.rest], ['four', '.']);
    store().clear('a');
    assert.deepEqual([view.word, view.rest, view.watched], [null, null, 0]);
});

test('read aloud: a finished answer keeps its look, only the spoken word is marked', () => {
    view.draw('a', ['p', 'One two. Three ', ['a', 'four'], '.']);
    say(1, 'One two.');
    assert.deepEqual([view.word, view.rest], ['One', null]);
    say(2, 'Three four.', 1);
    assert.deepEqual([view.word, view.rest], ['four', null]);
    // Right after a call, and in the middle of one: only the answer of the call is dim
    view.draw('b', ['p', 'Five.']);
    store().expect('b');
    assert.equal(view.rest, 'Five.');
    say(1, 'One two.');
    assert.deepEqual([view.word, view.rest], ['One', null]);
});

test('dim text is lighter in its own colour, and changes with the theme', () => {
    view.draw('a', ['p', 'One two ', ['a', 'three'], ' four']);
    store().expect('a');
    assert.equal(view.rest, 'One two |three| four');
    assert.deepEqual(view.dims, ['0-144-0', '144-144-144']);
    view.theme('rgb(30, 30, 30)', 'rgb(255, 255, 255)');
    say(1, 'One two three four', 1);
    // The green link has too little contrast on white as it is, so it is not dim
    assert.deepEqual([view.dims, view.rest], [['93-93-93'], ' | four']);
    store().clear();
    assert.deepEqual(view.dims, []);
});

test('no text is dim below a contrast of 4.5; where a theme leaves no room for both, it stays normal', () => {
    for (let ink = 0; ink < 256; ink += 5) for (let paper = 0; paper < 256; paper += 5) {
        const text: [number, number, number] = [ink, ink, ink], behind: [number, number, number] = [paper, paper, paper], dim = dimColour(text, behind);
        if (dim) assert.ok(contrast(dim, behind) >= CONTRAST && contrast(dim, behind) < contrast(text, behind));
    }
    assert.equal(dimColour([138, 138, 138], [40, 40, 40]), null);
    assert.deepEqual([parseColour('rgba(0, 0, 0, 0)'), parseColour('color(srgb 1 0 0 / 0.5)'), parseColour('oklab(0.5 0 0)')], [[0, 0, 0, 0], [255, 0, 0, 0.5], null]);
});

test('list, table, heading, bold, link and code: each word is found where it stands', () => {
    view.draw('a', ['h2', 'The plan'], ['ul', ['li', ['strong', 'First'], ' step'], ['li', 'Second ', ['a', 'link'], ' here']], ['table', ['tr', ['td', 'Price'], ['td', '25']]], ['p', 'Run ', ['code', 'npm test'], ' now.']);
    const text = 'The plan\n First step\n Second link here\n Price 25\n Run npm test now.', words = wordsOf(text);
    const marked = words.map((_, at) => { say(1, text, at); return view.word!.toLowerCase(); });
    assert.deepEqual(marked, words.map(word => word.text));
});

test('the same sentence twice, and a word that is in every line, are marked where they are read', () => {
    view.draw('a', ['p', 'Yes. No.'], ['p', 'Yes. No. Yes.']);
    store().expect('a');
    const rests = ['Yes.', 'No.', 'Yes.', 'No.', 'Yes.'].map((sentence, at) => { say(at + 1, sentence); return view.rest; });
    assert.deepEqual(rests, ['. No.|Yes. No. Yes.', '.|Yes. No. Yes.', '. No. Yes.', '. Yes.', '.']);
});

test('Hindi, an apostrophe and a decimal number are whole words', () => {
    view.draw('a', ['p', 'मैंने दुनिया की कीमत देखी। It’s 3.5 kg.']);
    say(1, 'मैंने दुनिया की कीमत देखी।', 1);
    assert.equal(view.word, 'दुनिया');
    say(2, "It's 3.5 kg.", 1);
    assert.equal(view.word, '3.5');
});

test('spoken in other words than written: the neighbours hold the place', () => {
    view.draw('a', ['p', 'We need 2 kg of rice today.']);
    const words = ['we', 'need', 'two', 'kilograms', 'of', 'rice', 'today'], text = words.join(' ');
    assert.deepEqual(words.map((_, at) => { say(1, text, at); return view.word; }), ['We', 'need', '2', 'kg', 'of', 'rice', 'today']);
});

test('a table that is not read is stepped over, and stays dim until a later sentence is heard', () => {
    view.draw('a', ['p', 'Look here.'], ['table', ['tr', ['td', 'x'], ['td', 'y']]], ['p', 'It is done.']);
    store().expect('a');
    say(1, 'Look here.', 1);
    assert.equal(view.rest, '.|x|y|It is done.');
    say(3, 'It is done.', 0);
    assert.deepEqual([view.word, view.rest], ['It', ' is done.']);
});

test('the answer grows and is drawn again under the spoken word: the mark is there after every draw', () => {
    store().expect('a');
    let text = '';
    for (const [at, part] of ['One ', 'two ', 'three. ', 'Four ', 'five.'].entries()) {
        view.draw('a', ['p', text += part]);
        if (at === 0) say(1, 'One two three.', 0);
        assert.equal(view.word, 'One');
        assert.equal(view.rest, text.slice(3));
    }
});

test('the row gets another id when the answer is saved: no moment without the mark', () => {
    view.draw('live', ['p', 'One two three.']);
    store().expect('live');
    say(1, 'One two three.', 1, 'live');
    store().moveTo('saved');
    assert.equal(view.word, 'two');
    view.rename('live', 'saved', ['p', 'One two three.']);
    assert.deepEqual([view.word, view.rest], ['two', ' three.']);
    store().updateWordProgress(2, 'three');
    assert.equal(view.word, 'three');
});

test('a sentence that is not on the page yet leaves what was heard normal', () => {
    view.draw('a', ['p', 'One two.']);
    store().expect('a');
    say(1, 'One two.', 1);
    say(2, 'Not written so far.');
    assert.deepEqual([view.word, view.rest], [null, '.']);
    view.draw('a', ['p', 'One two. Not written so far.']);
    assert.deepEqual([view.word, view.rest], ['Not', ' written so far.']);
});

test('the list follows the spoken word, stops when the user scrolls it away, and goes on when the user has come back', async () => {
    view.draw('a', ...Array.from({ length: 30 }, (_, at): ['p', string] => ['p', `w${at}`]));
    const text = Array.from({ length: 30 }, (_, at) => `w${at}`).join(' '), later = () => new Promise(done => setTimeout(done, 510));
    say(1, text, 5);
    assert.deepEqual(view.scrolls, []);
    say(1, text, 9);
    assert.deepEqual(view.scrolls.map(Math.round), [550]);
    await later();
    view.user('keydown', { key: 'a' });
    view.user('wheel');
    say(1, text, 16);
    say(1, text, 20);
    assert.deepEqual(view.scrolls.map(Math.round), [550]);
    // Word 14 is on the screen: the user is back
    say(1, text, 10);
    say(1, text, 21);
    assert.deepEqual(view.scrolls.map(Math.round), [550, 1750]);
});

test('what is read aloud of Markdown', () => {
    assert.equal(speakable('## Plan\n- **Bold** [link](http://x) `code`\n|a|b|\n|-|-|'), 'Plan\nBold link code\n a b');
});

// ---- time ----
const tone = (seconds: number, loud = 0.3) => new Float32Array(Math.round(seconds * 16000)).fill(loud);

test('a silence belongs to no word: the word after a long pause begins with its sound', () => {
    const spoken = spokenText('Hello, world'), curve = new SoundCurve().add(tone(0.5), 16000).add(tone(1, 0), 16000).add(tone(0.5), 16000);
    assert.deepEqual([0.1, 0.45, 1.55, 1.9].map(at => wordAt(spoken, curve, at)), [0, 0, 1, 1]);
});

test('an error before a comma does not go on behind it; a breath without a sign changes nothing', () => {
    const spoken = spokenText('aaaa bbbb, cccc dddd');
    // The first half is spoken half as fast as the second
    const slow = new SoundCurve().add(tone(1.2), 16000).add(tone(0.3, 0), 16000).add(tone(0.6), 16000);
    assert.deepEqual([0.3, 0.9, 1.6, 1.95].map(at => wordAt(spoken, slow, at)), [0, 1, 2, 3]);
    const breath = new SoundCurve().add(tone(0.3), 16000).add(tone(0.2, 0), 16000).add(tone(0.9), 16000);
    assert.deepEqual([0.1, 1.35].map(at => wordAt(spokenText('aaaa bbbb cccc dddd'), breath, at)), [0, 3]);
});

test('no sound, no words, and a moment behind the end are safe', () => {
    assert.equal(wordAt(spokenText('One two'), new SoundCurve(), 1), 0);
    assert.equal(wordAt(spokenText('...'), SoundCurve.even(1), 0.5), -1);
    assert.equal(wordAt(spokenText('One two'), SoundCurve.even(1), 9), 1);
});
