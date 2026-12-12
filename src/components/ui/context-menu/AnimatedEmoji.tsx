import React, { useRef, useState } from 'react';
import { EmojiMeta } from '../../../../packages/sdk/src/ui/pickers/emojiMeta';
import { LottieEmoji } from './LottieEmoji';
import { useSectionHover } from '../../../../packages/sdk/src/icons/animated/named';

/** EmojiMeta keys are the code points in lowercase hex joined by "_" ("263a_fe0f"); some are stored without fe0f */
function lottiePath(emoji: string): string | undefined {
    const points = [...emoji].map((char) => char.codePointAt(0)!.toString(16));
    const full = points.join('_');
    return EmojiMeta[full]?.path
        ?? EmojiMeta[points.filter((point) => point !== 'fe0f').join('_')]?.path
        ?? EmojiMeta[`${full}_fe0f`]?.path;
}

/**
 * One emoji drawn with the same animated (Lottie) artwork as the emoji picker, playing once on hover like the
 * animated icons do. An emoji with no animation file falls back to the plain character. `size` is any CSS length;
 * the default 1.2em matches how tall an emoji character draws at the parent's font size.
 */
export function AnimatedEmoji({ emoji, size = '1.2em' }: { emoji: string; size?: string | number }) {
    const path = lottiePath(emoji);
    const anchor = useRef<HTMLSpanElement>(null);
    const [hoverCount, setHoverCount] = useState(0);
    useSectionHover(anchor, () => {
        if (path) setHoverCount((count) => count + 1);
        else anchor.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 240 });
    }, () => {}, true);
    // No animation file: the character in the same box, so it is the same size as an animated one
    if (!path) return <span ref={anchor} className="inline-flex shrink-0 items-center justify-center align-middle leading-none" style={{ width: size, height: size, fontSize: `calc(${typeof size === 'number' ? `${size}px` : size} * 0.85)` }}>{emoji}</span>;
    return <span ref={anchor} className="inline-flex shrink-0 items-center justify-center align-middle leading-none" style={{ width: size, height: size }}>
        <LottieEmoji key={path} path={path} alt={emoji} style={{ width: '100%', height: '100%' }} playOnHover={false} hoverCount={hoverCount} loop={false} autoplay={false} />
    </span>;
}
