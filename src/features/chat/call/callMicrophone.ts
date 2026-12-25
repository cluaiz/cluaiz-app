/** What the Engine takes: mono PCM16 at this rate (`voice.input`). */
export const CALL_RATE = 16_000;

export interface CallMicrophone {
    /** Loudness now, 0 to 1. */
    level(): number;
    /** Closes the device: the system's microphone sign goes out. */
    close(): void;
}

/** Turns browser samples of any rate into PCM16 at 16 kHz. Each output sample is the mean of the input it covers. */
export function toPcm16(rate: number): (input: Float32Array) => Int16Array {
    const step = rate / CALL_RATE;
    let position = 0, sum = 0, count = 0;
    return input => {
        const output: number[] = [];
        for (const sample of input) {
            sum += sample; count++; position++;
            while (position >= step) {
                const value = Math.max(-1, Math.min(1, count ? sum / count : sample));
                output.push(value < 0 ? value * 0x8000 : value * 0x7fff);
                position -= step; sum = 0; count = 0;
            }
        }
        return Int16Array.from(output);
    };
}

/** Loudness of samples as the strip and the glow show it: speech fills most of the range, a quiet room is 0. */
export function loudness(samples: Float32Array | Uint8Array): number {
    let sum = 0;
    for (const sample of samples) { const value = samples instanceof Uint8Array ? (sample - 128) / 128 : sample; sum += value * value; }
    return Math.min(1, Math.max(0, Math.sqrt(sum / Math.max(1, samples.length)) - 0.008) * 6);
}

const WORKLET = `registerProcessor('cluaiz-call-microphone', class extends AudioWorkletProcessor {
    process([input]) { if (input[0]) this.port.postMessage(input[0].slice()); return true; }
});`;

/**
 * Opens the microphone for a call and hands on its samples until `close`. The context runs at 16 kHz, so the browser
 * resamples; one that cannot connect a microphone to such a context gets its own rate and `toPcm16`.
 * `onGone`: the device was unplugged or taken away.
 */
export async function openCallMicrophone(onSamples: (samples: Int16Array) => void, onGone: () => void): Promise<CallMicrophone> {
    const devices = navigator.mediaDevices;
    if (!devices?.getUserMedia) throw Object.assign(new Error('No microphone access'), { name: 'NotAllowedError' });
    const stream = await devices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    let context: AudioContext | undefined;
    const close = () => { stream.getTracks().forEach(track => { track.onended = null; track.stop(); }); void context?.close().catch(() => { /* closed already */ }); context = undefined; };
    try {
        let source: MediaStreamAudioSourceNode;
        context = new AudioContext({ sampleRate: CALL_RATE });
        try { source = context.createMediaStreamSource(stream); }
        catch { void context.close(); context = new AudioContext(); source = context.createMediaStreamSource(stream); }
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
        try { await context.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
        const reader = new AudioWorkletNode(context, 'cluaiz-call-microphone', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
        const convert = toPcm16(context.sampleRate), meter = context.createAnalyser(), wave = new Uint8Array(256);
        meter.fftSize = 256;
        reader.port.onmessage = event => { if (context) onSamples(convert(event.data as Float32Array)); };
        source.connect(reader);
        source.connect(meter);
        if (context.state === 'suspended') await context.resume();
        // Taken away while it was opened: nobody was told of that
        if (stream.getTracks().some(track => track.readyState === 'ended')) throw Object.assign(new Error('The microphone was disconnected'), { name: 'NotFoundError' });
        stream.getTracks().forEach(track => { track.onended = onGone; });
        return { close, level: () => { if (!context) return 0; meter.getByteTimeDomainData(wave); return loudness(wave); } };
    } catch (error) { close(); throw error; }
}
