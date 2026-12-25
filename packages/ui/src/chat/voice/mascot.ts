/** The fur of the mascot from public/logo/logo.svg of the App, in its 1024 x 1024 field. The shader draws the eyes, because they move. */
const FUR = 'M871,122 859,114 849,112 819,117 784,132 739,160 691,199 653,238 623,278 603,317 585,274 564,244 538,221 503,203 477,196 452,193 420,194 395,200 419,215 437,231 455,254 464,274 436,273 413,276 388,284 363,299 345,261 317,220 288,189 243,152 196,125 169,116 146,116 137,121 126,132 105,166 85,224 78,275 80,326 90,372 107,411 132,446 169,483 152,499 128,516 110,525 82,531 81,533 88,552 96,565 118,588 148,605 180,612 169,626 143,649 114,664 85,671 86,678 95,697 108,711 130,724 159,730 190,726 180,739 172,758 171,784 173,793 182,814 192,828 222,853 240,862 262,868 245,837 239,817 238,796 255,815 275,825 296,826 312,819 284,802 265,783 253,763 248,744 249,722 257,697 276,661 293,636 297,632 310,635 336,635 377,625 415,606 453,575 450,591 440,617 426,643 409,665 438,667 479,657 518,635 552,604 580,567 601,526 623,573 638,596 654,616 677,638 710,657 723,693 727,717 726,739 715,769 705,783 689,799 654,821 671,827 692,826 711,819 727,808 724,826 718,842 706,861 693,875 719,871 749,858 769,844 793,816 802,797 807,773 806,753 798,729 828,732 850,728 876,715 892,700 904,675 876,670 856,661 827,637 813,616 852,610 891,593 902,585 918,568 928,550 931,539 907,542 890,541 866,535 834,518 807,493 840,469 873,429 898,380 914,324 918,292 918,253 912,207 899,166 888,144ZM826,195 841,209 849,226 855,247 859,278 856,326 839,381 819,420 799,447 769,412 743,393 760,379 777,357 787,330 787,316 784,312 766,314 703,336 691,339 688,337 705,304 725,275 746,250 789,210 811,197ZM173,193 187,196 203,205 239,236 277,281 293,306 303,327 302,331 282,328 251,319 223,307 213,306 206,313 205,326 209,344 213,357 223,373 246,392 219,407 188,440 168,413 152,380 139,339 134,309 134,279 139,248 153,212 165,197Z';
const FIELD = 1024;
/** Pixels of the picture. */
const SIZE = 160;
/** Rounds of blowing the shape up; more change nothing that can be seen. */
const ROUNDS = 70;

/** Squared distance to the nearest place where `f` is 0, along one line (Felzenszwalb and Huttenlocher, Distance Transforms of Sampled Functions, 2012). */
function along(f: Float64Array, n: number, out: Float64Array, at: Int32Array, from: Float64Array): void {
    let k = 0;
    at[0] = 0; from[0] = -Infinity; from[1] = Infinity;
    for (let q = 1; q < n; q += 1) {
        let s = 0;
        do { const r = at[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r)); } while (s <= from[k] && --k > -1);
        k += 1; at[k] = q; from[k] = s; from[k + 1] = Infinity;
    }
    for (let q = 0, i = 0; q < n; q += 1) { while (from[i + 1] < q) i += 1; out[q] = (q - at[i]) ** 2 + f[at[i]]; }
}

/** How high every place stands when the flat shape is blown up like a balloon that is held at its edge (Poisson's equation, successive over-relaxation), 0 to 1. */
function blownUp(inside: Float64Array): Float32Array {
    const high = new Float32Array(SIZE * SIZE);
    for (let round = 0; round < ROUNDS; round += 1) for (let y = 1; y < SIZE - 1; y += 1) for (let x = 1; x < SIZE - 1; x += 1) {
        const i = y * SIZE + x;
        if (inside[i] > 0) high[i] += 1.9 * ((high[i - 1] + high[i + 1] + high[i - SIZE] + high[i + SIZE] + 1) / 4 - high[i]);
    }
    const most = Math.sqrt(high.reduce((a, b) => Math.max(a, b), 1e-6));
    return high.map(one => Math.sqrt(Math.max(0, one)) / most);
}

/** The mascot, SIZE x SIZE from the top left, two numbers for each place: the distance to its edge as a part of the width (more than 0 is inside), and its height as a round body. So it stays sharp at every size and takes light like a solid thing. */
export function mascotShape(): { size: number; data: Float32Array } | null {
    const c = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }).getContext('2d', { willReadFrequently: true }), data = new Float32Array(SIZE * SIZE * 2);
    if (!c) return null;
    c.scale(SIZE / FIELD, SIZE / FIELD);
    c.fill(new Path2D(FUR), 'evenodd');
    const alpha = c.getImageData(0, 0, SIZE, SIZE).data, line = new Float64Array(SIZE), done = new Float64Array(SIZE), at = new Int32Array(SIZE), from = new Float64Array(SIZE + 1);
    const distance = (inside: boolean) => {
        // A pixel that is partly covered lies that part of a pixel from the edge
        const grid = Float64Array.from({ length: SIZE * SIZE }, (_, i) => { const part = alpha[i * 4 + 3] / 255, own = inside ? part : 1 - part; return own <= 0 ? 0 : own < 1 ? Math.max(0, own - .5) ** 2 : 1e9; });
        for (const [step, next] of [[SIZE, 1], [1, SIZE]]) for (let i = 0; i < SIZE; i += 1) {
            for (let j = 0; j < SIZE; j += 1) line[j] = grid[i * next + j * step];
            along(line, SIZE, done, at, from);
            for (let j = 0; j < SIZE; j += 1) grid[i * next + j * step] = done[j];
        }
        return grid;
    };
    const within = distance(true), without = distance(false);
    const high = blownUp(within);
    for (let i = 0; i < high.length; i += 1) { data[i * 2] = (Math.sqrt(within[i]) - Math.sqrt(without[i])) / SIZE; data[i * 2 + 1] = high[i]; }
    return { size: SIZE, data };
}
