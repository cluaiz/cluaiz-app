import * as Icons from '@cluaiz/ui/icon';
import type { LauncherIconId } from './types';

export interface LauncherIconOption {
    id: LauncherIconId;
    label: string;
    Icon: typeof Icons.MessageSquare;
}

export const LAUNCHER_ICON_OPTIONS: LauncherIconOption[] = [
    { id: 'message-square', label: 'Chat', Icon: Icons.MessageSquare },
    { id: 'message-circle', label: 'Bubble', Icon: Icons.MessageCircle },
    { id: 'bot', label: 'Assistant', Icon: Icons.Bot },
    { id: 'sparkles', label: 'AI', Icon: Icons.Sparkles },
    { id: 'headphones', label: 'Support', Icon: Icons.Phone },
    { id: 'help-circle', label: 'Help', Icon: Icons.HelpCircle },
];

export function LauncherIcon({
    id,
    size = 20,
    className,
}: {
    id: LauncherIconId;
    size?: number;
    className?: string;
}) {
    const found = LAUNCHER_ICON_OPTIONS.find(item => item.id === id) ?? LAUNCHER_ICON_OPTIONS[0];
    const Icon = found.Icon;
    return <Icon size={size} className={className} aria-hidden="true" />;
}
