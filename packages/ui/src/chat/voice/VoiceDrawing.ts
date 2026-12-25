import { VOICE_LIGHT, VOICE_MOTION, VOICE_SPEED, isDark, mixed, voiceColours, type ChatVoiceLook, type Rgb, type VoiceTheme } from './look';
import { HISTORY, HISTORY_MS, WAVE, createVoice, type VoicePlace, type VoiceRenderer } from './renderer';
import { VOICE_FLOWS, sharesOf, talks, writeWave, type VoiceFlow } from './wave';

/** A room is never silent: what is not louder than this is no voice. A noisy room counts for more, but never for more than `most`. */
const ROOM = { least: .05, most: .16 } as const;
/** A microphone gives a third of the scale for a normal voice, and every one is different. The loudest sound of the last seconds is the top of the scale; it is never less than this, so a whisper of the room stays small. */
const TOP_LEAST = .24;

export interface VoiceMoment {
    look: ChatVoiceLook;
    flow: VoiceFlow;
    /** Loudness now, 0 to 1. */
    level: number;
    /** Something that the user should notice; when it changes, the voice shivers once. */
    sign?: string | null;
    /** Reduce motion: nearly still. */
    calm: boolean;
    place: VoicePlace;
}

/** What is given up on a computer that cannot follow: first pixels, then detail. */
const STEPS = [{ pixels: 1_200_000, detail: 1 }, { pixels: 600_000, detail: .8 }, { pixels: 320_000, detail: .6 }] as const;
/** So much later than asked for (ms), as an average, is too slow. */
const LATE_MS = 7;
/** One long wait is the App being busy, not a slow graphics card, so it counts no more than this (ms). */
const LATE_MOST = 30;
/** The colours of the theme are read so often (ms). Reading them makes the browser work out styles. */
const THEME_MS = 400;

/** One pixel that is painted to know a colour, and the colours known so far. A theme writes some as color-mix(), which only the browser can work out. */
let probe: CanvasRenderingContext2D | null | undefined;
const known = new Map<string, Rgb>();
function colourOf(written: string): Rgb {
    const before = known.get(written);
    if (before) return before;
    const c = probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    if (!c) return [.5, .5, .5];
    c.fillStyle = '#808080';
    c.fillStyle = written;
    c.clearRect(0, 0, 1, 1);
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data, colour: Rgb = [r / 255, g / 255, b / 255];
    if (known.size > 64) known.clear();
    known.set(written, colour);
    return colour;
}

/** Reads the colours that this element sees. */
export function readTheme(element: Element): VoiceTheme {
    const style = getComputedStyle(element), one = (name: string) => colourOf(style.getPropertyValue(name).trim());
    return { accent: one('--accent-color'), background: one('--bg-primary') };
}

/**
 * The voice of one call: its canvas, its time, its loudness and its colours. All of it goes on when the canvas moves to
 * another place, so a change of state or of form is never a jump. It learns how much this computer can draw.
 */
export class VoiceDrawing {
    readonly canvas = document.createElement('canvas');
    private readonly renderer: VoiceRenderer | null = createVoice(this.canvas);
    private readonly history = new Float32Array(HISTORY);
    private rest = 0;
    private time = 0;
    private level = 0;
    /** The quiet between the words, and the loudest of the last seconds. */
    private quiet: number = ROOM.least;
    private top = TOP_LEAST;
    private awake = 0;
    private sign: string | null = null;
    private shiver = 0;
    private readonly shares = sharesOf('off');
    private readonly wave = new Float32Array(WAVE);
    private colours: Rgb[] | null = null;
    private last = 0;
    /** The light where the voice meets the message box: how strong (0 to 1), and its colours from left to right. */
    shine = 0;
    get shades(): string { const all = (this.colours ?? []).map(c => `rgb(${c.map(part => Math.round(part * 255)).join(' ')})`); return `linear-gradient(90deg, ${(all.length > 1 ? all : [...all, ...all]).join(', ')})`; }
    private late = 0;
    private theme: VoiceTheme | null = null;
    private read = 0;
    private step = 0;

