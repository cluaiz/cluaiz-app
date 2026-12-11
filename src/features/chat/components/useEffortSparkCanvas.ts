import { useEffect, type RefObject } from 'react';
import type { EffortVisualConfig } from './chatInputHelpers';

/** Drives the subtle spark-burst canvas animation behind the effort button when triggered. */
export function useEffortSparkCanvas(
    sparkCanvasRef: RefObject<HTMLCanvasElement | null>,
    sparkBurstUntilRef: RefObject<number>,
    typingEnergyRef: RefObject<{ energy: number; strokes: number }>,
    effortConfig: EffortVisualConfig,
    effortNorm: string,
) {
    useEffect(() => {
        const canvas = sparkCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let raf = 0;
        let last = performance.now();
        let w = 0;
        let h = 0;
        let due = 0;
        let speed = 1;
        let pulse = 0;

        type Spark = {
            x: number; y: number; r: number; vy: number;
            sway: number; phase: number; life: number; span: number;
        };
        const parts: Spark[] = [];

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            w = rect.width;
            h = rect.height;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const spawn = (burst: boolean) => {
            parts.push({
                x: Math.random() * w,
                y: burst ? h * (0.2 + Math.random() * 0.8) : h + 3,
                r: 0.8 + Math.random() * 1.2,
                vy: -(6 + Math.random() * 8) * effortConfig.particleSpeed,
                sway: (Math.random() - 0.5) * 10,
                phase: Math.random() * Math.PI * 2,
                life: burst ? Math.random() * 1.2 : 0,
                span: 2.2 + Math.random() * 2.2,
            });
        };

        const initialCount = effortNorm === 'low' ? 3 : effortNorm === 'medium' ? 8 : effortNorm === 'high' ? 16 : 24;

        const tick = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            const timeLeft = sparkBurstUntilRef.current - now;
            if (timeLeft <= 0) {
                if (parts.length > 0) {
                    parts.length = 0;
                    ctx.clearRect(0, 0, w, h);
                }
                raf = requestAnimationFrame(tick);
                return;
            }

            if (parts.length === 0) {
                for (let i = 0; i < initialCount; i += 1) spawn(true);
            }

            const fadeProgress = Math.min(1, Math.max(0, timeLeft / 700));
            const typed = typingEnergyRef.current;
            typed.energy *= Math.exp(-dt / 0.8);
            pulse *= Math.exp(-dt / 0.16);
            if (typed.strokes > 0) {
                typed.strokes = 0;
                pulse = 1;
            }
            const energy = typed.energy;
            speed += (effortConfig.particleSpeed + energy * 5 - speed) * (1 - Math.exp(-dt / 0.15));
            due += dt;
            const interval = effortNorm === 'low' ? 0.35 : effortNorm === 'medium' ? 0.22 : 0.14;
            while (due > interval && timeLeft > 300) {
                due -= interval;
                if (parts.length < effortConfig.particleLimit) spawn(false);
            }
            ctx.clearRect(0, 0, w, h);
            const sparkColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-color').trim() || '#b39dff';
            ctx.fillStyle = sparkColor;
            ctx.shadowColor = sparkColor;
            ctx.shadowBlur = 4 + energy * 8 + pulse * 5;

            for (let i = parts.length - 1; i >= 0; i -= 1) {
                const p = parts[i];
                p.life += dt;
                if (p.life > p.span) {
                    parts.splice(i, 1);
                    continue;
                }
                const k = p.life / p.span;
                const twinkle = 0.7 + 0.3 * Math.sin((now / 160) * (1 + energy) + p.phase);
                p.y += p.vy * dt * speed;
                if (p.y < -4) {
                    p.y = h + 3;
                    p.x = Math.random() * w;
                }
                const edge = Math.min(1, Math.max(0, p.y / 14), Math.max(0, (h - p.y) / 14));
                ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * (0.8 + energy * 0.25) * twinkle * effortConfig.starOpacity * fadeProgress) * edge;
                ctx.beginPath();
                ctx.arc(
                    p.x + Math.sin((now / 900) * (1 + energy * 0.8) + p.phase) * p.sway,
                    p.y,
                    p.r * twinkle * (1 + energy * 0.35),
                    0,
                    Math.PI * 2,
                );
                ctx.fill();
            }
            raf = requestAnimationFrame(tick);
        };

        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(canvas);
        raf = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
            ctx.clearRect(0, 0, w, h);
        };
    }, [effortConfig, effortNorm, sparkCanvasRef, sparkBurstUntilRef, typingEnergyRef]);
}
