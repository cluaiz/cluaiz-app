import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig } from './types';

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

export function resolveNotifText(config: WidgetStudioConfig): string {
    const l = config.launcher;
    if (l.triggerMode === 'fixed' && l.messageSource === 'custom' && l.teaserMessage.trim()) {
        return l.teaserMessage.trim();
    }
    return config.identity.greeting || 'Hi! How can I help you today?';
}

export function NotifBubble({
    config,
    paused = false,
    align = 'right',
    onHoverChange,
    onOpen,
    onDismiss,
}: {
    config: WidgetStudioConfig;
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
            className={`group relative mb-xs flex w-72 max-w-[calc(100vw-3rem)] flex-col rounded-xl border bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-[var(--shadow-lg)] transition-colors ${
                paused ? 'border-[var(--accent-color)]' : 'border-[var(--border-color)]'
            }`}
            role="status"
            aria-live="polite"
            onMouseEnter={() => onHoverChange?.(true)}
            onMouseLeave={() => onHoverChange?.(false)}
        >
            <div className="flex items-start gap-sm px-md py-sm">
                <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]">
                    <LauncherIcon id={config.launcher.icon} sizeToken="var(--icon-sm)" mode="off" />
                    <span
                        className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[var(--status-success)] ring-2 ring-[var(--bg-secondary)]"
                        aria-hidden="true"
                    />
                </span>
                <button
                    type="button"
                    onClick={onOpen}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 text-left"
                >
                    <span className="flex items-center justify-between gap-xs">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {config.identity.name || 'Support Assistant'}
                        </span>
                        <span className={`shrink-0 text-2xs ${paused ? 'font-medium text-[var(--accent-color)]' : 'text-[var(--text-muted)]'}`}>
                            {paused ? 'Held' : 'Now'}
                        </span>
                    </span>
                    <span className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {resolveNotifText(config)}
                    </span>
                </button>
                <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={onDismiss}
                    className="state-layer flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] opacity-70 transition-opacity hover:opacity-100"
                >
                    <X style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                </button>
            </div>
            <span
                aria-hidden="true"
                className={`absolute -bottom-[6px] h-2.5 w-2.5 rotate-45 border-b border-r bg-[var(--bg-secondary)] ${
                    align === 'left' ? 'left-4' : 'right-4'
                } ${paused ? 'border-[var(--accent-color)]' : 'border-[var(--border-color)]'}`}
            />
        </div>
    );
}