    dispose(): void { this.renderer?.dispose(); this.canvas.remove(); }

    /** Draws one moment. `asked`: the time between two moments that was asked for (ms). Returns what the next one needs. */
    draw({ look, flow, level, sign = null, calm, place }: VoiceMoment, now: number, asked: number): 'hidden' | 'quiet' | 'loud' {
        const { canvas } = this, width = canvas.clientWidth, height = canvas.clientHeight;
        if (!this.renderer || !width || !height || document.hidden) { this.last = 0; return 'hidden'; }
        // The first picture is drawn at once, so the time of the next screen picture can be before it
        const passed = this.last ? Math.max(0, Math.min(100, now - this.last)) : 16;
        if (this.last && now - this.last < 500) {
            this.late += (Math.min(LATE_MOST, now - this.last - Math.max(16.7, asked)) - this.late) * .06;
            if (this.late > LATE_MS && this.step < STEPS.length - 1) { this.step += 1; this.late = 0; }
        }
        this.last = now;

        const ease = (ms: number) => 1 - Math.exp(-passed / ms), talk = talks(flow), busy = !talk && flow !== 'off';
        if (talk) {
            this.quiet += (level - this.quiet) * ease(level < this.quiet ? 150 : 12_000);
            this.top = Math.max(level, TOP_LEAST, this.top + (TOP_LEAST - this.top) * ease(9000));
        }
        const room = Math.min(ROOM.most, Math.max(ROOM.least, this.quiet * 1.4)), heard = Math.min(1, Math.max(0, (level - room) / (Math.max(this.top, room + .1) * .92 - room)));
        const wanted = (talk ? heard ** .85 * VOICE_MOTION : 0) * (calm ? .05 : 1);
        this.level += (wanted - this.level) * ease(calm ? 1500 : wanted > this.level ? 32 : 135);
        for (this.rest += passed; this.rest >= HISTORY_MS; this.rest -= HISTORY_MS) { this.history.copyWithin(1, 0); this.history[0] = this.level; }
        for (const one of VOICE_FLOWS) this.shares[one] += ((one === flow ? 1 : 0) - this.shares[one]) * ease(260);
        if (sign !== this.sign) { this.sign = sign; if (sign && !calm) this.shiver = 1; }
        this.shiver *= Math.exp(-passed / 420);
        const light = Math.max(this.shiver, busy ? .8 : Math.min(1, this.level * 3.2));
        this.awake += (light - this.awake) * ease(light > this.awake ? 110 : 520);
        // In silence it nearly stands still
        this.time += passed / 1000 * VOICE_SPEED * (calm ? .08 : .3 + .7 * this.awake);
        const breath = busy && !calm ? .14 + .06 * Math.sin(now / 1000 * 1.6) : 0;
        writeWave(this.wave, look.style, this.shares, this.history, calm ? .5 : now / 1000, this.rest / HISTORY_MS, this.shiver);

        if (!this.theme || now - this.read > THEME_MS) { this.theme = readTheme(canvas); this.read = now; }
        const theme = this.theme, to = voiceColours(look, theme), from = this.colours;
        this.colours = to.map((colour, i) => from?.[i] ? mixed(from[i], colour, ease(120)) : colour);
        const { pixels, detail } = STEPS[this.step], scale = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(pixels / (width * height)));
        const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        // On a light theme it is a shade, which needs less
        this.shine = Math.min(.5, VOICE_LIGHT * (.02 + .16 * this.awake + .42 * Math.max(this.level, breath))) * (isDark(theme.background) ? 1 : .4);
        this.renderer.draw({ shine: this.shine, style: look.style, width, height, scale: w / width, place, time: this.time, level: Math.max(this.level, breath), wave: this.wave, awake: this.awake, soft: VOICE_LIGHT,
            colours: this.colours, background: theme.background, dark: isDark(theme.background), detail, clip: place.box ? { x: place.x + (place.width - place.box) / 2 - 2, y: 0, width: place.box + 4, height } : undefined });
        return calm || (this.level < .03 && wanted < .03 && !busy && this.awake < .06) ? 'quiet' : 'loud';
    }
}
