import React from 'react';
import BorderGlow from '../effects/BorderGlow';
import { useVoiceLevel } from './useVoiceLevel';

export interface ComposerFrameProps {
    children: React.ReactNode;
    /** Floating composer (empty chat): wider, animated glow. */
    floating?: boolean;
    /** Private chat: dashed muted border. */
    isPrivate?: boolean;
    /** Files are dragged over the box: accent border. */
    draggingOver?: boolean;
    /** Voice input is on: the glow follows `voiceFrequency`. */
    voiceActive?: boolean;
    /** Loudness, 0 to 1; a function is asked for it while `voiceActive`, so only the frame is drawn again. */
    voiceFrequency?: number | (() => number);
    onDragOver?: React.DragEventHandler<HTMLDivElement>;
    onDragLeave?: React.DragEventHandler<HTMLDivElement>;
    onDrop?: React.DragEventHandler<HTMLDivElement>;
}

/**
 * The App chat's input box. One row (no left toolbar parts, `data-composer-layout="single"` from ChatComposerContent) is a
 * pill: --composer-r is 0.75 x --control-h, at least half the row height. Split (two rows) eases back to --radius-lg
 * over --motion-normal. A literal --radius-full (9999px) is not used: a radius animated down from 9999px stays a pill
 * until the last frame and then snaps.
 *
 * The App chat's input box: glow border on hover and during voice input, drop zone and private-chat style. */
export function ComposerFrame({ children, floating = false, isPrivate = false, draggingOver = false, voiceActive = false, voiceFrequency, onDragOver, onDragLeave, onDrop }: ComposerFrameProps) {
    const level = useVoiceLevel(voiceFrequency, voiceActive);
    return (
        <BorderGlow
            className="w-full min-w-0 max-w-full z-sticky [--composer-r:var(--radius-lg)] has-[[data-composer-layout=single]]:[--composer-r:calc(var(--control-h)*0.75)]"
            edgeSensitivity={0}
            glowColor="var(--accent-color-rgb)"
            backgroundColor="var(--bg-secondary)"
            borderRadius="var(--composer-r)"
            glowRadius={floating ? 80 : 60}
            glowIntensity={1}
            coneSpread={20}
            animated={floating}
            colors={['#c084fc', '#f472b6', '#38bdf8']}
            active={voiceActive}
            frequency={level}
        >
            <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative z-sticky flex flex-col w-full max-w-full min-w-0 gap-1.5 bg-[var(--bg-secondary)] rounded-[var(--composer-r)] border-[length:var(--border-w-hair)] p-2.5 @lg/chat:p-md @max-[300px]/chat:p-1.5 transition-all duration-normal ${draggingOver
                    ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30 bg-[var(--accent-color)]/5'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-color)] focus-within:border-[color-mix(in_srgb,var(--accent-color)_65%,transparent)]'
                }`}
                style={{
                    borderStyle: isPrivate ? 'dashed' : 'var(--border-style)',
                    ...(isPrivate && !draggingOver ? { borderColor: 'var(--text-muted)' } : {}),
                }}
            >
                {children}
            </div>
        </BorderGlow>
    );
}
