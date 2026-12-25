import { openCallMicrophone } from '../../src/features/chat/call/callMicrophone';
import { SpeechCheck } from '../../src/features/chat/call/speechCheck';
import { TurnDetector } from '../../src/features/chat/call/turnDetector';

/** The real microphone of a call, the real worker and the turn detector. Chromium plays a file as the microphone (speech_check_browser.mjs). */
const turns: { type: string; at: number }[] = [], waits: number[] = [], seen: number[] = [];
let heard = 0, unchecked = 0, longest = 0, last = performance.now();
const pushed: number[] = [], detector = new TurnDetector(), began = performance.now();
let ready = 0;
const check = new SpeechCheck((samples, speech) => {
    ready ||= performance.now() - began;
    if (speech === undefined) unchecked++; else seen.push(speech);
    if (pushed.length) waits.push(performance.now() - pushed.shift()!);
    heard += samples.length;
    for (const { type } of detector.push(samples, false, 0, speech)) turns.push({ type, at: Math.round(heard / 16) });
});
let filled = 0;
setInterval(() => { longest = Math.max(longest, performance.now() - last - 20); last = performance.now(); }, 20);
const microphone = await openCallMicrophone(samples => {
    filled += samples.length;
    while (filled >= 512) { filled -= 512; pushed.push(performance.now()); }
    check.push(samples);
}, () => {});
const seconds = Number(new URLSearchParams(location.search).get('seconds'));
await new Promise(done => setTimeout(done, seconds * 1000));
microphone.close();
check.close();
waits.splice(0, 40);
waits.sort((a, b) => a - b);
await fetch('/speech-check-result', { method: 'POST', body: JSON.stringify({ turns, windows: seen.length, unchecked, highest: Math.max(0, ...seen), ready: Math.round(ready), wait: waits[waits.length >> 1], wait99: waits[Math.floor(waits.length * 0.99)], longest: Math.round(longest) }) });
export {};
