import { iconByName } from '../../icons/iconByName';
import { AnimatedEmoji } from './AnimatedEmoji';
import { EmojiPicker } from './EmojiPicker';
import { IconPicker, type IconPickerProps } from './IconPicker';
import { IconEmojiPicker, type IconEmojiChoice } from './IconEmojiPicker';
import { PickerPopover, type PickerPopoverProps } from './PickerPopover';

const SIZES = {
    sm: { box: 'w-8 h-8 rounded-[var(--radius-md)]', icon: 'w-4 h-4', px: 16 },
    md: { box: 'w-10 h-10 rounded-[var(--radius-lg)]', icon: 'w-5 h-5', px: 20 },
    lg: { box: 'w-12 h-12 rounded-[var(--radius-lg)]', icon: 'w-6 h-6', px: 24 },
} as const;

type PopoverOptions = Pick<PickerPopoverProps, 'open' | 'onOpenChange' | 'anchor' | 'toCssPx'> & { size?: keyof typeof SIZES };

const boxClass = (size: keyof typeof SIZES) =>
    `${SIZES[size].box} shrink-0 flex items-center justify-center bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-primary)] transition-colors cursor-pointer`;

/** The current icon or emoji, drawn at a trigger size. */
export function ChoiceGlyph({ choice, size = 'lg' }: { choice?: IconEmojiChoice; size?: keyof typeof SIZES }) {
    if (choice?.type === 'emoji') return <AnimatedEmoji emoji={choice.value} size={SIZES[size].px} />;
    const Icon = iconByName(choice?.value) ?? iconByName('Folder');
    return Icon ? <Icon className={SIZES[size].icon} size={SIZES[size].px} /> : null;
}

/** A button showing the icon; opens the IconPicker in a popover and closes after a pick. */
export function IconPickerButton({ value, onChange, size = 'lg', ...rest }: PopoverOptions & Omit<IconPickerProps, 'onSelect' | 'value'> & { value?: string; onChange: (name: string) => void }) {
    const { open, onOpenChange, anchor, toCssPx, ...pickerProps } = rest;
    return <PickerPopover label="Choose an icon" open={open} onOpenChange={onOpenChange} anchor={anchor} toCssPx={toCssPx}
        triggerClassName={boxClass(size)} trigger={<ChoiceGlyph choice={value ? { type: 'icon', value } : undefined} size={size} />}>
        {close => <IconPicker autoFocus {...pickerProps} value={value} onSelect={name => { onChange(name); close(); }} />}
    </PickerPopover>;
}

/** A button showing the emoji; opens the EmojiPicker in a popover and closes after a pick. */
export function EmojiPickerButton({ value, onChange, size = 'lg', ...rest }: PopoverOptions & { value?: string; onChange: (emoji: string) => void }) {
    return <PickerPopover label="Choose an emoji" {...rest} triggerClassName={boxClass(size)}
        trigger={value ? <AnimatedEmoji emoji={value} size={SIZES[size].px} /> : <ChoiceGlyph size={size} />}>
        {close => <div className="min-h-0 flex-1 [&>div]:!h-full [&>div]:!w-full [&>div]:!rounded-[var(--radius-none)] [&>div]:!border-0 [&>div]:!shadow-none">
            <EmojiPicker noAnimation onSelect={emoji => { onChange(emoji); close(); }} />
        </div>}
    </PickerPopover>;
}

/** A button showing the current icon or emoji; opens the Icons | Emoji panel in a popover. */
export function IconEmojiPickerButton({ value, onChange, size = 'lg', ...rest }: PopoverOptions & Omit<IconPickerProps, 'onSelect' | 'value'> & { value?: IconEmojiChoice; onChange: (choice: IconEmojiChoice) => void }) {
    const { open, onOpenChange, anchor, toCssPx, ...pickerProps } = rest;
    return <PickerPopover label="Choose an icon or emoji" open={open} onOpenChange={onOpenChange} anchor={anchor} toCssPx={toCssPx}
        triggerClassName={boxClass(size)} trigger={<ChoiceGlyph choice={value} size={size} />}>
        {close => <IconEmojiPicker autoFocus {...pickerProps} value={value} onSelect={choice => { onChange(choice); close(); }} />}
    </PickerPopover>;
}

export type PickerButtonSize = keyof typeof SIZES;
