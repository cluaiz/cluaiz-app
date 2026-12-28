import React, { useEffect, useState, useRef } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { useIconHover } from '@cluaiz/ui/icon';
import type { LibrarySortOption } from '../types';
import { Dropdown } from '@cluaiz/ui/select';
import { Tooltip } from '@cluaiz/ui/feedback';
import { BackButton, Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { LIBRARY_SEARCH } from '../searchEvent';
import { LibrarySortButton, LibraryViewToggle, SORT_OPTIONS } from './LibraryAssetParts';

// 💎 Interactive Header Branding with Parent Hover Animation
const Branding: React.FC<{ title: string; place?: string; icon: typeof Icons.Image; count: number; units: [one: string, many: string] }> = ({ title, place, icon: Icon, count, units }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <div {...triggerProps} className="flex items-center gap-2.5 shrink-0 group cursor-pointer">
            <div className="w-9 h-9 rounded-[var(--radius-lg)] bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <Icon ref={iconRef} className="w-5 h-5 text-[var(--accent-color)]" />
            </div>
            <div className="flex items-center gap-sm min-w-0">
                <div className="min-w-0">
                    <h1 className="text-base sm:text-lg font-extrabold text-[var(--text-primary)] tracking-tight whitespace-nowrap">
                        {title}
                    </h1>
                    {place && <p className="max-w-[7rem] truncate text-xs text-[var(--text-muted)] sm:max-w-[14rem]" title={place}>{place}</p>}
                </div>
                <span className="text-2xs font-mono font-bold px-sm py-0.5 rounded-full bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 uppercase tracking-wider shrink-0 hidden xs:inline-block">
                    {count} {count === 1 ? units[0] : units[1]}
                </span>
            </div>
        </div>
    );
};

export interface LibraryLayoutProps {
    title: string;
    /** Whose list it is, under the title; `onBack` leads there */
    place?: string;
    onBack?: () => void;
    icon: typeof Icons.Image;
    count: number;
    units: [one: string, many: string];
    placeholder: string;
    searchQuery: string;
    setSearchQuery: (text: string) => void;
    viewMode: 'grid' | 'list';
    setViewMode: (mode: 'grid' | 'list') => void;
    sortOption: LibrarySortOption;
    setSortOption: (sort: LibrarySortOption) => void;
    tabs: React.ReactNode;
    /** What is shown now, in a few words */
    status: React.ReactNode;
    /** More controls at the right end of the row of tabs */
    controls?: React.ReactNode;
    children: React.ReactNode;
}

/** The page around a list of files: title, search, view, order and tabs. */
export const LibraryLayout: React.FC<LibraryLayoutProps> = ({ title, place, onBack, icon, count, units, placeholder, searchQuery, setSearchQuery,
    viewMode, setViewMode, sortOption, setSortOption, tabs, status, controls, children }) => {
    const headerMenuRef = useRef<HTMLButtonElement>(null);
    const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
    const search = useRef<HTMLDivElement>(null);
    useEffect(() => {
        // After the next drawing: an open item is closed by the same event
        const focus = () => requestAnimationFrame(() => requestAnimationFrame(() => search.current?.querySelector('input')?.focus()));
        document.addEventListener(LIBRARY_SEARCH, focus);
        return () => document.removeEventListener(LIBRARY_SEARCH, focus);
    }, []);

    return (
        <div style={{ fontFamily: 'var(--font-family)' }}
            className="flex h-full w-full min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] select-none">
            <header className="h-16 border-b border-[var(--border-color)]/80 bg-[var(--bg-secondary)]/80 backdrop-blur-md px-md sm:px-xl flex items-center justify-between gap-sm flex-shrink-0 z-20 min-w-0">
                {/* Left: the title; a list inside a project has a way back */}
                <div className="flex shrink-0 items-center gap-sm">
                    {onBack && <BackButton onClick={onBack} label={`Back to ${place ?? 'the project'}`} />}
                    <Branding title={title} place={place} icon={icon} count={count} units={units} />
                </div>

                {/* Center: Large Prominent Search Bar */}
                <div ref={search} className="flex-1 max-w-sm sm:max-w-md mx-sm sm:mx-lg min-w-[90px]">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={placeholder}
                        leftIcon={<Icons.Search className="w-3.5 h-3.5" />}
                        clearable
                        onClear={() => setSearchQuery('')}
                        clearLabel="Clear search"
                    />
                </div>

                {/* Right: view and order */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <LibraryViewToggle className="hidden sm:flex" value={viewMode} onChange={setViewMode} />
                    <LibrarySortButton className="hidden sm:block" value={sortOption} onChange={setSortOption} />

                    {/* The same behind three dots on a phone (< 640px) */}
                    <div className="relative sm:hidden">
                        <Tooltip title="View & Sort options" position="bottom">
                            <Button variant="bare"
                                ref={headerMenuRef}
                                type="button"
                                onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                                className="h-9 w-9 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                            >
                                <Icons.MoreVertical className="w-4 h-4 text-[var(--text-muted)]" />
                            </Button>
                        </Tooltip>

                        <Dropdown open={isHeaderMenuOpen} onOpenChange={setIsHeaderMenuOpen} anchorRef={headerMenuRef} align="end" options={[
                            { type: 'section', label: 'View Layout' },
                            { value: 'grid', label: 'Grid View', icon: Icons.LayoutGrid, selected: viewMode === 'grid', onSelect: () => setViewMode('grid') },
                            { value: 'list', label: 'List View', icon: Icons.List, selected: viewMode === 'list', onSelect: () => setViewMode('list') },
                            { type: 'section', label: 'Sort By' },
                            ...SORT_OPTIONS.map(opt => ({ value: `sort-${opt.id}`, label: opt.label, icon: opt.icon, selected: sortOption === opt.id, onSelect: () => setSortOption(opt.id) })),
                        ]} />
                    </div>
                </div>
            </header>

            {/* Subheader: tabs, what is shown, the filter */}
            <div className="px-md sm:px-xl py-sm border-b border-[var(--border-color)]/70 bg-[var(--bg-secondary)]/30 flex flex-wrap items-center justify-between gap-sm flex-shrink-0">
                {tabs}

                <div className="ml-auto flex shrink-0 items-center gap-sm">
                    <div className="text-sm text-[var(--text-muted)] font-mono hidden sm:block">{status}</div>
                    {controls}
                </div>
            </div>

            {/* Main Content Area: Responsive Fluid Grid */}
            <div className="flex-1 overflow-y-auto p-xl">
                {children}
            </div>
        </div>
    );
};
