import { useState } from 'react';
import { Tabs } from '../navigation';
import { EmojiPicker } from '../emoji/EmojiPicker';
import { IconPicker, type SingleIconPickerProps } from './IconPicker';

export interface IconEmojiChoice {
    type: 'icon' | 'emoji';
    value: string;
}

export interface IconEmojiPickerProps extends Omit<SingleIconPickerProps, 'onSelect' | 'value' | 'multiple'> {
    value?: IconEmojiChoice;
    onSelect: (choice: IconEmojiChoice) => void;
}

/** One panel with Icons | Emoji tabs. Fills its parent (give it a height, for example inside PickerPopover). */
export function IconEmojiPicker({ value, onSelect, ...iconProps }: IconEmojiPickerProps) {
    const [tab, setTab] = useState<'icon' | 'emoji'>(value?.type ?? 'icon');
    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="shrink-0 border-b border-[var(--border-color)] p-sm">
                <Tabs variant="segment" size="sm" fullWidth aria-label="Icons or emoji" value={tab} onChange={setTab}
                    items={[{ id: 'icon', label: 'Icons' }, { id: 'emoji', label: 'Emoji' }]} />
            </div>
            {tab === 'icon'
                ? <IconPicker {...iconProps} value={value?.type === 'icon' ? value.value : undefined} onSelect={name => onSelect({ type: 'icon', value: name })} />
                : <div className="min-h-0 flex-1 [&>div]:!h-full [&>div]:!w-full [&>div]:!rounded-none [&>div]:!border-0 [&>div]:!shadow-none [&>div]:!bg-transparent">
                    <EmojiPicker noAnimation onSelect={emoji => onSelect({ type: 'emoji', value: emoji })} />
                </div>}
        </div>
    );
}
