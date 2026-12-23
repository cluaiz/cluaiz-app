import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig } from './types';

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

export function NotifBubble({
    config,
    secsLeft,
    staySecs,
    onOpen,
    onDismiss,
}: {
    config: WidgetStudioConfig;
    secsLeft: number;
    staySecs: number;
    onOpen: () => void;
    onDismiss: () => void;
}) {
    const themeVars = widgetThemeVars(config);
    const total = Math.min(staySecs || 8, 10);
    const pct = staySecs > 0 ? Math.max(0, Math.min(100, (secsLeft / total) * 100)) : 100;

    return (
        <div
            style={themeVars}
            className="animate-pop relative flex w-72 max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
            role="status"
        >
            <div className="flex items-start gap-sm p-md">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)]">
                    <LauncherIcon id={config.launcher.icon} sizeToken="var(--icon-sm)" mode="off" />
                </span>
                <button
                    type="button"
                    onClick={onOpen}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col gap-xs text-left"
                >
                    <span className="flex items-center justify-between gap-xs">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {config.identity.name || 'Support Assistant'}
                        </span>
                        <span className="shrink-0 text-2xs text-[var(--text-muted)]">Now</span>
                    </span>
                    <span className="line-clamp-2 text-xs leading-snug text-[var(--text-secondary)]">
                        {config.identity.greeting || 'Hi! How can I help you today?'}
                    </span>
                </button>
                <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={onDismiss}
                    className="state-layer flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[var(--text-muted)]"
                >
                    <X style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                </button>
            </div>
            {staySecs > 0 && (
                <div className="h-0.5 w-full bg-[var(--bg-tertiary)]">
                    <div
                        className="h-full bg-[var(--accent-color)] transition-[width] duration-1000 ease-linear"
                        style={{ width: `${pct}%` }}
                    />
                </div>
            )}
        </div>
    );
}
