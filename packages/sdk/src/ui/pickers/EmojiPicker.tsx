import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cat, Clock, Coffee, Flag, Hash, Lightbulb, Plane, Smile, User, X } from '../../icons/animated/named';
import { SearchIcon } from '../../icons/animated/search';
import { EmojiMeta, type EmojiMetadata } from './emojiMeta';
import { LottieEmoji } from '../overlay/context-menu/LottieEmoji';
import { Input } from '../input/Input';

export interface EmojiPickerProps {
    onSelect: (emoji: string) => void;
    onClose?: () => void;
    isOpen?: boolean;
    noAnimation?: boolean;
}

const CATEGORIES = [
    { id: 'recent', label: 'Recent', icon: Clock },
    { id: 'Smileys and emotions', label: 'Smileys', icon: Smile },
    { id: 'People', label: 'People', icon: User },
    { id: 'Animals and nature', label: 'Nature', icon: Cat },
    { id: 'Food and drink', label: 'Food', icon: Coffee },
    { id: 'Travel and places', label: 'Travel', icon: Plane },
    { id: 'Activities and events', label: 'Activity', icon: Activity },
    { id: 'Objects', label: 'Objects', icon: Lightbulb },
    { id: 'Symbols', label: 'Symbols', icon: Hash },
    { id: 'Flags', label: 'Flags', icon: Flag },
];

const RECENT_KEY = 'cluaiz_recent_emojis';
const MAX_RECENT = 18;

const getEmojiFromCodepoint = (codepoint: string) => {
    try {
        return String.fromCodePoint(parseInt(codepoint, 16));
    } catch {
        return '';
    }
};

function cn(...classes: (string | boolean | undefined | null)[]) {
    return classes.filter(Boolean).join(' ');
}

export const EmojiPicker: React.FC<EmojiPickerProps> = ({ onSelect, noAnimation = false }) => {
    const [search, setSearch] = useState('');
    const [activeCategory, setActiveCategory] = useState('Smileys and emotions');
    const [recent, setRecent] = useState<string[]>([]);

    useEffect(() => {
        const stored = localStorage.getItem(RECENT_KEY);
        if (stored) {
            setRecent(JSON.parse(stored));
        }
    }, []);

    const handleSelect = (emoji: string, codepoint: string) => {
        onSelect(emoji);
        const newRecent = [codepoint, ...recent.filter(c => c !== codepoint)].slice(0, MAX_RECENT);
        setRecent(newRecent);
        localStorage.setItem(RECENT_KEY, JSON.stringify(newRecent));
    };

    const filteredEmojis = useMemo(() => {
        if (search) {
            const lowerSearch = search.toLowerCase();
            return (Object.entries(EmojiMeta) as [string, EmojiMetadata][]).filter(([_, data]) => {
                return data.name.includes(lowerSearch) || data.tags.some((t: string) => t.includes(lowerSearch));
            });
        }

        if (activeCategory === 'recent') {
            return recent.map(code => [code, EmojiMeta[code]]).filter(([_, data]) => !!data) as [string, EmojiMetadata][];
        }

        return (Object.entries(EmojiMeta) as [string, EmojiMetadata][]).filter(([_, data]) => data.category === activeCategory);
    }, [search, activeCategory, recent]);

    const ContainerComponent = noAnimation ? 'div' : motion.div;
    const animationProps = noAnimation
        ? {}
        : {
              initial: { opacity: 0, scale: 0.95, y: 10 },
              animate: { opacity: 1, scale: 1, y: 0 },
              exit: { opacity: 0, scale: 0.95, y: 10 },
          };

    return (
        <ContainerComponent
            {...animationProps}
            className="w-[320px] max-w-[calc(100vw-1rem)] h-[360px] bg-[var(--bg-secondary)] backdrop-blur-md border border-[var(--border-color)] rounded-[var(--radius-xl)] shadow-[var(--popup-shadow)] flex flex-col overflow-hidden text-[var(--text-primary)]"
        >
            {/* Header with Search and Categories - shrink-0 prevents cut-off */}
            <div className="p-3 border-b border-[var(--border-color)]/30 bg-[var(--bg-tertiary)]/40 space-y-3 shrink-0">
                <Input
                    placeholder="Search emojis..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    sizeVariant="sm"
                    leftIcon={<SearchIcon size={16} className="text-[var(--text-muted)]" />}
                    rightElement={search ? (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            title="Clear search"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    ) : undefined}
                />

                {/* Categories */}
                <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
                    {CATEGORIES.map(cat => {
                        const Icon = cat.icon;
                        const isActive = !search && activeCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                onClick={() => {
                                    setActiveCategory(cat.id);
                                    setSearch('');
                                }}
                                className={cn(
                                    "flex h-9 w-9 items-center justify-center rounded-[var(--radius-full)] transition-all flex-shrink-0 group relative cursor-pointer",
                                    isActive
                                        ? "text-[var(--accent-color)] bg-[var(--accent-color)]/10"
                                        : "text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
                                )}
                                title={cat.label}
                            >
                                <Icon className="w-5 h-5" />
                                {isActive && (
                                    <motion.div
                                        layoutId="active-pill"
                                        className="absolute inset-0 border-2 border-[var(--accent-color)]/40 rounded-[var(--radius-full)]"
                                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* List scroll container */}
            <div className="flex-1 p-2 overflow-y-auto no-scrollbar">
                {activeCategory === 'recent' && !search && recent.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] gap-2 min-h-[200px]">
                        <Clock className="w-8 h-8 opacity-50" />
                        <span className="text-sm">No recent emojis</span>
                    </div>
                ) : (
                    <div className="grid grid-cols-6 gap-2 pb-2">
                        {filteredEmojis.map(([code, data]) => (
                            <button
                                key={code}
                                onClick={() => handleSelect(getEmojiFromCodepoint(code), code)}
                                className="aspect-square flex items-center justify-center hover:bg-[var(--bg-tertiary)] rounded-[var(--radius-lg)] transition-transform hover:scale-115 active:scale-95 cursor-pointer"
                                title={data.name}
                            >
                                <LottieEmoji
                                    path={data.path}
                                    style={{ width: 32, height: 32 }}
                                    alt={getEmojiFromCodepoint(code)}
                                    playOnHover={true}
                                    loop={false}
                                    autoplay={false}
                                />
                            </button>
                        ))}
                    </div>
                )}
                {filteredEmojis.length === 0 && search && (
                    <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] gap-2 pt-10 min-h-[200px]">
                        <span className="text-xl">😕</span>
                        <span className="text-sm">No emojis found</span>
                    </div>
                )}
            </div>
        </ContainerComponent>
    );
};
