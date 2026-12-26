import { useState, type CSSProperties } from 'react';
import { motion } from 'framer-motion';
import { Dialog } from './Dialog';
import { Button, IconButton } from '../button';
import { Input } from '../input';
import { Check, Plus, Tag as TagIcon, X } from '../icon';
import { ColorField, normaliseHex } from '../picker/ColorPicker';
import { parseRibbonTag, resolveRibbonColor, ribbonColorOf, TAG_COLORS } from '../display/ChatRibbon';

export interface LabelModalProps {
    isOpen: boolean;
    onClose: () => void;
    onApply: (tagName: string, color: string) => void;
    onCreate: (tagName: string, color: string) => void;
    onDelete?: (tag: string) => void;
    existingTags?: string[];
    activeTags?: string[];
    /** The dialog changes this label instead: it opens with its name and colour and has no list. Give it as `key` too. */
    editing?: string | null;
    /** The colour is empty when the label had none and nobody chose one */
    onEdit?: (tagName: string, color: string) => void;
}

const MAX_LABELS = 30;

/** Label colours offered, in this order; the colour values are ChatRibbon's TAG_COLORS */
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

const PRESET_SWATCHES = COLORS.map(color => color.bg);

function cn(...classes: (string | boolean | undefined | null)[]) {
    return classes.filter(Boolean).join(' ');
}

/**
 * The labels of the chat list: search, apply, delete and create coloured labels (up to 30). Pure: the tags
 * come in as `name:colour` strings and every change goes out through onApply, onCreate and onDelete.
 */
