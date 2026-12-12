import { useState } from 'react';
import { EmojiPicker } from './EmojiPicker';
import { IconPicker, type IconPickerProps } from './IconPicker';

export interface IconEmojiChoice {
    type: 'icon' | 'emoji';
    value: string;
}

export interface IconEmojiPickerProps extends Omit<IconPickerProps, 'onSelect' | 'value'> {
    value?: IconEmojiChoice;
    onSelect: (choice: IconEmojiChoice) => void;
}

/** One panel with Icons | Emoji tabs. Fills its parent (give it a height, for example inside PickerPopover). */
export function IconEmojiPicker({ value, onSelect, ...iconProps }: IconEmojiPickerProps) {
    const [tab, setTab] = useState<'icon' | 'emoji'>(value?.type ?? 'icon');
    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex shrink-0 gap-1 border-b border-[var(--border-color)]/30 p-2">
                {(['icon', 'emoji'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setTab(t)}
                        className={`flex-1 cursor-pointer rounded-[var(--radius-md)] py-1.5 text-xs font-bold transition-colors ${tab === t ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                        {t === 'icon' ? 'Icons' : 'Emoji'}
                    </button>
                ))}
            </div>
            {tab === 'icon'
                ? <IconPicker {...iconProps} value={value?.type === 'icon' ? value.value : undefined} onSelect={name => onSelect({ type: 'icon', value: name })} />
                : <div className="min-h-0 flex-1 [&>div]:!h-full [&>div]:!w-full [&>div]:!rounded-[var(--radius-none)] [&>div]:!border-0 [&>div]:!shadow-none">
                    <EmojiPicker noAnimation onSelect={emoji => onSelect({ type: 'emoji', value: emoji })} />
                </div>}
        </div>
    );
}
