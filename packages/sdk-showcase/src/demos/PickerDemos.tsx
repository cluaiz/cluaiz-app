import { useState } from 'react';
import { EmojiPickerButton, IconEmojiPickerButton, IconPickerButton } from '@cluaiz/ui/picker';
import { IconPicker, type IconCategory } from '@cluaiz/ui/picker';
import { IconEmojiPicker, type IconEmojiChoice } from '@cluaiz/ui/picker';
import { EmojiPicker } from '@cluaiz/ui/emoji';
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
    { name: 'presentation', kind: 'select', options: ['popover', 'inline'], default: 'popover' },
    { name: 'categories', kind: 'boolean', default: true },
];

const panel = 'ui-dropdown flex h-[25rem] w-80 flex-col overflow-hidden';

export function IconPickerDemo({ values }: { values: ControlValues }) {
    const [icon, setIcon] = useState('Rocket');
    const [many, setMany] = useState<string[]>(['Folder', 'Code']);
    const categories = values.categories ? DEMO_CATEGORIES : undefined;
    if (values.multiple) {
        const picked = <span className="text-sm text-[var(--text-secondary)]">{many.join(', ') || 'None'}</span>;
        if (values.presentation === 'inline') return <div className="flex flex-col items-center gap-md"><div className={panel}><IconPicker multiple value={many} onChange={setMany} categories={categories} /></div>{picked}</div>;
        return <div className="flex flex-col items-center gap-md"><IconPickerButton multiple value={many} onChange={setMany} categories={categories} />{picked}</div>;
    }
    if (values.presentation === 'inline') return <div className={panel}><IconPicker value={icon} onSelect={setIcon} categories={categories} /></div>;
    return <IconPickerButton value={icon} onChange={setIcon} categories={categories} />;
}

export function EmojiPickerDemo({ values }: { values: ControlValues }) {
    const [emoji, setEmoji] = useState('🚀');
    if (values.presentation === 'inline') return <EmojiPicker noAnimation onSelect={setEmoji} />;
    return <div className="flex items-center gap-md"><EmojiPickerButton value={emoji} onChange={setEmoji} /><span className="text-sm text-[var(--text-secondary)]">{emoji}</span></div>;
}

export function IconEmojiDemo({ values }: { values: ControlValues }) {
    const [choice, setChoice] = useState<IconEmojiChoice>({ type: 'icon', value: 'Folder' });
    const categories = values.categories ? DEMO_CATEGORIES : undefined;
    const result = <span className="font-mono text-sm text-[var(--text-secondary)]">{JSON.stringify(choice)}</span>;
    if (values.presentation === 'inline') return <div className="flex flex-col items-center gap-md"><div className={panel}><IconEmojiPicker value={choice} onSelect={setChoice} categories={categories} /></div>{result}</div>;
    return <div className="flex items-center gap-md"><IconEmojiPickerButton value={choice} onChange={setChoice} categories={categories} />{result}</div>;
}
