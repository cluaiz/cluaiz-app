import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import type { LauncherTriggerSituation, WidgetStudioConfig } from './types';

export const FIXED_POPUP_STAY_SECS = 8;

export interface NotifSimState {
    phase: 'idle' | 'showing' | 'folded' | 'exhausted';
    sentCount: number;
    unreadCount: number;
    secsLeft: number;
}

export const INITIAL_NOTIF_SIM: NotifSimState = {
    phase: 'idle',
    sentCount: 0,
    unreadCount: 0,
    secsLeft: 0,
};

export function widgetThemeVars(config: WidgetStudioConfig): CSSProperties | undefined {
    const vars: Record<string, string> = {};
    if (config.window.theme === 'light' || config.window.theme === 'dark') {
        Object.assign(vars, THEMES[config.window.theme].properties);
    }
    if (config.window.accentMode === 'custom' && config.window.customAccent) {
        vars['--accent-color'] = config.window.customAccent;
        vars['--accent-contrast'] = contrastColor(config.window.customAccent);
    }
    return Object.keys(vars).length > 0 ? (vars as CSSProperties) : undefined;
}

export function resolveActiveTrigger(config: WidgetStudioConfig, sentCount = 1): LauncherTriggerSituation {
    const list = config.launcher.triggerBehaviors;
    const enabled = Array.isArray(list) && list.length > 0 ? list : (['time'] as LauncherTriggerSituation[]);
    const idx = Math.max(0, sentCount - 1) % enabled.length;
    return enabled[idx];
}

export function resolveNotifText(config: WidgetStudioConfig, sentCount = 1): string {
    const l = config.launcher;
    if (l.triggerMode === 'fixed' && l.messageSource === 'custom') {
        const behavior = resolveActiveTrigger(config, sentCount);
        const pool = (l.triggerMessages?.[behavior] ?? []).map(s => s.trim()).filter(Boolean);
        if (pool.length > 0) {
            return l.triggerMessagePick === 'rotate'
                ? pool[Math.max(0, sentCount - 1) % pool.length]
                : pool[0];
        }
        if (l.teaserMessage.trim()) return l.teaserMessage.trim();
    }
    return config.identity.greeting || 'Hi! How can I help you today?';
}

export function NotifBubble({
    config,
    sentCount = 1,
    align = 'right',
    onHoverChange,
    onOpen,
    onDismiss,
}: {
    config: WidgetStudioConfig;
    sentCount?: number;
    paused?: boolean;
    align?: 'left' | 'right';
    onHoverChange?: (hovered: boolean) => void;
    onOpen: () => void;
    onDismiss: () => void;
}) {
    const themeVars = widgetThemeVars(config);

    return (
        <div
            style={themeVars}
            className="relative mb-xs flex w-fit min-w-44 max-w-[min(17.5rem,calc(100vw-3rem))] flex-col rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
            role="status"
            aria-live="polite"
            onMouseEnter={() => onHoverChange?.(true)}
            onMouseLeave={() => onHoverChange?.(false)}
        >
            <div className="flex items-start gap-sm px-md py-sm">
                <button
                    type="button"
                    onClick={onOpen}
                    className="flex min-w-0 flex-1 cursor-pointer text-left"
                >
                    <span className="line-clamp-3 text-xs leading-relaxed text-[var(--text-primary)]">
                        {resolveNotifText(config, sentCount)}
                    </span>
                </button>
                <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={onDismiss}
                    className="state-layer flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] opacity-70 transition-opacity hover:opacity-100"
                >
                    <X style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                </button>
            </div>
            <span
                aria-hidden="true"
                className={`absolute -bottom-[6px] h-2.5 w-2.5 rotate-45 border-b border-r border-[var(--border-color)] bg-[var(--bg-secondary)] ${
                    align === 'left' ? 'left-4' : 'right-4'
                }`}
            />
        </div>
    );
}
