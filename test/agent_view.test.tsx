import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { askWords, stepWords } from '../packages/ui/src/chat/agentTools';
import { FACE, initials, pickPicture } from '../packages/ui/src/chat/agentPictures';
import { ChatApprovalAsk } from '../packages/ui/src/chat/ChatApprovalCards';
import { ChatAgentsMenu } from '../packages/ui/src/chat/ChatAgentsMenu';
import { jobsTitle, type ChatJob } from '../packages/ui/src/chat/ChatJobCards';
import { ChatAgentPictures, ChatAgentAvatar } from '../packages/ui/src/chat/ChatAgentAvatar';
import { ChatCallBar, type ChatCall } from '../packages/ui/src/chat/ChatCallView';
import { ChatCallButtons } from '../packages/ui/src/chat/ChatCallControls';
import { DEFAULT_VOICE_LOOK, rgbOf, turned, voiceColours, voiceLook } from '../packages/ui/src/chat/voice/look';

const text = (toolName: string, parameters: unknown) => renderToStaticMarkup(<ChatApprovalAsk who="File keeper" approval={{ id: 'a', toolName, parameters }} onDecide={() => {}} />)
    .replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

test('a step says what it does, what it did, or that it failed', () => {
    const page = '{"url":"https://example.com/a/b"}';
    assert.equal(stepWords('web_fetch', page, 'running'), 'Reading example.com');
    assert.equal(stepWords('web_fetch', page, 'completed'), 'Read example.com');
    assert.equal(stepWords('web_fetch', page, 'failed'), 'Could not read example.com');
    assert.equal(stepWords('web_search', { query: 'note apps' }, 'completed'), 'Searched the web: note apps');
    assert.equal(stepWords('write_file', { path: 'C:\\work\\notes.md' }, 'completed'), 'Wrote notes.md');
    // Without arguments, with arguments that are no JSON, and a tool that nobody described
    assert.equal(stepWords('read_file', undefined, 'completed'), 'Read a file');
    assert.equal(stepWords('run_command', '{broken', 'running'), 'Running a command');
    assert.equal(stepWords('ocr_read', {}, 'completed'), 'Used ocr read');
    assert.equal(stepWords('constructor', {}, 'running'), 'Using constructor');
});

test('an approval says only what really runs', () => {
    assert.deepEqual(askWords('move_file', { source: 'a.zip', destination: 'b/a.zip' }), { parts: [{ text: 'move' }, { value: 'a.zip' }, { text: 'to' }, { value: 'b/a.zip' }], more: 0 });
    assert.equal(askWords('move_file', { source: 'a.zip', destination: 'b/a.zip', overwrite: true })?.more, 1);
    // No sure sentence: something is missing, can change what is done, is hidden, or is long
    for (const [tool, args] of [['move_file', { source: 'a.zip' }], ['web_fetch', { url: 'https://example.com', method: 'POST', body: 'secret' }], ['read_file', { path: 'a\u202Etxt.exe' }],
        ['read_file', { path: 'a\nb' }], ['read_file', { path: 'x'.repeat(201) }], ['read_file', { path: 5 }], ['run_command', { command: 'dir' }], ['read_file', null], ['toString', {}]] as const)
        assert.equal(askWords(tool, args), null, `${tool} ${JSON.stringify(args)}`);
});

test('the card shows what its sentence leaves out', () => {
    const whole = text('move_file', { source: 'a.zip', destination: 'b/a.zip' }), part = text('move_file', { source: 'a.zip', destination: 'b/a.zip', overwrite: true });
    assert.match(whole, /^File keeper wants to move a\.zip to b\/a\.zip Reason Details Reject Allow in this chat Approve$/);
    assert.match(part, /Details and 1 more setting Reject/);
    assert.match(text('move_file', { source: 'a.zip', destination: 'b/a.zip', overwrite: true, dry_run: false }), /and 2 more settings/);
    // No sentence: the tool's own name and its arguments
    const post = text('web_fetch', { url: 'https://example.com', method: 'POST' });
    assert.match(post, /wants to run web_fetch/);
    assert.match(post, /"method": "POST"/);
    // A character that turns the text around is written as its code
    assert.match(text('read_file', { path: 'a\u202Etxt.exe' }), /a\\u\{202e\}txt\.exe/);
});

