import { useState } from 'react';
import { Button } from '../button';
import { AnimatedEmoji } from '../emoji/AnimatedEmoji';
import { EmojiPicker } from '../emoji/EmojiPicker';
import { IconPicker, type SingleIconPickerProps } from './IconPicker';
import { IconEmojiPicker, type IconEmojiChoice } from './IconEmojiPicker';
import { PickedIcon } from './iconSet';
import { PickerPopover, type PickerPopoverProps } from '../overlay';

const SIZES = {
    sm: { box: 'w-8 h-8 rounded-[var(--radius-md)]', icon: 'w-4 h-4', px: 16 },
    md: { box: 'w-10 h-10 rounded-[var(--radius-md)]', icon: 'w-5 h-5', px: 20 },
    lg: { box: 'w-12 h-12 rounded-[var(--radius-md)]', icon: 'w-6 h-6', px: 24 },
} as const;

type PopoverOptions = Pick<PickerPopoverProps, 'open' | 'onOpenChange' | 'anchor' | 'toCssPx'> & { size?: keyof typeof SIZES };
type GridOptions = Omit<SingleIconPickerProps, 'onSelect' | 'value' | 'multiple'>;

const boxClass = (size: keyof typeof SIZES) =>
    `${SIZES[size].box} shrink-0 flex items-center justify-center bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-primary)] transition-colors cursor-pointer`;

/** The current icon or emoji, drawn at a trigger size. */
export function ChoiceGlyph({ choice, size = 'lg' }: { choice?: IconEmojiChoice; size?: keyof typeof SIZES }) {
    if (choice?.type === 'emoji') return <AnimatedEmoji emoji={choice.value} size={SIZES[size].px} />;
    return <PickedIcon name={choice?.value} className={SIZES[size].icon} size={SIZES[size].px} />;
}

/** Multiple mode body: edits a copy of the saved names; Done applies it, Cancel drops it. */
function DraftIcons({ value, onDone, onCancel, ...gridProps }: GridOptions & { value: string[]; onDone: (names: string[]) => void; onCancel: () => void }) {
    const [draft, setDraft] = useState(value);
    return <div className="flex h-full min-h-0 flex-col">
        <IconPicker autoFocus {...gridProps} multiple value={draft} onChange={setDraft} />
        <div className="flex shrink-0 justify-end gap-sm border-t border-[var(--border-color)] p-sm">
            <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
            <Button size="sm" onClick={() => onDone(draft)}>Done</Button>
        </div>
    </div>;
}

export type IconPickerButtonProps = PopoverOptions & GridOptions & (
    | { multiple?: false; value?: string; onChange: (name: string) => void }
    | { multiple: true; value: string[]; onChange: (names: string[]) => void; label?: string }
);

/**
 * Opens the IconPicker in a popover. One icon: the button shows it and the popover closes after a pick.
 * `multiple`: a "Choose icons (n)" button; the popover shows chips and a count, with Cancel and Done.
 */
export function IconPickerButton(props: IconPickerButtonProps) {
    const { size = 'lg', open, onOpenChange, anchor, toCssPx } = props;
    const gridProps: GridOptions = { categories: props.categories, suggested: props.suggested, pageSize: props.pageSize, autoFocus: props.autoFocus };
    if (props.multiple) {
        const { value, onChange, label = 'Choose icons' } = props;
        return <PickerPopover label={label} open={open} onOpenChange={onOpenChange} anchor={anchor} toCssPx={toCssPx} width={360} height={460}
            triggerClassName="ui-btn ui-btn-outline ui-btn-sm" trigger={<>{label} ({value.length})</>}>
            {close => <DraftIcons {...gridProps} value={value} onCancel={close} onDone={names => { onChange(names); close(); }} />}
        </PickerPopover>;
    }
    const { value, onChange } = props;
    return <PickerPopover label="Choose an icon" open={open} onOpenChange={onOpenChange} anchor={anchor} toCssPx={toCssPx}
        triggerClassName={boxClass(size)} trigger={<ChoiceGlyph choice={value ? { type: 'icon', value } : undefined} size={size} />}>
        {close => <IconPicker autoFocus {...gridProps} value={value} onSelect={name => { onChange(name); close(); }} />}
    </PickerPopover>;
}

/** A button showing the emoji; opens the EmojiPicker in a popover and closes after a pick. */
export function EmojiPickerButton({ value, onChange, size = 'lg', ...rest }: PopoverOptions & { value?: string; onChange: (emoji: string) => void }) {
    return <PickerPopover label="Choose an emoji" {...rest} triggerClassName={boxClass(size)}
        trigger={value ? <AnimatedEmoji emoji={value} size={SIZES[size].px} /> : <ChoiceGlyph size={size} />}>
        {close => <div className="min-h-0 flex-1 [&>div]:!h-full [&>div]:!w-full [&>div]:!rounded-none [&>div]:!border-0 [&>div]:!shadow-none [&>div]:!bg-transparent">
            <EmojiPicker noAnimation onSelect={emoji => { onChange(emoji); close(); }} />
        </div>}
    </PickerPopover>;
}

/** A button showing the current icon or emoji; opens the Icons | Emoji panel in a popover. */
export function IconEmojiPickerButton({ value, onChange, size = 'lg', ...rest }: PopoverOptions & GridOptions & { value?: IconEmojiChoice; onChange: (choice: IconEmojiChoice) => void }) {
    const { open, onOpenChange, anchor, toCssPx, ...pickerProps } = rest;
    return <PickerPopover label="Choose an icon or emoji" open={open} onOpenChange={onOpenChange} anchor={anchor} toCssPx={toCssPx}
        triggerClassName={boxClass(size)} trigger={<ChoiceGlyph choice={value} size={size} />}>
        {close => <IconEmojiPicker autoFocus {...pickerProps} value={value} onSelect={choice => { onChange(choice); close(); }} />}
    </PickerPopover>;
}

export type PickerButtonSize = keyof typeof SIZES;
