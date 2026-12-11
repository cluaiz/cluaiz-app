import React from 'react';
import { SlidersHorizontal } from '../../../../packages/sdk/src/icons/animated/named';
import { useChatControlsStore } from '../../../store/chat/useChatControlsStore';
import { getEffortColor, type EffortVisualConfig } from './chatInputHelpers';
import { Button } from '../../../../packages/sdk/src/ui';

const PROMPT_EFFORTS = ['Low', 'Medium', 'High', 'Max'] as const;
const CELESTIAL_STARS = [
    { left: '10%', top: '35%', size: 2, op: 0.85 },
    { left: '22%', top: '65%', size: 1.5, op: 0.7 },
    { left: '38%', top: '28%', size: 2.5, op: 0.95 },
    { left: '52%', top: '70%', size: 1.5, op: 0.75 },
    { left: '68%', top: '32%', size: 2, op: 0.9 },
    { left: '82%', top: '62%', size: 1.5, op: 0.7 },
    { left: '92%', top: '38%', size: 2, op: 0.85 },
];

const thumbLeft = (i: number, total: number) => `calc(3px + (100% - 28px) * ${i / Math.max(1, total - 1)})`;
const dotLeft = (i: number, total: number) => `calc(14px + (100% - 28px) * ${i / Math.max(1, total - 1)})`;

interface ChatEffortPopoverProps {
    effortRef: React.RefObject<HTMLDivElement | null>;
    effort: string | number;
    effortConfig: EffortVisualConfig;
    isOpen: boolean;
    onToggle: () => void;
    onClose: () => void;
    onChooseEffort: (level: string) => void;
}