test('agents of one chat have different pictures, and keep them', () => {
    const names = ['Researcher', 'Meeting notes summarizer', 'Translator', 'File keeper', 'Researcher 2', 'Photo helper', 'Trip planner', 'Writer'], pictures: number[] = [];
    for (const name of names) pictures.push(pickPicture(name, pictures));
    assert.equal(new Set(pictures).size, names.length);
    assert.equal(new Set(pictures.slice(0, 5).map(picture => picture % FACE.hues)).size, 5, 'five agents, five colours');
    // Forty agents: each has a colour and a head that no other one has
    const many: number[] = [];
    for (let count = 0; count < 40; count++) many.push(pickPicture(`Agent ${count}`, many));
    assert.equal(new Set(many.map(picture => picture % (FACE.hues * FACE.heads))).size, 40);
    assert.equal(pickPicture('Researcher'), pickPicture(' researcher '), 'the same name, the same face');
    // A saved picture is taken as it is, in any order
    const drawn = (saved: Record<string, number>, order: string[]) => [...renderToStaticMarkup(<ChatAgentPictures id="c" saved={() => saved}>{order.map(name => <ChatAgentAvatar key={name} name={name} />)}</ChatAgentPictures>).matchAll(/data-agent-avatar="([^"]+)" data-picture="(\d+)"/g)].map(match => [match[1], Number(match[2])]);
    const saved = Object.fromEntries(names.map((name, index) => [name, pictures[index]]));
    assert.deepEqual(Object.fromEntries(drawn(saved, [...names].reverse())), saved);
    assert.deepEqual(drawn({}, ['Researcher', 'Translator', 'Researcher']).filter(item => item[0] === 'Researcher').map(item => item[1]), [pictures[0], pictures[0]]);
});

