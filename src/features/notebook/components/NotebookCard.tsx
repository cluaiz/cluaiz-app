import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toCssPx } from '@cluaiz/ui/utils';
import { Lucide } from '../../../../packages/sdk/src/icons';
import * as NotebookIcons from '../icons';
import {
    Notebook,
    COVER_THEMES,
    NotebookItemType,
    useNotebookStore
} from '../../../store/notebook/useNotebookStore';
import { ActionDropdown, ActionDropdownItem } from '@cluaiz/ui/select';
import { ConfirmationModal } from '@cluaiz/ui/overlay';
import { ProjectIconPicker } from '../../projects/ProjectIcons';
import { WorkspacePicker } from './WorkspaceParts';
import { NotebookIcon, fromPickerValue, toPickerValue } from './NotebookIcon';
import { Button } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { PAGE_DESCRIPTION_LIMIT, PROJECT_DESCRIPTION_LIMIT } from '../description';
const { Star, BookOpen, FileText, MoreVertical, Trash2, Copy, Edit3, Calendar, ArrowUpRight, Upload, Palette, X, Check } = NotebookIcons;

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

function formatDate(timestamp: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

import { updateWorkProject, removeWorkProject } from '../../../store/notebook/workProjects';
import { openProjectIde } from '../openProjectIde';
import type { ProjectMode } from '../projectModes';
import { toast } from '@cluaiz/ui/feedback';
import { errorText } from '../disk/diskApi';

interface NotebookCardProps {
    item?: Notebook;
    onOpen?: (item: Notebook) => void;
    onOpenChats?: (item: Notebook) => void;
    initialEditing?: boolean;
    defaultItemType?: NotebookItemType;
    parentId?: string | null;
    onSaveNew?: (data: {
        title: string;
        description: string;
        icon: string;
        coverTheme: string;
        coverImage?: string;
        itemType: NotebookItemType;
        workspaceId?: string;
        modes?: ProjectMode[];
    }) => Promise<void>;
    /** The workspace a new project starts in (the open tab) */
    defaultWorkspaceId?: string;
    defaultMode?: ProjectMode;
    onCancelNew?: () => void;
}

export const NotebookCard: React.FC<NotebookCardProps> = ({
    item,
    onOpen,
    onOpenChats,
    initialEditing = false,
    defaultItemType = 'book',
    parentId = null,
    onSaveNew,
    onCancelNew,
    defaultWorkspaceId,
    defaultMode,
}) => {
    const isNew = !item;
    const { createItem } = useNotebookStore();

    const [saving, setSaving] = useState(false);
    const savePending = useRef(false);
    const [isEditing, setIsEditing] = useState(initialEditing || isNew);
    const [editDescriptionFirst, setEditDescriptionFirst] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    /** Where a right-click opened the menu; null when the "⋯" button opened it */
    const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
    const pointRef = useRef<HTMLSpanElement>(null);
    const [editWorkspace, setEditWorkspace] = useState<string | undefined>(item ? item.workspaceId : defaultWorkspaceId);
    const [editModes, setEditModes] = useState<ProjectMode[]>(item?.modes ?? (defaultMode ? [defaultMode] : []));
    const [pickerAnchor, setPickerAnchor] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

    // Pick a default theme on initial mount
    const availableThemes = Object.keys(COVER_THEMES);
    const initialThemeKey = item?.coverTheme || availableThemes[Math.floor(Math.random() * availableThemes.length)] || 'aurora';

    // Editable draft states
    const [editTitle, setEditTitle] = useState(item?.title || '');
    const [editDescription, setEditDescription] = useState(item?.description || '');
    const [editIcon, setEditIcon] = useState(item?.icon || (defaultItemType === 'book' ? '📘' : '📑'));
    const [editThemeKey, setEditThemeKey] = useState(initialThemeKey);
    const [editCoverImage, setEditCoverImage] = useState<string | null>(item?.coverImage || null);
    const [editItemType, setEditItemType] = useState<NotebookItemType>(item?.itemType || defaultItemType);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const menuTriggerRef = useRef<HTMLButtonElement>(null);
    const iconTriggerRef = useRef<HTMLButtonElement>(null);

    const currentTheme = COVER_THEMES[isEditing ? editThemeKey : (item?.coverTheme || 'aurora')] || COVER_THEMES.aurora;
    const isBook = (isEditing ? editItemType : item?.itemType) === 'book';
    const descriptionLimit = isBook ? PROJECT_DESCRIPTION_LIMIT : PAGE_DESCRIPTION_LIMIT;
    const invalidDescription = editDescription.length > descriptionLimit && editDescription !== item?.description;

    // Cycle through available cover themes
    const handleCycleTheme = () => {
        const currentIndex = availableThemes.indexOf(editThemeKey);
        const nextIndex = (currentIndex + 1) % availableThemes.length;
        setEditThemeKey(availableThemes[nextIndex]);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setEditCoverImage(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSave = async (e?: React.MouseEvent | React.FormEvent) => {
        if (e) e.stopPropagation();
        if (!editTitle.trim() || savePending.current) return;
        if (invalidDescription) return;

        savePending.current = true;
        setSaving(true);
        try {
            if (isNew) {
                if (onSaveNew) {
                    await onSaveNew({
                        title: editTitle.trim(),
                        description: editDescription.trim(),
                        icon: editIcon,
                        coverTheme: editThemeKey,
                        coverImage: editCoverImage || undefined,
                        itemType: editItemType,
                        workspaceId: editWorkspace,
                        ...(isBook && { modes: editModes }),
                    });
                }
            } else if (item) {
                await updateWorkProject(item.id, {
                    title: editTitle.trim(),
                    description: editDescription === item.description ? item.description : editDescription.trim(),
                    icon: editIcon,
                    coverTheme: editThemeKey,
                    coverImage: editCoverImage || undefined,
                    workspaceId: editWorkspace,
                    ...(isBook && { modes: editModes }),
                });
                setIsEditing(false);
            }
        } catch (error) { toast.error(errorText(error)); }
        finally { savePending.current = false; setSaving(false); }
    };

    const startEditing = (focusDescription = false) => {
        if (!item) return;
        setEditTitle(item.title);
        setEditDescription(item.description);
        setEditIcon(item.icon);
        setEditThemeKey(item.coverTheme);
        setEditCoverImage(item.coverImage || null);
        setEditWorkspace(item.workspaceId);
        setEditModes(item.modes ?? []);
        setEditDescriptionFirst(focusDescription);
        setIsEditing(true);
    };

    const handleCancel = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (isNew) onCancelNew?.();
        else setIsEditing(false);
    };

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsMenuOpen(false);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!item) return;
        try { await removeWorkProject(item.id); setIsDeleteModalOpen(false); }
        catch (error) { toast.error(errorText(error)); }
    };

    return (
        <div
            onClick={() => {
                if (!isEditing && item && onOpen) {
                    onOpen(item);
                }
            }}
            // Right-click opens the same menu as the "⋯" button
            onContextMenu={(e) => {
                if (isEditing || !item) return;
                e.preventDefault();
                setMenuAt({ x: e.clientX, y: e.clientY });
                setIsMenuOpen(true);
            }}
            className="group relative rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] transition-all duration-normal hover:-translate-y-1 hover:shadow-[var(--shadow-overlay)] hover:shadow-black/40 overflow-hidden flex flex-col active:scale-[0.99] cursor-pointer"
        >
            {/* Top Cover Banner */}
            <div
                style={!editCoverImage ? currentTheme.coverStyle : undefined}
                className="h-24 w-full relative p-md overflow-hidden flex items-start justify-end gap-1.5"
            >
                {/* No hard line under the cover: it fades into the card's theme background, like the project page */}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-10 bg-[linear-gradient(to_bottom,transparent_0%,color-mix(in_srgb,var(--bg-secondary)_12%,transparent)_30%,color-mix(in_srgb,var(--bg-secondary)_40%,transparent)_55%,color-mix(in_srgb,var(--bg-secondary)_75%,transparent)_80%,var(--bg-secondary)_100%)]" />
                {editCoverImage && (
                    <>
                        <img
                            src={editCoverImage}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-slow group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/30" />
                    </>
                )}

                {/* Edit Controls On Banner */}
                {isEditing ? (
                    <div className="relative z-sticky flex items-center gap-xs bg-[var(--bg-secondary)] rounded-lg p-xs border border-[var(--border-color)] shadow-[var(--shadow-lg)]">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                        />
                        <Button variant="bare"
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                fileInputRef.current?.click();
                            }}
                            className="px-sm py-xs rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors text-2xs font-semibold flex items-center gap-xs cursor-pointer"
                            title="Upload Banner Image"
                        >
                            <Upload className="w-3 h-3" />
                            <span>Banner</span>
                        </Button>

                        <Button variant="bare"
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleCycleTheme();
                            }}
                            className="px-sm py-xs rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors text-2xs font-semibold flex items-center gap-xs cursor-pointer"
                            title="Cycle Theme Pattern"
                        >
                            <Palette className="w-3 h-3" />
                            <span>Theme</span>
                        </Button>

                        {editCoverImage && (
                            <Button variant="bare"
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setEditCoverImage(null);
                                }}
                                className="p-xs rounded-lg text-[var(--status-error)] hover:text-white hover:bg-[var(--status-error)]/30 transition-colors cursor-pointer"
                                title="Remove Image"
                            >
                                <X className="w-3 h-3" />
                            </Button>
                        )}
                    </div>
                ) : (
                    /* Elevated Action Menu in View Mode */
                    <>
                    {/* A point at the cursor for a right-click menu, on <body> so the card's transform cannot move it */}
                    {menuAt && createPortal(<span ref={pointRef} aria-hidden style={{ position: 'fixed', left: toCssPx(menuAt.x), top: toCssPx(menuAt.y), width: 0, height: 0 }} />, document.body)}
                    {item?.favorite && <span title="Favorite" className="absolute top-3.5 left-3.5 z-sticky flex items-center justify-center drop-shadow">
                        {/* One filled star in the fixed rating-star gold, as a hex so no theme recolours it */}
                        <Lucide.Star className="h-4 w-4" color="#FFC107" fill="#FFC107" strokeWidth={1.5} />
                    </span>}
                    <div className="absolute top-2.5 right-2.5 z-sticky">
                        <Button variant="bare"
                            ref={menuTriggerRef}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setMenuAt(null);
                                setIsMenuOpen(!isMenuOpen);
                            }}
                            aria-label="Project menu" className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                        >
                            <MoreVertical className="w-3.5 h-3.5" />
                        </Button>

                        <ActionDropdown
                            isOpen={isMenuOpen}
                            onClose={() => setIsMenuOpen(false)}
                            triggerRef={menuAt ? pointRef : menuTriggerRef}
                            align={menuAt ? 'left' : 'right'}
                            floating={true}
                            className="w-56 p-1.5 [&_span]:whitespace-nowrap"
                        >
                            <ActionDropdownItem icon={<ArrowUpRight size={14} />}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMenuOpen(false);
                                    if (item && onOpen) onOpen(item);
                                }}
                            >
                                Open
                            </ActionDropdownItem>

                            {item?.path && (item.modes?.includes('code') ? (
                                <ActionDropdownItem icon={<NotebookIcons.Code size={14} />} onClick={() => {
                                    setIsMenuOpen(false);
                                    void openProjectIde(item.id, { reuseProjectChat: true }).catch((error) => toast.error(errorText(error)));
                                }}>Open with IDE</ActionDropdownItem>
                            ) : (
                                <ActionDropdownItem icon={<NotebookIcons.MessageSquare size={14} />}
                                    onClick={() => { setIsMenuOpen(false); onOpenChats?.(item); }}>Open chat</ActionDropdownItem>
                            ))}
                            <ActionDropdownItem icon={<Edit3 size={14} />}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMenuOpen(false);
                                    startEditing();
                                }}
                            >
                                Edit
                            </ActionDropdownItem>

                            <ActionDropdownItem icon={<Star size={14} />}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMenuOpen(false);
                                    if (item) void updateWorkProject(item.id, { favorite: !item.favorite }).catch((error) => toast.error(errorText(error)));
                                }}
                            >
                                {item?.favorite ? 'Remove from favorites' : 'Add to favorites'}
                            </ActionDropdownItem>


                            <div className="h-[1px] bg-[var(--border-color)] my-xs" />

                            <ActionDropdownItem danger icon={<Trash2 size={14} />} onClick={handleDelete}>
                                Remove from Work
                            </ActionDropdownItem>
                        </ActionDropdown>
                    </div>
                    </>
                )}
            </div>

            {/* Elevated Icon - Pure Big Emoji with Zero Background Box */}
            <div className="pl-lg pr-2.5 -mt-5 flex items-center justify-between relative z-sticky">
                {isEditing ? (
                    <Button variant="bare"
                        ref={iconTriggerRef}
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            setPickerAnchor({ x: rect.left, y: rect.bottom + 4 });
                            setShowEmojiPicker(!showEmojiPicker);
                        }}
                        className="text-4xl select-none hover:scale-110 transition-transform cursor-pointer leading-none p-0 bg-transparent border-none outline-none drop-shadow-md"
                        title="Choose an icon or emoji"
                    >
                        <NotebookIcon icon={editIcon} />
                    </Button>
                ) : (
                    <div className="text-4xl select-none group-hover:scale-110 transition-transform leading-none drop-shadow-md cursor-pointer">
                        <NotebookIcon icon={item?.icon || (isBook ? '📘' : '📑')} />
                    </div>
                )}

                <div className="flex items-center gap-1.5">
                    <WorkspacePicker value={isEditing ? editWorkspace : item?.workspaceId} onChange={setEditWorkspace} editing={isEditing}
                        modes={isBook ? (isEditing ? editModes : item?.modes) : undefined}
                        onModesChange={isBook ? setEditModes : undefined} disabled={saving}
                        fallback={isBook ? 'Project' : 'Page'} />
                </div>
            </div>

            {/* Card Body - In editing mode, zero input borders, exact same native typography */}
            <div className="p-lg flex-1 flex flex-col justify-between space-y-md">
                {isEditing ? (
                    <div>
                        <div className="mb-xs">
                            <Input variant="bare"
                                autoFocus={!editDescriptionFirst}
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSave(e);
                                    if (e.key === 'Escape') handleCancel(e as any);
                                }}
                                placeholder={isBook ? 'Project name...' : 'Page title...'}
                                className="w-full text-base font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] bg-transparent border-none outline-none p-0 focus:ring-0 truncate"
                            />
                        </div>
                        <div>
                            <TextArea variant="bare"
                                autoFocus={editDescriptionFirst}
                                value={editDescription}
                                onChange={(e) => setEditDescription(e.target.value)}
                                aria-label="Description"
                                maxLength={descriptionLimit}
                                rows={2}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') handleCancel(e as any);
                                }}
                                placeholder={isBook ? 'Add a description…' : 'Document notes and technical spec.'}
                                className="w-full text-sm text-[var(--text-muted)] placeholder:text-[var(--text-muted)]/60 bg-transparent border-none outline-none p-0 focus:ring-0 leading-relaxed"
                            />
                        </div>
                    </div>
                ) : (
                    <div>
                        <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate mb-xs">
                            {item?.title}
                        </h3>
                        {isBook && !item?.description.trim() ? (
                            <Button variant="bare" type="button" className="cursor-pointer rounded-sm text-left text-sm leading-relaxed text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-[var(--accent-color)]"
                                onClick={(event) => { event.stopPropagation(); startEditing(true); }}>
                                Add a description…
                            </Button>
                        ) : (
                            <p className="line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">
                                {item?.description || 'Document notes and technical spec.'}
                            </p>
                        )}
                    </div>
                )}

                {/* Footer Controls: In edit mode shows subtle inline save/cancel, in view mode shows stats */}
                {isEditing ? (
                    <div className="pt-sm border-t border-[var(--border-color)]/70 flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="text-2xs text-[var(--text-muted)]">Enter ↵ save</span>
                        <div className="flex items-center gap-1.5">
                            <Button variant="bare"
                                type="button"
                                onClick={handleCancel}
                                className="px-sm py-0.5 rounded-md text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                            >
                                Cancel
                            </Button>
                            <Button variant="bare"
                                type="button"
                                onClick={handleSave}
                                disabled={saving || !editTitle.trim() || invalidDescription}
                                className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer flex items-center gap-xs shadow-[var(--shadow-sm)]"
                            >
                                <Check className="w-3 h-3" />
                                <span>{isNew ? 'Create' : 'Save'}</span>
                            </Button>
                        </div>
                    </div>
                ) : (
                    null
                )}
            </div>

            {/* The same icon or emoji picker as Projects, portalled so the card does not clip it */}
            <ProjectIconPicker
                value={toPickerValue(editIcon)}
                onChange={(value) => setEditIcon(fromPickerValue(value))}
                open={showEmojiPicker}
                onOpenChange={setShowEmojiPicker}
                anchor={pickerAnchor}
            />

            {/* Delete Modal */}
            {item && (
                <ConfirmationModal
                    open={isDeleteModalOpen}
                    title="Remove project from Work?"
                    message={`Are you sure you want to delete "${item.title}"? ${
                        isBook ? 'Your project files stay on disk.' : 'Your project files stay on disk.'
                    }`}
                    confirmText="Delete"
                    cancelText="Cancel"
                    isDestructive={true}
                    onConfirm={handleConfirmDelete}
                    onCancel={() => setIsDeleteModalOpen(false)}
                />
            )}
        </div>
    );
};
