import { Brain, Zap, Sparkles, Flame, Wand2 } from '../icon/lucide';

/** The reasoning effort steps of the composer slider, left (faster) to right (smarter). */
export const PROMPT_EFFORTS = ['Low', 'Medium', 'High', 'Max'] as const;

export interface EffortVisualConfig {
    label: string;
    Icon: any;
    iconColor: string;
    levelColor: string;
    starOpacity: number;
    particleLimit: number;
    particleSpeed: number;
}

/** Returns visual styling and particle parameters for a reasoning effort level. */
export function getEffortConfig(effortNorm: string): EffortVisualConfig {
    switch (effortNorm) {
        case 'low':
            return {
                label: 'Low', Icon: Zap, iconColor: 'text-[var(--text-muted)]',
                levelColor: 'color-mix(in srgb, var(--text-muted) 85%, transparent)',
                starOpacity: 0.45, particleLimit: 6, particleSpeed: 0.7,
            };
        case 'high':
            return {
                label: 'High', Icon: Sparkles, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'color-mix(in srgb, var(--accent-color) 85%, white 15%)',
                starOpacity: 0.95, particleLimit: 22, particleSpeed: 1.3,
            };
        case 'max':
            return {
                label: 'Max', Icon: Flame, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'var(--accent-color)',
                starOpacity: 1.0, particleLimit: 32, particleSpeed: 1.6,
            };
        case 'auto':
            return {
                label: 'Auto', Icon: Wand2, iconColor: 'text-[var(--accent-color)]',
                levelColor: 'var(--accent-color)',
                starOpacity: 0.65, particleLimit: 10, particleSpeed: 0.85,
            };
        case 'medium':
        default:
            return {
                label: 'Medium', Icon: Brain, iconColor: 'text-[var(--text-primary)]',
                levelColor: 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)',
                starOpacity: 0.75, particleLimit: 14, particleSpeed: 1.0,
            };
    }
}

export const getEffortColor = (eff: string) => {
    const norm = eff.toLowerCase();
    if (norm === 'low') return 'color-mix(in srgb, var(--text-muted) 85%, transparent)';
    if (norm === 'medium') return 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)';
    if (norm === 'high') return 'color-mix(in srgb, var(--accent-color) 85%, white 15%)';
    return 'var(--accent-color)';
};
