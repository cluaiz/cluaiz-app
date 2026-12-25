import { SpeechNet } from './silero';

/** The speech check away from the page: the file of weights comes first and is answered with `null`, then each window with its probability. */
const page = self as unknown as { onmessage: ((event: MessageEvent<ArrayBuffer | Int16Array>) => void) | null; postMessage(answer: number | null): void };
let net: SpeechNet;
page.onmessage = ({ data }) => {
    if (data instanceof Int16Array) return page.postMessage(net.check(data));
    net = new SpeechNet(data);
    page.postMessage(null);
};
