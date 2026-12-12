import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as AnimateLucide from '@animateicons/react/lucide';
import { Icons } from '../../components/animate-ui/icons';
import { EmojiPicker } from '../../../packages/sdk/src/ui/pickers/EmojiPicker';
import { AnimatedEmoji } from '../../../packages/sdk/src/ui/pickers/AnimatedEmoji';
import { Input } from '../../components/ui/Input';
import { toCssPx } from '../../core/appZoom';

/** A project icon is either an icon name ("Folder") or an emoji stored as "emoji:🚀". */
const EMOJI_PREFIX = 'emoji:';

/** Every animated icon the App ships, by name, for the Icons tab of the picker. */
const ALL_ICON_NAMES: string[] = Object.keys(AnimateLucide)
    .filter((key) => key.endsWith('Icon') && key !== 'Icon')
    .map((key) => key.slice(0, -4))
    .sort();

/** Shown before a search, so the common project icons come first. */
const SUGGESTED = ['Folder', 'FolderCode', 'GitBranch', 'Code', 'Terminal', 'Cpu', 'Database', 'BookOpen',
    'Briefcase', 'Globe', 'Layers', 'Sparkles', 'Wrench', 'FileText', 'Shield', 'Rocket', 'Brain', 'Compass',
    'Box', 'Zap', 'Server', 'ChartLine', 'Microscope', 'PenTool'];

/** Large lists are cut so the picker stays fast; search narrows them. */
const MAX_SHOWN = 240;

export function ProjectIcon({
    name,
    className = 'w-4 h-4',
    size,
}: {
    name?: string;
    className?: string;
    size?: number;
}) {
    if (name?.startsWith(EMOJI_PREFIX)) {
        return <span className={`inline-flex items-center justify-center leading-none ${className}`} style={{ fontSize: size ?? '1em' }}>
            <AnimatedEmoji emoji={name.slice(EMOJI_PREFIX.length)} size={size ?? '1.2em'} />
        </span>;
    }
    const Comp = (name && (Icons as any)[name]) || Icons.Folder;
    return <Comp className={className} size={size} />;
}

function IconGrid({ value, onSelect }: { value: string; onSelect: (name: string) => void }) {
    const [search, setSearch] = useState('');
    const names = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return [...SUGGESTED.filter((n) => ALL_ICON_NAMES.includes(n)), ...ALL_ICON_NAMES.filter((n) => !SUGGESTED.includes(n))];
        return ALL_ICON_NAMES.filter((n) => n.toLowerCase().includes(q));
    }, [search]);
    return (
        <div className="flex flex-col min-h-0 flex-1">
            <div className="p-3 border-b border-[var(--border-color)]/30 shrink-0">
                <Input placeholder={`Search ${ALL_ICON_NAMES.length} icons...`} value={search} onChange={(e) => setSearch(e.target.value)} sizeVariant="sm" autoFocus />
            </div>
            <div className="flex-1 p-2 overflow-y-auto no-scrollbar">
                {names.length === 0 ? (
                    <div className="py-10 text-center text-sm text-[var(--text-muted)]">No icons found</div>
                ) : (
                    <div className="grid grid-cols-7 gap-1 pb-2">
                        {names.slice(0, MAX_SHOWN).map((n) => (
                            <button
                                key={n}
                                type="button"
                                title={n}
                                onClick={() => onSelect(n)}
                                className={`aspect-square flex items-center justify-center rounded-lg cursor-pointer transition-colors ${
                                    value === n
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                }`}
                            >
                                <ProjectIcon name={n} className="w-5 h-5" />
                            </button>
                        ))}
                    </div>
                )}
                {names.length > MAX_SHOWN && (
                    <div className="py-2 text-center text-px-11 text-[var(--text-muted)]">
                        Showing {MAX_SHOWN} of {names.length}. Search to find more.
                    </div>
                )}
            </div>
        </div>
    );
}

const TRIGGER_SIZES = {
    sm: { box: 'w-8 h-8 rounded-lg', icon: 'w-4 h-4', px: 16 },
    md: { box: 'w-10 h-10 rounded-lg', icon: 'w-5 h-5', px: 20 },
    lg: { box: 'w-12 h-12 rounded-lg', icon: 'w-6 h-6', px: 24 },
} as const;

