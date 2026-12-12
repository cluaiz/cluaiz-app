import { useState } from 'react';
import { Button } from '../../../sdk/src/ui/button/Button';
import { EmojiPickerButton, IconEmojiPickerButton, IconPickerButton } from '../../../sdk/src/ui/pickers/PickerButtons';
import { IconPicker, type IconCategory } from '../../../sdk/src/ui/pickers/IconPicker';
import { IconEmojiPicker, type IconEmojiChoice } from '../../../sdk/src/ui/pickers/IconEmojiPicker';
import { EmojiPicker } from '../../../sdk/src/ui/pickers/EmojiPicker';
import { MultiIconPicker } from '../../../sdk/src/ui/pickers/MultiIconPicker';
import type { ControlField, ControlValues } from '../types';

/** Example groups for the categories control (names from the icon set). */
export const DEMO_CATEGORIES: IconCategory[] = [
    { id: 'files', label: 'Files', icons: ['Folder', 'FolderCode', 'FileText', 'BookOpen', 'Archive'] },
    { id: 'code', label: 'Code', icons: ['Code', 'Terminal', 'GitBranch', 'Cpu', 'Database', 'Server'] },
];
export const CATEGORIES_CODE = `const categories = [
    { id: 'files', label: 'Files', icons: ['Folder', 'FolderCode', 'FileText', 'BookOpen', 'Archive'] },
    { id: 'code', label: 'Code', icons: ['Code', 'Terminal', 'GitBranch', 'Cpu', 'Database', 'Server'] },
];\n`;

export const pickerFields = (withMultiple: boolean): ControlField[] => [
    ...(withMultiple ? [{ name: 'multiple', kind: 'boolean', default: false } as ControlField] : []),
    { name: 'presentation', kind: 'select', options: ['popover', 'inline', 'modal'], default: 'popover' },
    { name: 'categories', kind: 'boolean', default: true },
];

const panel = 'ui-dropdown flex h-[25rem] w-80 flex-col overflow-hidden';

export function IconPickerDemo({ values }: { values: ControlValues }) {
    const [icon, setIcon] = useState('Rocket');
    const [many, setMany] = useState<string[]>(['Folder', 'Code']);
    const [open, setOpen] = useState(false);
    const categories = values.categories ? DEMO_CATEGORIES : undefined;
    if (values.multiple || values.presentation === 'modal') {
        const modal = values.presentation === 'modal';
        return <div className="flex flex-col items-center gap-3">
            {modal && <Button onClick={() => setOpen(true)}>Choose icons ({many.length})</Button>}
            <MultiIconPicker value={many} onChange={setMany} categories={categories} presentation={modal ? 'modal' : 'popover'}
                open={modal ? open : undefined} onOpenChange={modal ? setOpen : undefined} />
            <span className="text-xs text-[var(--text-secondary)]">{many.join(', ') || 'None'}</span>
        </div>;
    }
    if (values.presentation === 'inline') return <div className={panel}><IconPicker value={icon} onSelect={setIcon} categories={categories} /></div>;
    return <IconPickerButton value={icon} onChange={setIcon} categories={categories} />;
}

export function EmojiPickerDemo({ values }: { values: ControlValues }) {
    const [emoji, setEmoji] = useState('🚀');
    if (values.presentation === 'inline') return <EmojiPicker noAnimation onSelect={setEmoji} />;
    return <div className="flex items-center gap-3"><EmojiPickerButton value={emoji} onChange={setEmoji} /><span className="text-xs text-[var(--text-secondary)]">{emoji}</span></div>;
}

export function IconEmojiDemo({ values }: { values: ControlValues }) {
    const [choice, setChoice] = useState<IconEmojiChoice>({ type: 'icon', value: 'Folder' });
    const categories = values.categories ? DEMO_CATEGORIES : undefined;
    const result = <span className="font-mono text-xs text-[var(--text-secondary)]">{JSON.stringify(choice)}</span>;
    if (values.presentation === 'inline') return <div className="flex flex-col items-center gap-3"><div className={panel}><IconEmojiPicker value={choice} onSelect={setChoice} categories={categories} /></div>{result}</div>;
    return <div className="flex items-center gap-3"><IconEmojiPickerButton value={choice} onChange={setChoice} categories={categories} />{result}</div>;
}