export function LabelModal({
    isOpen,
    onClose,
    onApply,
    onCreate,
    onDelete,
    existingTags = [],
    activeTags = [],
    editing = null,
    onEdit
}: LabelModalProps) {
    const edited = editing === null ? null : parseRibbonTag(editing);
    const [view, setView] = useState<'LIST' | 'ADD'>(edited ? 'ADD' : 'LIST');
    const [tagName, setTagName] = useState(edited?.name ?? '');
    const [selectedColorKey, setSelectedColorKey] = useState<string>(!edited ? COLORS[2].name /* Success */ : editing!.includes(':') ? edited.colorKey : '');
    const [searchTerm, setSearchTerm] = useState('');
    const [poolLimitNotice, setPoolLimitNotice] = useState(false);

    // Deduplicate tags by name
    const uniqueTags = existingTags.reduce((acc: string[], tag) => {
        const { name } = parseRibbonTag(tag);
        const exists = acc.some(t => parseRibbonTag(t).name.toLowerCase() === name.toLowerCase());
        if (!exists) acc.push(tag);
        return acc;
    }, []);

    const isPoolFull = uniqueTags.length >= MAX_LABELS;
    const filteredTags = uniqueTags.filter(tag =>
        parseRibbonTag(tag).name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const selectedPreset = COLORS.find(c => c.name === selectedColorKey);
    const resolvedSelected = resolveRibbonColor(selectedColorKey);
    // A label without a colour looks as it does in the list until somebody chooses one
    const previewColor = selectedColorKey ? resolvedSelected : ribbonColorOf('label');
    const isCustomColor = !selectedPreset && Boolean(normaliseHex(selectedColorKey));

    const handleSave = () => {
        if (!tagName.trim()) return;
        if (edited) {
            onEdit?.(tagName.trim(), selectedColorKey.toLowerCase());
            return;
        }
        if (isPoolFull) {
            setPoolLimitNotice(true);
            return;
        }
        onCreate(tagName.trim(), selectedColorKey.toLowerCase());
        setPoolLimitNotice(false);
        setTagName('');
        setView('LIST');
    };

    const handleApplyExisting = (tag: string) => {
        const { name, colorKey } = parseRibbonTag(tag);
        onApply(name, colorKey);
    };

    const ring = '0 0 0 2px var(--bg-secondary), 0 0 0 3.5px var(--text-primary)';

    return (
        <Dialog open={isOpen} onClose={onClose} size="sm"
            icon={<TagIcon />}
            title={view === 'LIST' ? 'Labels' : edited ? 'Edit label' : 'New label'}
            description={view === 'LIST' ? `Choose or search labels · ${uniqueTags.length} of ${MAX_LABELS}` : 'A coloured label for chats'}
            onSubmit={view === 'ADD' ? handleSave : undefined}
            actions={view === 'ADD' ? [
                { label: !edited && uniqueTags.length > 0 ? 'Back' : 'Cancel', variant: 'secondary', onClick: () => !edited && uniqueTags.length > 0 ? setView('LIST') : onClose() },
                { label: edited ? 'Save' : 'Create', type: 'submit', disabled: !tagName.trim() },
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
                            const { name } = parseRibbonTag(tag), color = ribbonColorOf(tag);

                            const isActive = activeTags.some(t => parseRibbonTag(t).name.toLowerCase() === name.toLowerCase());

                            return (
                                <motion.div
                                    key={tag}
                                    initial={{ opacity: 0, x: -4 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.015 }}
                                    className={cn(
                                        "group relative flex items-center w-full rounded-[var(--radius-md)] px-md py-sm transition-colors overflow-hidden cursor-pointer border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-color)]",
                                        isActive
                                            ? "bg-[var(--bg-tertiary)] border-[var(--accent-color)]"
                                            : "bg-[var(--bg-primary)] hover:bg-[var(--bg-tertiary)] border-[var(--border-subtle)] hover:border-[var(--border-color)]"
                                    )}
                                    role="button"
                                    tabIndex={0}
                                    aria-pressed={isActive}
                                    onClick={() => handleApplyExisting(tag)}
                                    onKeyDown={event => { if (event.target === event.currentTarget && !event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); handleApplyExisting(tag); } }}
                                >
                                    <span className="w-1.5 h-5 shrink-0 rounded-[var(--radius-full)] mr-md" style={{ background: color.bg, boxShadow: 'inset 0 0 0 1px var(--border-color)' }} />

                                    <div className="text-left flex-1 min-w-0">
                                        <div className="text-sm font-medium text-[var(--text-primary)] truncate">{name}</div>
                                    </div>

                                    <div className="flex items-center gap-xs">
                                        {isActive && (
                                            <Check size={14} className="text-[var(--text-primary)]" aria-hidden="true" />
                                        )}

                                        {onDelete && (
                                            <IconButton
                                                size="xs"
                                                iconSize={12}
                                                aria-label={`Delete ${name}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDelete(tag);
                                                    setPoolLimitNotice(false);
                                                }}
                                                className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 hover:text-[var(--status-error)]"
                                                title="Delete this label"
                                            >
                                                <X />
                                            </IconButton>
                                        )}
                                    </div>
                                </motion.div>
                            );
                        }) : (
                            <div className="py-2xl text-center space-y-sm">
                                <div className="text-[var(--text-muted)] font-medium text-sm">
                                    {searchTerm ? "No label with this name" : "No labels yet"}
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => { setTagName(searchTerm); setView('ADD'); }}
                                    className="text-[var(--accent-color)]"
                                >
                                    {searchTerm ? `Create "${searchTerm}"?` : "Create your first label"}
                                </Button>
                            </div>
                        )}
                    </div>

                    {poolLimitNotice && (
                        <p className="text-xs text-[var(--status-warning)] text-center">
                            There is room for {MAX_LABELS} labels. Delete one before you add another.
                        </p>
                    )}

                    {/* Create New Trigger */}
                    <Button
                        type="button"
                        variant="secondary"
                        size="default"
                        className="w-full gap-sm"
                        disabled={isPoolFull}
                        onClick={() => {
                            if (isPoolFull) {
                                setPoolLimitNotice(true);
                                return;
                            }
                            setPoolLimitNotice(false);
                            setView('ADD');
                        }}
                    >
                        {isPoolFull ? <X size={14} /> : <Plus size={14} />}
                        <span>{isPoolFull ? `All ${MAX_LABELS} labels are used` : "New label"}</span>
                    </Button>
                </div>
            ) : (
                <div className="space-y-lg">
                    <div className="space-y-1.5">
                        <label htmlFor="label-name" className="text-xs font-semibold text-[var(--text-secondary)]">Name</label>
                        <Input
                            id="label-name"
                            autoFocus
                            type="text"
                            value={tagName}
                            onChange={(e) => setTagName(e.target.value)}
                            placeholder="Up to 20 characters"
                            maxLength={20}
                        />
                    </div>

                    {/* Colour presets + SDK ColorField rainbow wheel (matches ThemePreviewCard) */}
                    <div className="space-y-sm">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Colour</span>
                        <div className="flex items-center justify-between gap-xs" role="radiogroup" aria-label="Label colour">
                            {COLORS.map((color) => {
                                const isSelected = selectedColorKey === color.name;
                                return (
                                    <button
                                        type="button"
                                        key={color.name}
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => setSelectedColorKey(color.name)}
                                        title={color.label}
                                        className="w-6 h-6 shrink-0 rounded-[var(--radius-full)] flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                                        style={{
                                            background: color.bg,
                                            boxShadow: isSelected ? ring : 'inset 0 0 0 1px var(--border-color)',
                                        }}
                                    >
                                        {isSelected && <Check size={12} strokeWidth={3} style={{ color: color.text }} />}
                                    </button>
                                );
                            })}
                            <span aria-hidden="true" className="w-px h-5 shrink-0 bg-[var(--border-color)]" />
                            <ColorField
                                value={resolvedSelected.bg}
                                onChange={(hex) => setSelectedColorKey(hex)}
                                swatches={PRESET_SWATCHES}
                                aria-label="Any label colour"
                                trigger={
                                    <button
                                        type="button"
                                        title="Any colour"
                                        data-custom={isCustomColor || undefined}
                                        className="ui-cp-wheel w-6 h-6 shrink-0 rounded-[var(--radius-full)] flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-color)]"
                                        style={{ ['--ui-cp-colour' as string]: resolvedSelected.bg, boxShadow: isCustomColor ? ring : undefined } as CSSProperties}
                                    >
                                        {isCustomColor && <Check size={12} strokeWidth={3} style={{ color: resolvedSelected.text }} />}
                                    </button>
                                }
                            />
                        </div>
                    </div>

                    {/* Live preview of the label as it will look on a chat */}
                    <div className="flex items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-md py-sm">
                        <span className="text-xs text-[var(--text-muted)]">Preview</span>
                        <span
                            className="ml-auto max-w-[180px] truncate rounded-[var(--radius-sm)] px-sm py-0.5 text-xs font-semibold"
                            style={{ background: previewColor.bg, color: previewColor.text }}
                        >
                            {tagName.trim() || selectedPreset?.label || resolvedSelected.bg.toUpperCase()}
                        </span>
                    </div>
                </div>
            )}
        </Dialog>
    );
}