const POPOVER_W = 320;
const POPOVER_H = 400;

/**
 * Icon / Emoji picker: a trigger showing the current choice, opening a popover with two tabs.
 * The popover is portalled to document.body with fixed coordinates, because modals and cards clip
 * their overflow. `open` / `onOpenChange` make it controllable (for a "Change icon" menu item).
 * With `anchor` (a screen point, e.g. where a context menu was opened) no trigger button is shown.
 */
export function ProjectIconPicker({
    value,
    onChange,
    open: openProp,
    onOpenChange,
    size = 'lg',
    anchor,
}: {
    value: string;
    onChange: (iconName: string) => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    size?: keyof typeof TRIGGER_SIZES;
    anchor?: { x: number; y: number };
}) {
    const [openState, setOpenState] = useState(false);
    const open = openProp ?? openState;
    const setOpen = (next: boolean) => {
        if (openProp === undefined) setOpenState(next);
        onOpenChange?.(next);
    };
    const [tab, setTab] = useState<'icons' | 'emoji'>(value?.startsWith(EMOJI_PREFIX) ? 'emoji' : 'icons');
    const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const setOpenRef = useRef(setOpen);
    setOpenRef.current = setOpen;

    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const raw = anchor
                ? { left: anchor.x, top: anchor.y, bottom: anchor.y }
                : triggerRef.current?.getBoundingClientRect();
            if (!raw) return;
            // Screen pixels to CSS pixels, which differ under the App's CSS zoom (toCssPx)
            const rect = { left: toCssPx(raw.left), top: toCssPx(raw.top), bottom: toCssPx(raw.bottom) };
            const viewW = toCssPx(window.innerWidth);
            const viewH = toCssPx(window.innerHeight);
            const left = Math.max(8, Math.min(rect.left, viewW - POPOVER_W - 8));
            const below = viewH - rect.bottom;
            const top = below >= POPOVER_H + 16 || rect.top < POPOVER_H + 16
                ? Math.min(rect.bottom + 8, Math.max(8, viewH - POPOVER_H - 8))
                : rect.top - POPOVER_H - 8;
            setCoords({ left, top });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [open, anchor]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
            setOpenRef.current(false);
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [open]);

    const pick = (next: string) => { onChange(next); setOpen(false); };
    const sizing = TRIGGER_SIZES[size];

    return (
        <>
            {!anchor && <button
                ref={triggerRef}
                type="button"
                onClick={() => setOpen(!open)}
                title="Choose an icon or emoji"
                aria-haspopup="dialog"
                aria-expanded={open}
                className={`${sizing.box} shrink-0 flex items-center justify-center bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-primary)] transition-colors cursor-pointer`}
            >
                <ProjectIcon name={value} className={sizing.icon} size={sizing.px} />
            </button>}
            {open && coords && createPortal(
                <div
                    ref={popoverRef}
                    role="dialog"
                    aria-label="Choose an icon or emoji"
                    style={{ position: 'fixed', left: coords.left, top: coords.top, width: POPOVER_W, height: POPOVER_H, zIndex: 9999 }}
                    // Escape closes only the picker; stopping it here keeps a surrounding modal open
                    onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}
                    className="ui-dropdown flex flex-col overflow-hidden"
                >
                    <div className="flex gap-1 p-2 border-b border-[var(--border-color)]/30 shrink-0">
                        {(['icons', 'emoji'] as const).map((t) => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setTab(t)}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                                    tab === t ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }`}
                            >
                                {t === 'icons' ? 'Icons' : 'Emoji'}
                            </button>
                        ))}
                    </div>
                    {tab === 'icons' ? (
                        <IconGrid value={value} onSelect={pick} />
                    ) : (
                        <div className="flex-1 min-h-0 [&>div]:!w-full [&>div]:!h-full [&>div]:!border-0 [&>div]:!rounded-none [&>div]:!shadow-none">
                            <EmojiPicker noAnimation onSelect={(emoji) => pick(EMOJI_PREFIX + emoji)} />
                        </div>
                    )}
                </div>,
                document.body
            )}
        </>
    );
}
