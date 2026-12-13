import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../../../sdk/src/icons/animated';
import { Bot as AnimatedBot } from '../../../sdk/src/icons/animated/bot';
import { motionDuration, motionEase } from '../motion';
const { Archive, MessageSquare, Check, Heart } = AnimatedIcons;

interface FilterDropdownProps {
    isOpen: boolean;
    onClose: () => void;
    activeFilter: string;
    onFilterChange: (filter: string) => void;
    align?: 'left' | 'right';
    triggerRef?: React.RefObject<HTMLElement | null>;
}

export function FilterDropdown({ 
    isOpen, 
    onClose, 
    activeFilter, 
    onFilterChange,
    align = 'right',
    triggerRef
}: FilterDropdownProps) {
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current && 
                !dropdownRef.current.contains(event.target as Node) &&
                (!triggerRef?.current || !triggerRef.current.contains(event.target as Node))
            ) {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen, onClose, triggerRef]);

    const filterOptions = [
        { label: "Favourites", icon: Heart },
        { label: "Archive", icon: Archive },
        { label: "Unread", icon: MessageSquare },
        { label: "Assistants", icon: AnimatedBot, isAnimated: true }
    ];

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    ref={dropdownRef}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                    className={`absolute top-full mt-1.5 w-48 bg-[var(--bg-secondary)]/95 border border-[var(--border-color)] shadow-[var(--shadow-overlay)] z-dropdown [--nest-r:var(--radius-xl)] [--nest-p:calc(var(--space-unit)*1.5)] nest-outer backdrop-blur-md ${
                        align === 'right' ? 'right-2' : 'left-2'
                    }`}
                >
                    <div className="text-2xs font-black text-[var(--text-muted)]  uppercase tracking-[0.2em] px-md py-sm select-none">
                        Advanced Filters
                    </div>
                    <div className="space-y-0.5 max-h-80 overflow-y-auto custom-scrollbar">
                        {filterOptions.map(({ label, icon: Icon, isAnimated }) => {
                            const isActive = activeFilter === label;
                            return (
                                <button
                                    key={label}
                                    onClick={() => {
                                        onFilterChange(isActive ? 'All' : label);
                                        onClose();
                                    }}
                                    className={`w-full text-left px-md py-2.5 text-sm font-bold nest-inner transition-all flex items-center justify-between group cursor-pointer border border-transparent ${
                                        isActive
                                            ? "bg-[var(--accent-color)]/10 border-[var(--accent-color)]/20 text-[var(--accent-color)] font-extrabold"
                                            : "text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 hover:text-[var(--text-primary)]"
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="shrink-0 flex items-center justify-center w-4 h-4">
                                            {isAnimated ? (
                                                <Icon 
                                                    size={14} 
                                                    animate={isActive}
                                                    className={isActive ? "text-[var(--accent-color)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"} 
                                                />
                                            ) : (
                                                <Icon 
                                                    size={14} 
                                                    className={`transition-colors ${
                                                        isActive ? "text-[var(--accent-color)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                                                    }`} 
                                                />
                                            )}
                                        </div>
                                        <span className="truncate">{label}</span>
                                    </div>
                                    {isActive && (
                                        <Check size={14} className="text-[var(--accent-color)] shrink-0" />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