test('the agents of a chat: the button stays when their work is over, with three clear faces at most, the next one under a number, and no words', () => {
    const jobs = (...states: ChatJob['status'][]): ChatJob[] => states.map((status, at) => ({ id: `${at}`, title: 'Task', agent: `Agent ${at}`, status }));
    for (const [states, words, faces, more] of [[['working'], '1 agent working', 1, ''], [['working', 'done', 'waiting', 'failed', 'working'], '2 agents working, 1 needs your answer, 1 done, 1 failed', 4, '+2'],
        [['waiting', 'waiting'], '2 agents need your answer', 2, ''], [['done'], '1 agent done', 1, ''], [['done', 'done', 'failed', 'stopped'], '2 agents done, 1 failed, 1 stopped', 4, '+1'],
        [['failed'], '1 agent failed', 1, ''], [Array(12).fill('done'), '12 agents done', 4, '+9'], [Array(103).fill('done'), '103 agents done', 4, '99+']] as [ChatJob['status'][], string, number, string][]) {
        assert.equal(jobsTitle(jobs(...states)), words);
        const button = /<button.*?<\/button>/s.exec(renderToStaticMarkup(<ChatAgentsMenu jobs={jobs(...states)} />))?.[0] ?? '';
        assert.ok(button.includes(`aria-label="${words}"`), words);
        assert.deepEqual([button.match(/data-agent-avatar/g)?.length, button.replace(/<[^>]*>/g, '')], [faces, more], words);
    }
    // The number lies on the face of the next agent, and only that face is blurred
    const stack = (list: ChatJob[]) => (/<button.*?<\/button>/s.exec(renderToStaticMarkup(<ChatAgentsMenu jobs={list} />))?.[0] ?? '').split('data-agent-avatar="').slice(1).map(part => [part.slice(0, part.indexOf('"')), part.includes('blur-')]);
    const five = jobs('done', 'done', 'done', 'done', 'done');
    assert.deepEqual(stack(five), [['Agent 0', false], ['Agent 1', false], ['Agent 2', false], ['Agent 3', true]]);
    assert.deepEqual(stack(five.map((job, at) => at === 3 ? { ...job, agent: 'Newcomer' } : job)).at(-1), ['Newcomer', true]);
    assert.equal(jobsTitle(jobs('done', 'working', 'stopped', 'working'), true), '2 working, 1 done, 1 stopped');
    // A ring for work, a dot for a failure, no sign over a face; the words name every state
    const looks = (['working', 'waiting', 'done', 'failed', 'stopped'] as const).map(status => { const drawn = renderToStaticMarkup(<ChatAgentsMenu jobs={jobs(status)} />); return [drawn.includes('stroke-dasharray'), drawn.includes('data-agents-failed'), drawn.includes('lucide-'), /aria-label="([^"]+)"/.exec(drawn)?.[1]]; });
    assert.deepEqual(looks, [[true, false, false, '1 agent working'], [false, false, false, '1 agent needs your answer'], [false, false, false, '1 agent done'], [false, true, false, '1 agent failed'], [false, false, false, '1 agent stopped']]);
    assert.equal(renderToStaticMarkup(<ChatAgentsMenu jobs={[]} />), '');
});

test('the letters of a name', () => {
    for (const [name, letters] of [['Researcher', 'R'], ['Researcher 2', 'R2'], ['Researcher 12', 'R12'], ['Meeting notes summarizer', 'MS'], ['file-keeper', 'FK'], ['\u0936\u094b\u0927 \u0938\u0939\u093e\u092f\u0915', '\u0936\u094b\u0938'], ['***', 'A'], ['', 'A']])
        assert.equal(initials(name), letters, name);
});

const call = (over: Partial<ChatCall>): ChatCall => ({ phase: 'ready', handsFree: true, connectedAt: 1, onStart() {}, onEnd() {}, onClose() {}, onPause() {}, onResume() {}, onStopTurn() {}, ...over });
/** What can be seen, without what only a screen reader gets. */
const seen = (over: Partial<ChatCall>) => renderToStaticMarkup(<ChatCallBar call={call(over)} />).replace(/<span class="sr-only">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, ' ').replace(/\d+:[\d:]+/, '').replace(/\s+/g, ' ').trim();

test('a call shows its state by the voice alone, and only what the user must know in words', () => {
    for (const phase of ['ready', 'listening', 'transcribing', 'thinking', 'voicing', 'speaking', 'paused'] as const) assert.equal(seen({ phase }), '', phase);
    assert.match(renderToStaticMarkup(<ChatCallBar call={call({ phase: 'thinking' })} />), /<span class="sr-only">Thinking<\/span>/);
    assert.equal(seen({ phase: 'lost' }), 'Engine connection lost Reconnecting');
    assert.equal(seen({ note: { title: 'The voice failed', hint: 'You can say it again.', failed: true } }), 'The voice failed You can say it again.');
    assert.equal(seen({ handsFree: false }), 'Ready Hold the button and talk');
});

/** The names of the buttons, in their order. */
const names = (node: React.ReactElement) => [...renderToStaticMarkup(node).matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map(match => match[1]);

test('a call has two buttons: the microphone, and End that is Send while there is something to send', () => {
    for (const phase of ['starting', 'ready', 'thinking', 'speaking', 'lost'] as const) {
        assert.deepEqual(names(<ChatCallButtons call={call({ phase })} />), ['Turn the microphone off', 'End call'], phase);
        assert.deepEqual(names(<ChatCallButtons call={call({ phase })} canSend />), ['Turn the microphone off', 'Send message'], phase);
    }
    assert.deepEqual(names(<ChatCallButtons call={call({ phase: 'paused' })} canSend />), ['Turn the microphone on', 'Send message']);
    assert.deepEqual(names(<ChatCallButtons call={call({ handsFree: false })} />), ['Hold to talk', 'End call']);
});

test('a saved look is taken as far as it is known', () => {
    assert.deepEqual(voiceLook(null), DEFAULT_VOICE_LOOK);
    assert.deepEqual(voiceLook({ style: 'constructor', colour: 'constructor', mix: ['red', 5], size: 9000 }), DEFAULT_VOICE_LOOK);
    const own = { style: 'Silk', colour: 'mix', mix: ['#112233'] };
    assert.deepEqual(voiceLook(JSON.parse(JSON.stringify(own))), own);
    assert.equal(voiceLook({ mix: Array(17).fill('#112233') }).mix.length, 16);
});

test('the colours of the voice come from the theme, or from the user', () => {
    const background = rgbOf('#000000'), theme = (accent: string) => voiceColours({ colour: 'theme', mix: [] }, { accent: rgbOf(accent), background }), orange = theme('#f2a65a');
    assert.deepEqual(orange[1], rgbOf('#f2a65a'));
    assert.equal(new Set(orange.map(String)).size, 3);
    assert.notDeepEqual(theme('#3366cc'), orange);
    // Once around the colour wheel is the same colour
    turned(rgbOf('#3366cc'), 360).forEach((part, i) => assert.ok(Math.abs(part - rgbOf('#3366cc')[i]) < .002));
    // A grey accent gives greys with a breath of colour on them
    for (const own of theme('#ffffff')) assert.ok(Math.max(...own) - Math.min(...own) < .25, String(own));
    // Colours of the user: a quiet one stays as it is, a strong one keeps its hue and gets softer
    const [quiet, strong] = voiceColours({ colour: 'mix', mix: ['#7d8fa8', '#ff0000'] }, { accent: rgbOf('#ffffff'), background });
    quiet.forEach((part, i) => assert.ok(Math.abs(part - rgbOf('#7d8fa8')[i]) < .002));
    assert.ok(strong[0] > strong[1] + .2 && strong[0] > strong[2] + .2 && Math.max(...strong) - Math.min(...strong) < .7, String(strong));
    // On a white page a grey accent gives soft greys, not black
    for (const [grey] of voiceColours({ colour: 'theme', mix: [] }, { accent: rgbOf('#18181b'), background: rgbOf('#ffffff') })) assert.ok(grey > .35 && grey < .9);
});
