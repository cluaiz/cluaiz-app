import test from 'node:test';
import assert from 'node:assert/strict';
import { mascotShape } from '../packages/ui/src/chat/voice/mascot';

/** A canvas that can do what the shape needs: fill one path of straight lines, even-odd, in a square field. */
class Lines { edges: number[][] = []; constructor(path: string) {
    for (const part of path.split('Z')) {
        const at = [...part.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(one => [Number(one[1]), Number(one[2])]);
        at.forEach((from, i) => this.edges.push([...from, ...at[(i + 1) % at.length]]));
    }
} }
function canvas() {
    let scale = 1, alpha = new Uint8ClampedArray();
    const own = { width: 0, height: 0, getContext: () => ({
        scale: (by: number) => { scale = by; },
        fill({ edges }: Lines) {
            const { width, height } = own, FINE = 4;
            alpha = new Uint8ClampedArray(width * height * 4);
            for (let row = 0; row < height * FINE; row += 1) {
                const y = (row + .5) / FINE / scale, cuts = edges.filter(([, a, , b]) => a <= y !== b <= y).map(([x, a, z, b]) => (x + (y - a) / (b - a) * (z - x)) * scale).sort((a, b) => a - b);
                for (let cut = 0; cut + 1 < cuts.length; cut += 2) for (let x = Math.floor(cuts[cut]); x < cuts[cut + 1]; x += 1) {
                    const part = Math.min(x + 1, cuts[cut + 1]) - Math.max(x, cuts[cut]);
                    alpha[(Math.floor(row / FINE) * width + x) * 4 + 3] += Math.round(part * 255 / FINE);
                }
            }
        },
        getImageData: () => ({ data: alpha }) }) };
    return own;
}
Object.assign(globalThis, { document: { createElement: canvas }, Path2D: Lines });
const { size, data } = mascotShape()!;
/** Distance and height at a place of the logo's own field of 1024. */
const at = (x: number, y: number) => { const i = Math.round(y / 1024 * size) * size + Math.round(x / 1024 * size); return { edge: data[i * 2], high: data[i * 2 + 1] }; };

test('the mascot is a square picture with two numbers for each place', () => {
    assert.ok(size >= 128);
    assert.equal(data.length, size * size * 2);
    assert.ok(data.every(Number.isFinite));
});

test('its head is inside; the corners and the holes of its ears are outside', () => {
    for (const [x, y] of [[500, 420], [500, 600], [860, 150]]) assert.ok(at(x, y).edge > 0, `inside ${x} ${y}`);
    for (const [x, y] of [[10, 10], [1010, 10], [10, 1010], [1010, 1010], [500, 60], [185, 290], [800, 330]]) assert.ok(at(x, y).edge < 0, `outside ${x} ${y}`);
    // Far from the edge the number is the distance: the left upper corner to the nearest ear
    assert.ok(Math.abs(at(10, 10).edge) > .1);
});

test('it stands high in the middle and flat at its edge, never outside', () => {
    let most = 0;
    for (let i = 0; i < data.length; i += 2) {
        assert.ok(data[i + 1] >= 0 && data[i + 1] <= 1);
        if (data[i] < -.01) assert.equal(data[i + 1], 0);
        most = Math.max(most, data[i + 1]);
    }
    assert.ok(most > .99);
    assert.ok(at(500, 480).high > at(500, 215).high);
});
