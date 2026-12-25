/** How the voice of a call looks. The SDK draws it; the host keeps it (ChatCall `look`, `onLookChange`). */
export interface ChatVoiceLook {
    /** One of VOICE_STYLES; an unknown one is the first. */
    style: string;
    /** `theme`: made from the theme's own colours, and it changes with the theme. `mix`: the colours in `mix`. */
    colour: 'theme' | 'mix';
    /** One to MIX_COLOURS colours, as #rrggbb. */
    mix: string[];
}

/** The height of the voice right over the message box (px). It is always this one, so it never covers much of the messages. */
export const VOICE_HEIGHT = 76;
/** How far the voice moves it, how fast it moves, and the light around it (1 = as drawn). */
export const VOICE_MOTION = .8, VOICE_SPEED = .8, VOICE_LIGHT = .7;
export const VOICE_STYLES: readonly string[] = ['Orb', 'Silk', 'Aurora', 'Bars', 'Halo', 'Sphere', 'Dots', 'Line', 'Liquid', 'Plasma', 'Sparks', 'Voice', 'Mascot', 'Pulse', 'Cloud', 'Glow'];
/** Two full rows of the settings. */
export const MIX_COLOURS = 16;
const HEX = /^#[0-9a-f]{6}$/i;

export const DEFAULT_VOICE_LOOK: ChatVoiceLook = { style: 'Orb', colour: 'theme', mix: ['#8b5cf6', '#38bdf8'] };

/** A whole look from whatever was saved: a missing or unknown part is the default. */
export function voiceLook(saved: unknown): ChatVoiceLook {
    const from = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>, own = DEFAULT_VOICE_LOOK;
    const mix = Array.isArray(from.mix) ? from.mix.filter((colour): colour is string => typeof colour === 'string' && HEX.test(colour)).slice(0, MIX_COLOURS) : [];
    return { style: VOICE_STYLES.find(style => style === from.style) ?? own.style, colour: from.colour === 'mix' ? 'mix' : 'theme', mix: mix.length ? mix : own.mix };
}

/** Red, green and blue, 0 to 1. */
export type Rgb = [number, number, number];
export interface VoiceTheme { accent: Rgb; background: Rgb }

export const rgbOf = (hex: string): Rgb => HEX.test(hex) ? [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255) as Rgb : [.5, .5, .5];
export const mixed = (a: Rgb, b: Rgb, share: number): Rgb => a.map((part, i) => part + (b[i] - part) * share) as Rgb;

const line = (part: number) => part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4;
const curve = (part: number) => Math.min(1, Math.max(0, part <= .0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - .055));

/** The same colour further round the colour wheel and a little lighter, in OKLCH, where equal steps look equal. `most`: the strongest and the lightest that it may be. A grey stays grey. */
export function turned(colour: Rgb, degrees: number, lighter = 0, most = { strong: 1, light: 1 }): Rgb {
    if (Math.max(...colour) - Math.min(...colour) < .004) return mixed(colour, [1, 1, 1], lighter);
    const [r, g, b] = colour.map(line);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const light = Math.min(most.light, .2104542553 * l + .793617785 * m - .0040720468 * s + lighter), a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, y = .0259040371 * l + .7827717662 * m - .808675766 * s;
    const angle = Math.atan2(y, a) + degrees * Math.PI / 180, strong = Math.min(most.strong, Math.hypot(a, y)), u = strong * Math.cos(angle), v = strong * Math.sin(angle);
    const x = (light + .3963377774 * u + .2158037573 * v) ** 3, n = (light - .1055613458 * u - .0638541728 * v) ** 3, z = (light - .0894841775 * u - 1.291485548 * v) ** 3;
    return [curve(4.0767416621 * x - 3.3077115913 * n + .2309699292 * z), curve(-1.2684380046 * x + 2.6097574011 * n - .3413193965 * z), curve(-.0041960863 * x - .7034186147 * n + 1.707614701 * z)];
}

export const isDark = ([r, g, b]: Rgb): boolean => .2126 * r + .7152 * g + .0722 * b < .4;

/** Below this difference between its parts a colour is a grey. */
const GREY = .06;
/** On a light theme an accent darker than this is a black, whatever its tint. */
const NIGHT = .36;
/** A grey accent has no neighbours on the colour wheel, so there it is three steps from the background to the accent. White at full strength would be one flat shape on black. */
/** On its steps lies a breath of cold and warm light, as on pearl: plain grey looks like a drawing without colour. */
const PEARL: Rgb[] = [[.86, .97, 1.18], [1, 1, 1.02], [1.12, .95, 1.04]];
const STEPS = { dark: [.5, .92, .66], light: [.4, .2, .3] };

/** Strong colours that glow and move beside each other hurt the eyes, so the user's own ones are drawn no stronger than this. */
const SOFT = { strong: .13, light: .76 };

/** The colours of the voice: the user's own, or the theme's accent between its two neighbours on the colour wheel. */
export function voiceColours({ colour, mix }: Pick<ChatVoiceLook, 'colour' | 'mix'>, { accent, background }: VoiceTheme): Rgb[] {
    if (colour === 'mix') return mix.map(own => turned(rgbOf(own), 0, 0, SOFT));
    if (Math.max(...accent) - Math.min(...accent) < GREY || (!isDark(background) && Math.max(...accent) < NIGHT)) return STEPS[isDark(background) ? 'dark' : 'light'].map((step, i) => { const own = mixed(background, accent, step), tint = PEARL[i]; return own.map((part, at) => Math.min(1, part * tint[at])) as Rgb; });
    return [turned(accent, -34), accent, turned(accent, 40, .04)];
}
