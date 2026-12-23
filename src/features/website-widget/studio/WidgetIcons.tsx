import {
    Bot,
    HelpCircle,
    MessageCircle,
    MessageSquare,
    Phone,
    Sparkles,
    type LucideIcon,
} from 'lucide-react';
import type { LauncherIconAnimationMode, LauncherIconId } from './types';

export interface LauncherIconOption {
    id: LauncherIconId;
    label: string;
    Icon: LucideIcon;
}

export const LAUNCHER_ICON_OPTIONS: LauncherIconOption[] = [
    { id: 'message-square', label: 'Chat', Icon: MessageSquare },
    { id: 'message-circle', label: 'Bubble', Icon: MessageCircle },
    { id: 'bot', label: 'Assistant', Icon: Bot },
    { id: 'sparkles', label: 'AI', Icon: Sparkles },
    { id: 'headphones', label: 'Support', Icon: Phone },
    { id: 'help-circle', label: 'Help', Icon: HelpCircle },
];

export function LauncherIcon({
    id,
    sizeToken = 'var(--icon-md)',
    animated = false,
    mode,
    activeClick = false,
    className = '',
}: {
    id: LauncherIconId;
    sizeToken?: string;
    animated?: boolean;
    mode?: LauncherIconAnimationMode;
    activeClick?: boolean;
    className?: string;
}) {
    const found = LAUNCHER_ICON_OPTIONS.find(item => item.id === id) ?? LAUNCHER_ICON_OPTIONS[0];
    const Icon = found.Icon;
    const resolved: LauncherIconAnimationMode = mode ?? (animated ? 'loop' : 'off');
    const modeCls =
        resolved === 'loop'
            ? 'cw-l-icon-alive'
            : resolved === 'hover'
                ? 'cw-l-icon-hover'
                : resolved === 'click' && activeClick
                    ? 'cw-l-icon-click'
                    : 'cw-l-icon-static';
    return (
        <span
            style={{ width: sizeToken, height: sizeToken }}
            className={`shrink-0 ${modeCls} ${className}`}
            data-icon={id}
            aria-hidden="true"
        >
            <Icon className="block h-full w-full" strokeWidth={2} />
        </span>
    );
}
