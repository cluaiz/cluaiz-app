import { useState } from 'react';
import { motion } from 'framer-motion';
import { Dialog } from './Dialog';
import { Input } from '../input';
import { Check, Plus, Tag as TagIcon, X } from '../icon';
import { TAG_COLORS } from '../display/ChatRibbon';

export interface LabelModalProps {
    isOpen: boolean;
    onClose: () => void;
    onApply: (tagName: string, color: string) => void;
    onCreate: (tagName: string, color: string) => void;
    onDelete?: (tag: string) => void;
    existingTags?: string[];
    activeTags?: string[];
}

/** Ribbon colours offered, in this order; the colour values are ChatRibbon's TAG_COLORS */
const COLORS = [
    { name: 'urgent', label: 'Urgent' },
    { name: 'warning', label: 'Warning' },
    { name: 'success', label: 'Success' },
    { name: 'info', label: 'Info' },
    { name: 'priority', label: 'Priority' },
    { name: 'pending', label: 'Pending' },
    { name: 'hot', label: 'Hot' },
    { name: 'lead', label: 'Lead' },
].map(color => ({ ...color, ...TAG_COLORS[color.name] }));

function cn(...classes: (string | boolean | undefined | null)[]) {
    return classes.filter(Boolean).join(' ');
}

/**
 * The ribbon pool of the chat list: search, apply, delete and create coloured ribbons (up to 30). Pure: the tags
 * come in as `name:colour` strings and every change goes out through onApply, onCreate and onDelete.
 */
