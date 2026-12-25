import { MIX_COLOURS, VOICE_STYLES } from './look';
import { mascotShape } from './mascot';
import type { VoiceRenderer } from './renderer';
import { VOICE_SHADER } from './shader';

const CORNERS = `#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0,1);}`;
const COLOURS = MIX_COLOURS;

/** The drawing of one style alone. All of them in one program took 23 seconds to make on a new computer, one alone about half a second. */
const drawingOf = (style: number) => VOICE_SHADER.replace('uniform int S,N;', `uniform int N;const int S=${style};`);

interface Program { program: WebGLProgram; ready: boolean; failed?: boolean; at(name: string): WebGLUniformLocation | null }
/** So many are made at the same time: a small computer keeps its power for the call. */
const AT_ONCE = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 4)));
/** Made once, when a call first shows the mascot. */
let shape: ReturnType<typeof mascotShape> | undefined;

/** The voice on the graphics card. Null without WebGL2. */
export function createLightVoice(canvas: HTMLCanvasElement): VoiceRenderer | null {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    // With it the browser makes a program beside the page and says when it is done. Every other question would make the page wait
    const beside = gl.getExtension('KHR_parallel_shader_compile'), programs = new Map<string, Program>(), rgb = new Float32Array(COLOURS * 3), drift = new Float32Array(COLOURS * 2);
    let lostNow = false, last: Program | null = null, textured = false;
    const make = (style: string): Program => {
        const program = gl.createProgram(), places = new Map<string, WebGLUniformLocation | null>();
        for (const [type, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, drawingOf(Math.max(0, VOICE_STYLES.indexOf(style)))]] as const) {
            const shader = gl.createShader(type);
            if (!shader) continue;
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        return { program, ready: false, at: name => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name) ?? null; } };
    };
    /** The program of this style if it is ready. */
    const programOf = (style: string): Program | null => {
        const own = programs.get(style);
        if (own?.ready) return own;
        if (own?.failed) return null;
        if (!own) { if ([...programs.values()].filter(one => !one.ready && !one.failed).length < AT_ONCE) programs.set(style, make(style)); return null; }
        if (beside && !gl.getProgramParameter(own.program, beside.COMPLETION_STATUS_KHR)) return null;
        if (!gl.getProgramParameter(own.program, gl.LINK_STATUS)) { own.failed = true; if (!gl.isContextLost()) console.error('Voice shader:', style, gl.getProgramInfoLog(own.program)); return null; }
        own.ready = true;
        return own;
    };
    const texture = () => {
        textured = true;
        shape ??= mascotShape();
        if (!shape) return;
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, shape.size, shape.size, 0, gl.RG, gl.FLOAT, shape.data);
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    };
    const begin = () => { programs.clear(); last = null; textured = false; lostNow = false; gl.bindVertexArray(gl.createVertexArray()); };
    // The system can take the graphics card away and give it back
    const lost = (event: Event) => { event.preventDefault(); lostNow = true; };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', begin);
    begin();
    return {
        draw({ style, scale, place, time, level, shine, background, wave, awake, colours, soft, dark, detail, clip }) {
            if (lostNow) return;
            // Until a new style is ready the one before stays; between tiles (`clip`) there is none before
            const own = programOf(style) ?? (clip?.alone ? null : last);
            if (!own) return;
            if (!clip?.alone) last = own;
            if (own === programs.get('Mascot') && !textured) texture();
            const { at } = own, { width, height } = canvas, count = Math.min(COLOURS, colours.length);
            for (let i = 0; i < count; i += 1) {
                rgb.set(colours[i], i * 3);
                const angle = i * 2.39996 + time * (.2 + .06 * Math.sin(i * 1.7)), far = .72 * (.6 + .4 * Math.sin(i * 2.1 + time * .27));
                drift[i * 2] = far * Math.cos(angle);
                drift[i * 2 + 1] = far * Math.sin(angle);
            }
            gl.useProgram(own.program);
            gl.viewport(0, 0, width, height);
            if (clip) { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(clip.x * scale), Math.round(height - (clip.y + clip.height) * scale), Math.round(clip.width * scale), Math.round(clip.height * scale)); } else gl.disable(gl.SCISSOR_TEST);
            gl.uniform2f(at('R'), place.width * scale, place.height * scale);
            gl.uniform2f(at('O'), place.x * scale, height - (place.y + place.height) * scale);
            gl.uniform1f(at('T'), time);
            gl.uniform1f(at('L'), level);
            gl.uniform1f(at('B'), (place.box ?? 0) * scale);
            gl.uniform1f(at('E'), shine);
            gl.uniform1f(at('Q'), soft);
            gl.uniform3fv(at('K'), background);
            gl.uniform1f(at('LT'), dark ? 0 : 1);
            gl.uniform1f(at('D'), detail);
            gl.uniform1i(at('N'), count);
            gl.uniform3fv(at('C'), rgb);
            gl.uniform2fv(at('Z'), drift);
            gl.uniform1fv(at('H'), wave);
            gl.uniform1f(at('G'), awake);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose() {
            canvas.removeEventListener('webglcontextlost', lost);
            canvas.removeEventListener('webglcontextrestored', begin);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
    };
}
