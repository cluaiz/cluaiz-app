import React from 'react';
import { useReducedMotion } from '../motion/useReducedMotion';

/** A short recording on its file card: plays in a loop and without sound while it can be seen, and stands still with Reduce motion. */
export function RecordingPreview({ src, name }: { src: string; name: string }) {
    const video = React.useRef<HTMLVideoElement>(null);
    const still = useReducedMotion();
    React.useEffect(() => {
        const el = video.current;
        if (!el || still) return;
        const seen = new IntersectionObserver(([entry]) => {
            // Refused only when the card goes away meanwhile
            if (entry.isIntersecting) void el.play().catch(() => {});
            else el.pause();
        });
        seen.observe(el);
        return () => { seen.disconnect(); el.pause(); };
    }, [still]);
    return <video ref={video} src={src} aria-label={name} loop muted playsInline preload="auto"
        className="w-full h-full object-cover rounded-[var(--radius-lg)]" />;
}