/** Reasoning effort button and gradient slider popover in the chat composer. */
export const ChatEffortPopover: React.FC<ChatEffortPopoverProps> = ({
    effortRef,
    effort,
    effortConfig,
    isOpen,
    onToggle,
    onClose,
    onChooseEffort,
}) => {
    const effortNorm = String(effort).toLowerCase();
    const isMaxEffort = effortNorm === 'max';
    const activeEffortIdx = PROMPT_EFFORTS.findIndex(e => e.toLowerCase() === effortNorm);
    const sliderIdx = activeEffortIdx >= 0 ? activeEffortIdx : 1;
    const displayEffortLabel = typeof effort === 'number' ? `${effort} tok` : String(effort);
    const ActiveEffortIcon = effortConfig.Icon;

    const handleEffortPointer = (e: React.PointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const innerX = e.clientX - rect.left - 14;
        const availableWidth = Math.max(1, rect.width - 28);
        const k = Math.max(0, Math.min(1, innerX / availableWidth));
        const clamped = Math.round(k * (PROMPT_EFFORTS.length - 1));
        onChooseEffort(PROMPT_EFFORTS[clamped].toLowerCase());
    };

    const handleEffortKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
        if (step) {
            e.preventDefault();
            const next = Math.max(0, Math.min(PROMPT_EFFORTS.length - 1, sliderIdx + step));
            onChooseEffort(PROMPT_EFFORTS[next].toLowerCase());
        } else if (e.key === 'Escape') {
            onClose();
        }
    };

    return (
        <div ref={effortRef}>
            <Button variant="bare"
                type="button"
                onClick={onToggle}
                className={`flex items-center gap-1 @lg/chat:gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-px-11 @lg/chat:text-xs font-medium border border-transparent cursor-pointer select-none ${
                    isOpen
                        ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                        : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                } ${isMaxEffort ? 'font-semibold' : ''}`}
                title={`Reasoning Effort: ${displayEffortLabel} (default for all chats)`}
                aria-label="Reasoning Effort"
                aria-expanded={isOpen}
            >
                <ActiveEffortIcon className="w-3.5 h-3.5 flex-shrink-0 transition-colors duration-200 text-current" />
                <span className="hidden @sm/chat:inline capitalize">{displayEffortLabel}</span>
            </Button>

            {isOpen && (
                <div
                    className="absolute bottom-full left-0 mb-2 w-64 max-w-full bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-3 z-50 flex flex-col select-none animate-in fade-in slide-in-from-bottom-2 duration-150"
                    role="dialog"
                    aria-label="Reasoning Effort Control"
                >
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[var(--text-muted)]" title="Saved as the default for all chats">Effort</span>
                        <span className="font-semibold capitalize" style={{ color: effortConfig.levelColor }}>
                            {displayEffortLabel}
                        </span>
                        <Button variant="bare"
                            type="button"
                            aria-label="Thinking and chat settings"
                            title="Custom thinking budget and more settings"
                            onClick={() => { onClose(); useChatControlsStore.getState().setPanelOpen(true); }}
                            className="inline-flex text-[var(--text-muted)] hover:text-[var(--accent-color)] cursor-pointer"
                        >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="bare"
                            type="button"
                            onClick={() => onChooseEffort(effort === 'auto' ? 'medium' : 'auto')}
                            className={`ml-auto px-2 py-0.5 text-px-10 font-medium rounded-full transition-colors cursor-pointer border ${
                                effort === 'auto'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] border-[var(--accent-color)]/40 font-semibold'
                                    : 'text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                            }`}
                        >
                            Auto
                        </Button>
                    </div>

                    <div className="mt-1 text-px-10 leading-4 text-[var(--text-muted)]">Default for all chats</div>

                    <div className="mt-2.5 flex justify-between text-px-11 leading-4 text-[var(--text-muted)]">
                        <span>Faster</span>
                        <span>Smarter</span>
                    </div>

                    <div
                        className="relative mt-1.5 h-[28px] cursor-pointer touch-none rounded-full outline-none select-none overflow-hidden shadow-[0_0_15px_rgba(var(--accent-color-rgb,120,119,198),0.35),inset_0_1px_2px_rgba(255,255,255,0.15)]"
                        style={{
                            background: 'linear-gradient(90deg, color-mix(in srgb, var(--text-muted) 20%, transparent) 0%, color-mix(in srgb, var(--accent-color) 45%, transparent) 45%, var(--accent-color) 100%)'
                        }}
                        role="slider"
                        tabIndex={0}
                        aria-label="Effort Slider"
                        aria-valuemin={0}
                        aria-valuemax={PROMPT_EFFORTS.length - 1}
                        aria-valuenow={sliderIdx}
                        aria-valuetext={PROMPT_EFFORTS[sliderIdx]}
                        onPointerDown={e => {
                            if (e.button !== 0) return;
                            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                            e.currentTarget.focus({ preventScroll: true });
                            handleEffortPointer(e);
                        }}
                        onPointerMove={e => { if (e.buttons & 1) handleEffortPointer(e); }}
                        onKeyDown={handleEffortKeyDown}
                    >
                        <div className="absolute inset-0 pointer-events-none">
                            {CELESTIAL_STARS.map((star, idx) => (
                                <i
                                    key={idx}
                                    className="absolute rounded-full bg-white"
                                    style={{
                                        left: star.left, top: star.top,
                                        width: `${star.size}px`, height: `${star.size}px`,
                                        opacity: star.op,
                                        boxShadow: `0 0 4px rgba(255, 255, 255, ${star.op})`
                                    }}
                                />
                            ))}
                        </div>

                        {PROMPT_EFFORTS.map((label, i) => (
                            <i
                                key={label}
                                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-200 ${
                                    sliderIdx >= i
                                        ? 'w-2 h-2 bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] opacity-100 ring-1 ring-white/50'
                                        : 'w-1.5 h-1.5 bg-white/40 opacity-70'
                                }`}
                                style={{ left: dotLeft(i, PROMPT_EFFORTS.length) }}
                            />
                        ))}

                        <span
                            className="absolute top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_12px_rgba(255,255,255,0.8)] transition-all duration-150 pointer-events-none ring-2 ring-white/80 active:scale-95"
                            style={{ left: thumbLeft(sliderIdx, PROMPT_EFFORTS.length) }}
                        />
                    </div>

                    <div className="mt-2 flex justify-between px-1 text-px-10 font-mono">
                        {PROMPT_EFFORTS.map((label, i) => {
                            const isCurrent = sliderIdx === i && effort !== 'auto';
                            return (
                                <Button variant="bare"
                                    key={label}
                                    type="button"
                                    onClick={() => onChooseEffort(label.toLowerCase())}
                                    style={isCurrent ? { color: getEffortColor(label) } : undefined}
                                    className={`transition-colors cursor-pointer ${
                                        isCurrent ? 'font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    {label}
                                </Button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};
