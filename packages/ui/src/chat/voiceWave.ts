const WAVE_EVERY = 4;
const WAVE_MAX = 80;

/** What a running waveform remembers: the bars so far and the one being measured. */
export interface WaveState { hist: number[]; tick: number; acc: number }

/** Draws one frame of the voice bars, which run from right to left. `level` and `floor` (height of silence) are 0 to 1. */
export const drawWave = (s: WaveState, canvas: HTMLCanvasElement, level: number, color: string, floor: number) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const W = Math.max(1, Math.round(rect.width * dpr));
  const H = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  s.acc = Math.max(s.acc, level);
  s.tick = (s.tick + 1) % WAVE_EVERY;
  if (s.tick === 0) {
    s.hist.push(s.acc);
    s.acc = 0;
    if (s.hist.length > WAVE_MAX) s.hist.shift();
  }
  const bw = 3 * dpr;
  const step = 5 * dpr;
  const shift = (s.tick / WAVE_EVERY) * step;
  ctx.clearRect(0, 0, W, H);

  // Canvas 2D cannot parse CSS variable strings like 'var(--accent-color)'
  // Resolve the CSS variable directly from canvas computed style
  let resolvedColor = color;
  if (color && color.startsWith('var(')) {
    const varName = color.slice(4, -1).trim();
    resolvedColor = getComputedStyle(canvas).getPropertyValue(varName).trim() || '#38bdf8';
  }
  ctx.fillStyle = resolvedColor;

  for (let i = 0; i < s.hist.length; i += 1) {
    const v = s.hist[s.hist.length - 1 - i];
    const x = W - (i + 1) * step - shift;
    if (x + bw < 0) break;
    const minH = 2.5 * dpr;
    const h = Math.max(minH, (floor + (1 - floor) * v) * H);
    const t = Math.min(1, Math.max(0, (x + bw / 2) / (W * 0.55)));
    const fade = t * t * (3 - 2 * t);
    ctx.globalAlpha = (0.35 + 0.65 * v) * fade;
    ctx.beginPath();
    ctx.roundRect(x, (H - h) / 2, bw, h, bw / 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};
