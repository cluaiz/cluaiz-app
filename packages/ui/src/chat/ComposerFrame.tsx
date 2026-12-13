import React from 'react';
import BorderGlow from '../effects/BorderGlow';

export interface ComposerFrameProps {
    children: React.ReactNode;
    /** Floating composer (empty chat). Kept for callers; the box looks the same in both places. */
    floating?: boolean;
    /** Private chat: dashed muted border. */
    isPrivate?: boolean;
    /** Files are dragged over the box: accent border. */
    draggingOver?: boolean;
    /** Voice input is on: the glow follows `voiceFrequency`. */
    voiceActive?: boolean;
    voiceFrequency?: number;
    onDragOver?: React.DragEventHandler<HTMLDivElement>;
    onDragLeave?: React.DragEventHandler<HTMLDivElement>;
    onDrop?: React.DragEventHandler<HTMLDivElement>;
}

/** The App chat's input box: --radius-lg box, drop zone, private-chat style, and a glow only while voice input is on. */
export function ComposerFrame({ children, isPrivate = false, draggingOver = false, voiceActive = false, voiceFrequency, onDragOver, onDragLeave, onDrop }: ComposerFrameProps) {
    return (
        <BorderGlow
            className="w-full min-w-0 max-w-full z-sticky"
            edgeSensitivity={0}
            glowColor="var(--accent-color-rgb)"
            backgroundColor="var(--bg-secondary)"
            borderRadius={14}
            glowRadius={60}
            glowIntensity={1}
            coneSpread={20}
            animated={false}
            hoverGlow={false}
            colors={['#c084fc', '#f472b6', '#38bdf8']}
            active={voiceActive}
            frequency={voiceFrequency}
        >
            <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative z-sticky flex flex-col w-full max-w-full min-w-0 gap-1.5 bg-[var(--bg-secondary)] rounded-[var(--radius-lg)] border p-2.5 @lg/chat:p-md @max-[300px]/chat:p-1.5 transition-all duration-normal ${draggingOver
                    ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30 bg-[var(--accent-color)]/5'
                    : 'border-[var(--border-color)]/60 hover:border-[var(--border-color)] focus-within:border-[var(--accent-color)]/40'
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
