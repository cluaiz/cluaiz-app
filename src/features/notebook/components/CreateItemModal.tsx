import React, { useState, useEffect, useRef } from 'react';
import * as NotebookIcons from '../icons';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { EmojiPickerButton } from '../../../../packages/sdk/src/ui/pickers/PickerButtons';
import { toCssPx } from '@cluaiz/ui/utils';
import {
    useNotebookStore,
    NotebookItemType,
    COVER_THEMES,
    CoverTheme
} from '../../../store/notebook/useNotebookStore';
const { Plus, Check, Image: ImageIcon, X, Upload } = NotebookIcons;

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

interface CreateItemModalProps {
    open: boolean;
    onClose: () => void;
    defaultItemType?: NotebookItemType;
    parentId?: string | null;
}

export const CreateItemModal: React.FC<CreateItemModalProps> = ({
    open,
    onClose,
    defaultItemType = 'book',
    parentId = null,
}) => {
    const { createItem, getItem } = useNotebookStore();
    const parentItem = getItem(parentId);

    const [name, setName] = useState('');
    const [selectedIcon, setSelectedIcon] = useState(defaultItemType === 'book' ? '📘' : '📑');
    const [selectedTheme, setSelectedTheme] = useState('aurora');
    const [coverImage, setCoverImage] = useState<string | null>(null);
    const [selectedTemplate, setSelectedTemplate] = useState('blank');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // On open: Reset name, picker, image, and pick a fresh random cover theme pattern
    useEffect(() => {
        if (open) {
            setName('');
            setSelectedIcon(defaultItemType === 'book' ? '📘' : '📑');
            setCoverImage(null);
            setSelectedTemplate('blank');

            // Default random pattern chosen from available cover themes
            const themeKeys = Object.keys(COVER_THEMES);
            if (themeKeys.length > 0) {
                const randomTheme = themeKeys[Math.floor(Math.random() * themeKeys.length)];
                setSelectedTheme(randomTheme);
            }
        }
    }, [open, defaultItemType]);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setCoverImage(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = () => {
        if (!name.trim()) return;

        createItem({
            title: name.trim(),
            itemType: defaultItemType,
            parentId,
            description: '',
            icon: selectedIcon,
            coverTheme: selectedTheme,
            coverImage: coverImage || undefined,
            template: selectedTemplate,
        });

        onClose();
    };

    return (
        <>
            <Dialog open={open} onClose={onClose} size="md" icon={<Plus />}
                title={defaultItemType === 'book'
                    ? parentItem ? `New Sub-Notebook inside "${parentItem.title}"` : 'New Notebook'
                    : parentItem ? `New Page inside "${parentItem.title}"` : 'New Page'}
                onSubmit={handleSubmit}
                actions={[
                    { label: 'Cancel', variant: 'ghost', onClick: onClose },
                    { label: `Create ${defaultItemType === 'book' ? 'Notebook' : 'Page'}`, type: 'submit', disabled: !name.trim() },
                ]}>
                    <div className="space-y-lg">
                        {/* Icon Picker & Name Row */}
                        <div>
                            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                                Icon & Name
                            </label>
                            <div className="flex items-center gap-md">
                                <EmojiPickerButton value={selectedIcon} onChange={setSelectedIcon} toCssPx={toCssPx} />

                                {/* Name Input */}
                                <div className="flex-1">
                                    <Input
                                        autoFocus
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder={defaultItemType === 'book' ? 'e.g. Distributed Compute Engine' : 'e.g. API Architecture Spec'}
                                        sizeVariant="lg"
                                        aria-label="Name"
                                        className="font-semibold"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Cover Custom Banner or Gradient Theme */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                                    Cover Banner
                                </label>
                                {coverImage && (
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setCoverImage(null)}
                                        className="text-2xs font-semibold text-[var(--status-error)] hover:brightness-125 flex items-center gap-xs cursor-pointer"
                                    >
                                        <X className="w-3 h-3" />
                                        <span>Remove Image</span>
                                    </Button>
                                )}
                            </div>

                            {/* Hidden file input */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleImageUpload}
                                className="hidden"
                            />

                            {/* If coverImage uploaded: Show Banner Preview */}
                            {coverImage ? (
                                <div className="relative h-20 w-full rounded-[var(--radius-lg)] overflow-hidden border border-[var(--border-color)] group mb-md shadow-[var(--shadow-sm)]">
                                    <img
                                        src={coverImage}
                                        alt="Cover preview"
                                        className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-sm">
                                        <Button variant="bare"
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="px-2.5 py-xs rounded-[var(--radius-md)] text-sm font-semibold bg-white text-neutral-900 hover:bg-neutral-100 cursor-pointer shadow-[var(--shadow-sm)]"
                                        >
                                            Change Image
                                        </Button>
                                        <Button variant="bare"
                                            type="button"
                                            onClick={() => setCoverImage(null)}
                                            className="px-2.5 py-xs rounded-[var(--radius-md)] text-sm font-semibold bg-[var(--status-error)] text-white hover:brightness-90 cursor-pointer shadow-[var(--shadow-sm)]"
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full h-11 mb-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--border-color)] hover:border-[var(--accent-color)]/60 bg-[var(--bg-primary)]/50 hover:bg-[var(--bg-tertiary)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center justify-center gap-sm cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                    <span>Upload Custom Banner Image</span>
                                </Button>
                            )}

                            {/* Gradient Theme Selector Pills */}
                            <div className="flex items-center justify-between mb-1.5">
                                <span className="text-2xs text-[var(--text-muted)]">
                                    {coverImage ? 'Fallback theme if image fails to load:' : 'Or choose a gradient pattern:'}
                                </span>
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-sm">
                                {Object.values(COVER_THEMES).map((theme: CoverTheme) => (
                                    <Button variant="bare"
                                        key={theme.id}
                                        type="button"
                                        onClick={() => setSelectedTheme(theme.id)}
                                        style={theme.coverStyle}
                                        className={cn(
                                            'h-10 rounded-[var(--radius-md)] border relative transition-all flex flex-col items-center justify-center cursor-pointer',
                                            selectedTheme === theme.id
                                                ? 'border-white/90 ring-2 ring-[var(--accent-color)] scale-105 shadow-[var(--shadow-md)]'
                                                : 'border-[var(--border-color)] opacity-70 hover:opacity-100'
                                        )}
                                    >
                                        <span className="text-2xs font-bold text-white/90 drop-shadow-sm">
                                            {theme.name}
                                        </span>
                                        {selectedTheme === theme.id && (
                                            <Check className="w-3 h-3 text-white absolute top-1 right-1 drop-shadow" />
                                        )}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Starter Template Selection (Only if Page) */}
                        {defaultItemType === 'page' && (
                            <div>
                                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1.5">
                                    Starter Template
                                </label>
                                <div className="grid grid-cols-3 gap-sm">
                                    {[
                                        { id: 'blank', label: 'Blank Page' },
                                        { id: 'technical-spec', label: 'Technical Spec' },
                                        { id: 'research-notes', label: 'Research Notes' },
                                    ].map((tmpl) => (
                                        <Button variant="bare"
                                            key={tmpl.id}
                                            type="button"
                                            onClick={() => setSelectedTemplate(tmpl.id)}
                                            className={cn(
                                                'py-1.5 px-sm rounded-[var(--radius-md)] text-xs font-medium border text-center transition-all cursor-pointer',
                                                selectedTemplate === tmpl.id
                                                    ? 'bg-[var(--accent-color)]/10 border-[var(--accent-color)] text-[var(--accent-color)] font-semibold'
                                                    : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                            )}
                                        >
                                            {tmpl.label}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        )}

                    </div>
            </Dialog>

        </>
    );
};
