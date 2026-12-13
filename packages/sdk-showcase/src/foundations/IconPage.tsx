import React, { useMemo, useState } from 'react';
import { ICON_NAMES, iconByName } from '../../../sdk/src/icons/iconByName';
import { Tabs, type TabItem } from '@cluaiz/ui/navigation';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { IconInspectorDialog } from './IconInspectorDialog';

const PAGE = 96;

type IconCategory = 'all' | 'arrows' | 'files' | 'ui' | 'media' | 'communication' | 'dev' | 'weather';

const CATEGORY_MATCHERS: { id: Exclude<IconCategory, 'all'>; label: string; prefixes: readonly string[] }[] = [
    { id: 'arrows', label: 'Arrows', prefixes: ['Arrow', 'Chevron', 'Move', 'Corner', 'Undo', 'Redo', 'Refresh', 'Rotate', 'Repeat', 'Log'] },
    { id: 'files', label: 'Files & Folders', prefixes: ['File', 'Folder', 'Clipboard', 'Book', 'Archive', 'Package', 'Notebook'] },
    { id: 'ui', label: 'UI & Controls', prefixes: ['Align', 'Layout', 'Panel', 'List', 'Grid', 'Menu', 'Check', 'Plus', 'Minus', 'Search', 'Filter', 'Sliders', 'Settings', 'Lock', 'Key', 'Eye', 'Circle', 'Square', 'Toggle', 'Grip', 'Expand', 'Maximize', 'Minimize'] },
    { id: 'media', label: 'Media & Audio', prefixes: ['Audio', 'Volume', 'Mic', 'Camera', 'Image', 'Play', 'Pause', 'Music', 'Radio', 'Headphone', 'Headset', 'Clapperboard', 'FastForward', 'Rewind', 'Captions'] },
    { id: 'communication', label: 'Communication', prefixes: ['Mail', 'Message', 'Bell', 'Phone', 'Send', 'Share', 'User', 'AtSign', 'Inbox', 'Podcast', 'Rss'] },
    { id: 'dev', label: 'Dev & Data', prefixes: ['Chart', 'Database', 'Cpu', 'HardDrive', 'Code', 'Terminal', 'Git', 'Globe', 'Command', 'Bot', 'Bug', 'Binary', 'Blocks', 'Component', 'Diff', 'Framer', 'Github', 'Gitlab', 'Chrome', 'Figma'] },
    { id: 'weather', label: 'Weather & Shapes', prefixes: ['Sun', 'Moon', 'Cloud', 'Star', 'Heart', 'Flame', 'Droplet', 'Zap', 'Sparkles', 'Rainbow', 'Leaf', 'Mountain'] },
];

function matchesCategory(name: string, category: IconCategory): boolean {
    if (category === 'all') return true;
    const entry = CATEGORY_MATCHERS.find(c => c.id === category);
    return entry ? entry.prefixes.some(prefix => name.startsWith(prefix)) : true;
}

interface IconGridTileProps {
    name: string;
    onSelect: (name: string) => void;
}

const IconGridTile = React.memo(function IconGridTile({ name, onSelect }: IconGridTileProps) {
    const Glyph = iconByName(name);
    return (
        <Button
            type="button"
            variant="bare"
            onClick={() => onSelect(name)}
            className="flex min-h-[108px] w-full min-w-0 flex-col items-center justify-center gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/30 px-md py-lg text-center transition-colors hover:border-[var(--accent-color)]/40 hover:bg-[var(--bg-secondary)]"
        >
            <span className="flex h-8 w-8 items-center justify-center text-[var(--text-primary)]">
                {Glyph && <Glyph size={24} />}
            </span>
            <span className="w-full truncate text-sm font-medium leading-normal text-[var(--text-secondary)]">
                {name}
            </span>
        </Button>
    );
});

/** Searchable, category-filtered animated icon grid; clicking any icon card opens the inspector popup. */
export function IconPage() {
    const [activeIcon, setActiveIcon] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<IconCategory>('all');
    const [shown, setShown] = useState(PAGE);

    const q = query.trim().toLowerCase();

    const searchMatched = useMemo(
        () => (q ? ICON_NAMES.filter(name => name.toLowerCase().includes(q)) : ICON_NAMES),
        [q],
    );

    const categoryTabs: TabItem<IconCategory>[] = useMemo(() => [
        { id: 'all', label: 'All', badge: searchMatched.length },
        ...CATEGORY_MATCHERS.map(cat => ({
            id: cat.id,
            label: cat.label,
            badge: searchMatched.filter(name => matchesCategory(name, cat.id)).length,
        })),
    ], [searchMatched]);

    const filtered = useMemo(
        () => searchMatched.filter(name => matchesCategory(name, category)),
        [searchMatched, category],
    );

    return (
        <div className="flex flex-col gap-5">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
                Animated Icons ({filtered.length})
            </h2>

            <Input
                sizeVariant="sm"
                placeholder={`Search ${ICON_NAMES.length} animated icons...`}
                value={query}
                onChange={event => { setQuery(event.target.value); setShown(PAGE); }}
            />

            <Tabs
                variant="pill"
                size="sm"
                aria-label="Icon category"
                items={categoryTabs}
                value={category}
                onChange={(next) => { setCategory(next); setShown(PAGE); }}
            />

            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-md">
                {filtered.slice(0, shown).map(name => (
                    <IconGridTile key={name} name={name} onSelect={setActiveIcon} />
                ))}
            </div>

            {filtered.length > shown && (
                <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setShown(shown + PAGE)}>
                    Show more ({filtered.length - shown} remaining)
                </Button>
            )}

            <IconInspectorDialog iconName={activeIcon} onClose={() => setActiveIcon(null)} />
        </div>
    );
}
