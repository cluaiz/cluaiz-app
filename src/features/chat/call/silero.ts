/**
 * Silero VAD v6.3 at 16 kHz: how likely it is that somebody speaks in 32 ms of sound, in any language.
 * https://github.com/snakers4/silero-vad (MIT). The weights are its own file; the network is small and fixed (a Fourier
 * transform, four convolutions, one LSTM cell), so it is worked out here, without a library. See the README.
 */

/** Samples of one probability, and those from before that the network wants to see with them. */
export const WINDOW = 512;
const CONTEXT = 64, BINS = 129, FILTER = 256, HOP = 128, FRAMES = 4, HIDDEN = 128;

/** Reads a .safetensors file: the length of a JSON header, the header, the numbers. */
export function readTensors(file: ArrayBuffer): Record<string, Float32Array> {
    const size = Number(new DataView(file).getBigUint64(0, true));
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, size))) as Record<string, { dtype: string; data_offsets: [number, number] }>;
    const tensors: Record<string, Float32Array> = {};
    for (const [name, { dtype, data_offsets: [from, to] }] of Object.entries(header)) {
        if (name === '__metadata__') continue;
        if (dtype !== 'F32') throw new Error(`${name} is ${dtype}`);
        // Copied: the numbers need not begin at a multiple of four
        tensors[name] = new Float32Array(file.slice(8 + size + from, 8 + size + to));
    }
    return tensors;
}

/** `rows` sums of products of a matrix with a vector, from a place in each. */
function multiply(matrix: Float32Array, rows: number, columns: number, vector: Float32Array, out: Float32Array, from = 0): void {
    for (let row = 0, at = 0; row < rows; row++) {
        let sum = 0;
        for (let column = 0; column < columns; column++) sum += matrix[at++] * vector[from + column];
        out[row] = sum;
    }
}

/** A convolution of width 3 with one step of padding, and its ReLU. Values stand channel by channel. */
class Convolution {
    readonly out: Float32Array;
    private readonly steps: number;
    constructor(private readonly weight: Float32Array, private readonly bias: Float32Array, private readonly channels: number, private readonly length: number, private readonly stride: number) {
        if (weight.length !== bias.length * channels * 3) throw new Error('The weights do not fit the network');
        this.steps = Math.floor((length - 1) / stride) + 1;
        this.out = new Float32Array(bias.length * this.steps);
    }
    run(input: Float32Array): Float32Array {
        const { weight, bias, channels, length, stride, steps, out } = this;
        for (let filter = 0; filter < bias.length; filter++) for (let step = 0; step < steps; step++) {
            const middle = step * stride;
            let sum = bias[filter], at = filter * channels * 3;
            for (let channel = 0; channel < channels; channel++, at += 3) {
                const place = channel * length + middle;
                sum += weight[at + 1] * input[place];
                if (middle > 0) sum += weight[at] * input[place - 1];
                if (middle + 1 < length) sum += weight[at + 2] * input[place + 1];
            }
            out[filter * steps + step] = sum > 0 ? sum : 0;
        }
        return out;
    }
}

const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

export class Silero {
    private readonly weights: Record<string, Float32Array>;
    private readonly layers: Convolution[];
    /** The last samples, the new ones, and the end mirrored. */
    private readonly input = new Float32Array(CONTEXT + WINDOW + CONTEXT);
    private readonly wave = new Float32Array(BINS * 2);
    private readonly spectrum = new Float32Array(BINS * FRAMES);
    private readonly hidden = new Float32Array(HIDDEN);
    private readonly cell = new Float32Array(HIDDEN);
    private readonly fromInput = new Float32Array(HIDDEN * 4);
    private readonly fromHidden = new Float32Array(HIDDEN * 4);

    constructor(file: ArrayBuffer) {
        const w = this.weights = readTensors(file);
        const layer = (name: string, channels: number, length: number, stride: number) => new Convolution(w[`${name}.weight`], w[`${name}.bias`], channels, length, stride);
        this.layers = [layer('conv1', BINS, FRAMES, 1), layer('conv2', 128, FRAMES, 2), layer('conv3', 64, 2, 2), layer('conv4', 64, 1, 1)];
        if (w['stft_conv.weight'].length !== BINS * 2 * FILTER || w['lstm_cell.weight_ih'].length !== HIDDEN * 4 * HIDDEN) throw new Error('The weights do not fit the network');
    }

    /** Forgets what was heard. */
    reset(): void { this.input.fill(0); this.hidden.fill(0); this.cell.fill(0); }

    /** 0 to 1, for the next `WINDOW` samples (-1 to 1). */
    probability(samples: Float32Array): number {
        const { input, wave, spectrum, hidden, cell, fromInput, fromHidden, weights: w } = this, end = CONTEXT + WINDOW;
        input.copyWithin(0, WINDOW, end);
        input.set(samples, CONTEXT);
        for (let at = 0; at < CONTEXT; at++) input[end + at] = input[end - 2 - at];
        for (let frame = 0; frame < FRAMES; frame++) {
            multiply(w['stft_conv.weight'], BINS * 2, FILTER, input, wave, frame * HOP);
            for (let bin = 0; bin < BINS; bin++) spectrum[bin * FRAMES + frame] = Math.sqrt(wave[bin] ** 2 + wave[BINS + bin] ** 2);
        }
        const seen = this.layers.reduce((values, layer) => layer.run(values), spectrum as Float32Array);
        multiply(w['lstm_cell.weight_ih'], HIDDEN * 4, HIDDEN, seen, fromInput);
        multiply(w['lstm_cell.weight_hh'], HIDDEN * 4, HIDDEN, hidden, fromHidden);
        const gate = (at: number) => fromInput[at] + fromHidden[at] + w['lstm_cell.bias_ih'][at] + w['lstm_cell.bias_hh'][at];
        let sum = w['final_conv.bias'][0];
        for (let at = 0; at < HIDDEN; at++) {
            cell[at] = sigmoid(gate(HIDDEN + at)) * cell[at] + sigmoid(gate(at)) * Math.tanh(gate(2 * HIDDEN + at));
            hidden[at] = sigmoid(gate(3 * HIDDEN + at)) * Math.tanh(cell[at]);
            if (hidden[at] > 0) sum += w['final_conv.weight'][at] * hidden[at];
        }
        return sigmoid(sum);
    }
}

/** Windows between two fresh starts (2 s), how unlikely speech must be for one, and for how many windows on end. */
const FRESH = 63, SURELY_NOT = 0.1, SURELY_NOT_FOR = 5;

/**
 * The network remembers what it heard. Music or a long noise leaves it half deaf to the voice after it, so it starts anew every
 * 2 s while surely nobody speaks, as in Pipecat.
 */
export class SpeechNet {
    private readonly net: Silero;
    private windows = 0;
    private low = 0;
    constructor(file: ArrayBuffer) { this.net = new Silero(file); }

    /** How likely this window is speech; samples as the call has them. */
    check(window: Int16Array): number {
        const likely = this.net.probability(Float32Array.from(window, sample => sample / 0x8000));
        this.low = likely < SURELY_NOT ? this.low + 1 : 0;
        if (++this.windows >= FRESH && this.low >= SURELY_NOT_FOR) { this.net.reset(); this.windows = this.low = 0; }
        return likely;
    }
}
