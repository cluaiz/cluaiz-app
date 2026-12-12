import { iconByName } from '../../../packages/sdk/src/icons/iconByName';
import { AnimatedEmoji } from '../../../packages/sdk/src/ui/pickers/AnimatedEmoji';
import { IconEmojiPickerButton, type PickerButtonSize } from '../../../packages/sdk/src/ui/pickers/PickerButtons';
import type { IconEmojiChoice } from '../../../packages/sdk/src/ui/pickers/IconEmojiPicker';
import { toCssPx } from '../../core/appZoom';

/** A project icon is either an icon name ("Folder") or an emoji stored as "emoji:🚀". */
const EMOJI_PREFIX = 'emoji:';

/** Shown before a search, so the common project icons come first. */
const SUGGESTED = ['Folder', 'FolderCode', 'GitBranch', 'Code', 'Terminal', 'Cpu', 'Database', 'BookOpen',
    'Briefcase', 'Globe', 'Layers', 'Sparkles', 'Wrench', 'FileText', 'Shield', 'Rocket', 'Brain', 'Compass',
    'Box', 'Zap', 'Server', 'ChartLine', 'Microscope', 'PenTool'];

export function ProjectIcon({
    name,
    className = 'w-4 h-4',
    size,
}: {
    name?: string;
    className?: string;
    size?: number;
}) {
    if (name?.startsWith(EMOJI_PREFIX)) {
        return <span className={`inline-flex items-center justify-center leading-none ${className}`} style={{ fontSize: size ?? '1em' }}>
            <AnimatedEmoji emoji={name.slice(EMOJI_PREFIX.length)} size={size ?? '1.2em'} />
        </span>;
    }
    const Comp = iconByName(name) ?? iconByName('Folder');
    return Comp ? <Comp className={className} size={size} /> : null;
}

const toChoice = (value: string): IconEmojiChoice =>
    value?.startsWith(EMOJI_PREFIX) ? { type: 'emoji', value: value.slice(EMOJI_PREFIX.length) } : { type: 'icon', value };

/**
 * Icon / Emoji picker for projects: the SDK IconEmojiPickerButton with the project value format ("Folder" or
 * "emoji:🚀") and the App's CSS zoom. `open` / `onOpenChange` make it controllable (for a "Change icon" menu
 * item). With `anchor` (a screen point, e.g. where a context menu was opened) no trigger button is shown.
 */
export function ProjectIconPicker({
    value,
    onChange,
    open,
    onOpenChange,
    size = 'lg',
    anchor,
}: {
    value: string;
    onChange: (iconName: string) => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    size?: PickerButtonSize;
    anchor?: { x: number; y: number };
}) {
    return <IconEmojiPickerButton value={toChoice(value)} size={size} open={open} onOpenChange={onOpenChange} anchor={anchor}
        toCssPx={toCssPx} suggested={SUGGESTED}
        onChange={choice => onChange(choice.type === 'emoji' ? EMOJI_PREFIX + choice.value : choice.value)} />;
}
