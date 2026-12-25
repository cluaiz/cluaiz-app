import type { Rgb } from './look';
import type { VoiceRenderer } from './renderer';

const css = (colour: Rgb, alpha: number) => `rgba(${colour.map(part => Math.round(part * 255)).join(',')},${alpha})`;

/** A soft light that opens with the voice: for computers without WebGL2. */
export function createPlainVoice(canvas: HTMLCanvasElement): VoiceRenderer | null {
    const c = canvas.getContext('2d');
    return c && { simple: true, dispose() {}, draw({ width, height, scale, place, time, level, colours, dark }) {
        c.setTransform(scale, 0, 0, scale, 0, 0);
        c.clearRect(0, 0, width, height);
        colours.forEach((colour, i) => {
            const side = colours.length > 1 ? i / (colours.length - 1) * 2 - 1 : 0, wide = Math.min(place.width * .5, place.height * 1.6);
            const tall = place.height * (.2 + .3 * level), long = wide * (.5 + .4 * level), x = place.x + place.width / 2 + side * wide * .4 + Math.sin(time * .7 + i * 2) * wide * .08, y = place.y + place.height / 2;
            const light = c.createRadialGradient(0, 0, 0, 0, 0, 1), most = (dark ? .75 : .6) * (.45 + .55 * level);
            for (let step = 0; step <= 6; step += 1) light.addColorStop(step / 6, css(colour, most * (1 - step / 6) ** 2));
            c.save();
            c.translate(x, y);
            c.scale(long, tall);
            c.fillStyle = light;
            c.fillRect(-1, -1, 2, 2);
            c.restore();
        });
    } };
}