export function LabelModal({
    isOpen,
    onClose,
    onApply,
    onCreate,
    onDelete,
    existingTags = [],
    activeTags = []
}: LabelModalProps) {
    const [view, setView] = useState<'LIST' | 'ADD'>('LIST');
    const [tagName, setTagName] = useState('');
    const [selectedColor, setSelectedColor] = useState(COLORS[2]); // Default Success
    const [searchTerm, setSearchTerm] = useState('');

    // Deduplicate tags by name
    const uniqueTags = existingTags.reduce((acc: string[], tag) => {
        const [name] = tag.includes(':') ? tag.split(':') : [tag, 'success'];
        const exists = acc.some(t => t.split(':')[0].toLowerCase() === name.toLowerCase());
        if (!exists) acc.push(tag);
        return acc;
    }, []);

    const filteredTags = uniqueTags.filter(tag =>
        tag.split(':')[0].toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleSave = () => {
        if (!tagName.trim()) return;

        if (uniqueTags.length >= 30) {
            alert("Maximum 30 ribbons allowed in the pool.");
            return;
        }

        onCreate(tagName.trim(), selectedColor.name.toLowerCase());
        setTagName('');
        setView('LIST');
    };

    const handleApplyExisting = (tag: string) => {
        const [name, color] = tag.includes(':') ? tag.split(':') : [tag, 'success'];
        onApply(name, color);
    };

    return (
        <Dialog open={isOpen} onClose={onClose} size="sm"
            icon={view === 'ADD' ? <TagIcon /> : <span className="text-sm font-bold">{uniqueTags.length}</span>}
            title={view === 'LIST' ? 'Ribbon pool' : 'Create ribbon'}
            description={view === 'LIST' ? 'Select or search ribbons' : 'A coloured label for chats'}
            onSubmit={view === 'ADD' ? handleSave : undefined}
            actions={view === 'ADD' ? [
                { label: uniqueTags.length > 0 ? 'Back' : 'Cancel', variant: 'secondary', onClick: () => uniqueTags.length > 0 ? setView('LIST') : onClose() },
                { label: 'Create', type: 'submit', disabled: !tagName.trim() },
            ] : undefined}>
            {view === 'LIST' ? (
                <div className="space-y-md">
                    {/* Search Pool */}
                    <Input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Find labels..."
                        aria-label="Find labels"
                    />

                    {/* Scrollable Label Pool */}
                    <div className="h-[220px] overflow-y-auto pr-xs space-y-1.5 custom-scrollbar">
                        {filteredTags.length > 0 ? filteredTags.map((tag, idx) => {
                            const [name, colorName] = tag.includes(':') ? tag.split(':') : [tag, 'success'];
                            const color = COLORS.find(c => c.name.toLowerCase() === colorName.toLowerCase()) || COLORS[2];

                            const isActive = activeTags.some(t => {
                                const tName = t.includes(':') ? t.split(':')[0].toLowerCase() : t.toLowerCase();
                                return tName === name.toLowerCase();
                            });

                            return (
                                <motion.div
                                    key={tag}
                                    initial={{ opacity: 0, x: -4 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.015 }}
                                    className={cn(
                                        "group relative flex items-center w-full rounded-[var(--radius-md)] p-2.5 transition-all overflow-hidden cursor-pointer border",
                                        isActive 
                                            ? "bg-[var(--bg-tertiary)] border-[var(--accent-color)] shadow-[var(--shadow-sm)]"
                                            : "bg-[var(--bg-tertiary)]/50 hover:bg-[var(--bg-tertiary)] border-[var(--border-color)]"
                                    )}
                                    onClick={() => handleApplyExisting(tag)}
                                >
                                    {/* Mini Ribbon Indicator */}
                                    <div className="w-1.5 h-6 rounded-full mr-md" style={{ background: color.bg }} />

                                    <div className="text-left flex-1 min-w-0">
                                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">{name}</div>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {/* Checkmark - Only show if this tag is active */}
                                        {isActive && (
                                            <Check size={14} style={{ color: color.bg }} />
                                        )}

                                        {/* Delete Button - Show on hover */}
                                        {onDelete && (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDelete(tag);
                                                }}
                                                className="opacity-0 group-hover:opacity-100 transition-opacity p-xs text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[var(--status-error)]/10 rounded-[var(--radius-md)] cursor-pointer"
                                                title="Delete from pool"
                                            >
                                                <X size={12} />
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            );
                        }) : (
                            <div className="py-2xl text-center space-y-sm">
                                <div className="text-[var(--text-muted)] font-medium text-sm">
                                    {searchTerm ? "No matching ribbons" : "No custom ribbons yet"}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setTagName(searchTerm); setView('ADD'); }}
                                    className="text-[var(--accent-color)] font-semibold text-sm hover:underline cursor-pointer"
                                >
                                    {searchTerm ? `Create "${searchTerm}"?` : "Create your first label"}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Create New Trigger */}
                    <button
                        type="button"
                        onClick={() => {
                            if (uniqueTags.length >= 30) {
                                alert("Ribbon pool is full (Max 30). Delete some to add new ones.");
                                return;
                            }
                            setView('ADD');
                        }}
                        className={cn(
                            "w-full py-2.5 rounded-[var(--radius-md)] border border-[var(--border-color)] font-semibold text-sm transition-all flex items-center justify-center gap-sm group mt-sm cursor-pointer",
                            uniqueTags.length >= 30 
                                ? "bg-[var(--bg-tertiary)]/30 text-[var(--text-muted)] cursor-not-allowed opacity-50" 
                                : "bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                        )}
                    >
                        <div className="w-5 h-5 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                            {uniqueTags.length >= 30 ? <X size={12} /> : <Plus size={12} strokeWidth={2.5} />}
                        </div>
                        <span>{uniqueTags.length >= 30 ? "Pool Full (30/30)" : "Add New Ribbon"}</span>
                    </button>
                </div>
            ) : (
                <div className="space-y-lg">
                    <div className="space-y-1.5">
                        <label htmlFor="ribbon-name" className="text-xs font-semibold text-[var(--text-secondary)]">Name</label>
                        <Input
                            id="ribbon-name"
                            autoFocus
                            type="text"
                            value={tagName}
                            onChange={(e) => setTagName(e.target.value)}
                            placeholder="Up to 20 characters"
                            maxLength={20}
                        />
                    </div>

                    {/* Colour dots, the way theme cards show accents; the chosen one has a ring and a check */}
                    <div className="space-y-sm">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Colour</span>
                        <div className="flex items-center justify-between" role="radiogroup" aria-label="Ribbon colour">
                            {COLORS.map((color) => {
                                const isSelected = selectedColor.name === color.name;
                                return (
                                    <button
                                        type="button"
                                        key={color.name}
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => setSelectedColor(color)}
                                        title={color.label}
                                        className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
                                        style={{
                                            background: color.bg,
                                            boxShadow: isSelected ? '0 0 0 2px var(--bg-secondary), 0 0 0 3.5px var(--text-primary)' : undefined,
                                        }}
                                    >
                                        {isSelected && <Check size={13} strokeWidth={3} style={{ color: color.text }} />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Live preview of the ribbon as it will look on a chat */}
                    <div className="flex items-center gap-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-sm">
                        <span className="text-xs text-[var(--text-muted)]">Preview</span>
                        <span
                            className="ml-auto max-w-[180px] truncate rounded-[var(--radius-md)] px-sm py-0.5 text-xs font-bold uppercase tracking-wide"
                            style={{ background: selectedColor.bg, color: selectedColor.text }}
                        >
                            {tagName.trim() || selectedColor.label}
                        </span>
                    </div>
                </div>
            )}
        </Dialog>
    );
}
