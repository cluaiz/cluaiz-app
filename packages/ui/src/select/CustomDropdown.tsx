import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../../../sdk/src/icons/animated';
import { Input } from '../input/Input';
import { motionDuration, motionEase } from '../motion';
const { ChevronDown, Check, Loader2, Search, X } = AnimatedIcons;

export interface DropdownOption {
    value: string;
    label: string;
    description?: string;
    fontFamily?: string;
    /** Shown but not selectable. */
    disabled?: boolean;
}

export interface CustomDropdownProps {
    options: (string | DropdownOption)[];
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
    loading?: boolean;
    allowCustomInput?: boolean;
    customInputPlaceholder?: string;
    /** Open the list above the page (portal) so a scrolling or clipped parent cannot cut it */
    floating?: boolean;
    /** Render each option with its corresponding font family for typography preview */
    previewFont?: boolean;
    /** Controlled opt-in multi-select; ordinary single-value callers remain unchanged. */
    selectedValues?: string[];
    onValuesChange?: (values: string[]) => void;
    /** Extra classes on the trigger button (size, error look). */
    triggerClassName?: string;
    /** Extra attributes on the trigger button, for example id and aria-* from a Field or label. */
    triggerProps?: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'disabled' | 'onClick' | 'className'>;
}

/** Marks a floating list so popovers treat clicks in it as inside themselves */
export const FLOATING_MENU_ATTR = 'data-floating-menu';

export function CustomDropdown({
    options,
    value,
    onChange,
    placeholder = 'Select option...',
    className = '',
    disabled = false,
    loading = false,
    allowCustomInput = false,
    customInputPlaceholder = 'Type custom...',
    floating = false,
    previewFont = false,
    selectedValues,
    onValuesChange,
    triggerClassName = '',
    triggerProps
}: CustomDropdownProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [customInputVal, setCustomInputVal] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

    // Floating list: placed at the trigger, below it or above when the window has no room below
    useEffect(() => {
        if (!floating || !isOpen || !containerRef.current) return;
        const place = () => {
            const rect = containerRef.current!.getBoundingClientRect();
            const below = window.innerHeight - rect.bottom;
            const style: React.CSSProperties = {
                position: 'fixed',
                right: Math.max(8, window.innerWidth - rect.right),
                minWidth: Math.max(rect.width, 200),
            };
            if (below < 280 && rect.top > below) style.bottom = window.innerHeight - rect.top + 6;
            else style.top = rect.bottom + 6;
            setMenuStyle(style);
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [floating, isOpen]);

    // Normalize options
    const normalizedOptions: DropdownOption[] = options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
    );

    const selectedOption = normalizedOptions.find(
        (opt) => String(opt.value) === String(value)
    );

    // Filter options when search query is active
    const filteredOptions = React.useMemo(() => {
        if (!searchQuery.trim()) return normalizedOptions;
        const q = searchQuery.toLowerCase().trim();
        return normalizedOptions.filter((opt) =>
            opt.label.toLowerCase().includes(q) ||
            (opt.description && opt.description.toLowerCase().includes(q)) ||
            String(opt.value).toLowerCase().includes(q)
        );
    }, [normalizedOptions, searchQuery]);

    // Auto-focus search input when opening with 10+ options
    useEffect(() => {
        if (isOpen && (normalizedOptions.length >= 10 || selectedValues)) {
            const timer = setTimeout(() => searchInputRef.current?.focus(), 60);
            return () => clearTimeout(timer);
        } else if (!isOpen) {
            setSearchQuery('');
        }
    }, [isOpen, normalizedOptions.length, Boolean(selectedValues)]);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
            setIsOpen(false);
            setSearchQuery('');
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    // Close on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                // Capture phase + preventDefault: only this menu closes, not the Settings window around it
                e.preventDefault();
                setIsOpen(false);
                setSearchQuery('');
            }
        };
        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown, true);
        }
        return () => {
            document.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen]);

    const handleSelect = (val: string) => {
        if (normalizedOptions.some(opt => opt.value === val && opt.disabled)) return;
        if (selectedValues) {
            onValuesChange?.(selectedValues.includes(val) ? selectedValues.filter(value => value !== val) : [...selectedValues, val]);
            return;
        }
        onChange?.(val);
        setSearchQuery('');
        setIsOpen(false);
    };

    return (
        <div
            ref={containerRef}
            className={`relative text-left ${className || 'w-auto'}`}
            onClick={(e) => e.stopPropagation()}
        >
            {/* Trigger Button */}
            <button
                {...triggerProps}
                type="button"
                disabled={disabled || loading}
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                onClick={() => setIsOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-md px-3.5 py-sm rounded-md text-sm font-semibold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] hover:border-[var(--accent-color)]/40 transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]/40 min-w-[180px] ${
                    isOpen ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30' : ''
                } ${disabled || loading ? 'opacity-60 cursor-not-allowed' : ''} ${triggerClassName}`}
            >
                <span 
                    className="truncate"
                    style={(previewFont || selectedOption?.fontFamily) && selectedOption ? { fontFamily: selectedOption.fontFamily || selectedOption.value } : undefined}
                >
                    {selectedValues ? (selectedValues.length ? `${selectedValues.length} selected` : placeholder)
                        : selectedOption ? selectedOption.label : (value !== undefined && value !== '' ? String(value) : placeholder)}
                </span>
                {loading ? (
                    <Loader2 size={14} className="text-[var(--accent-color)] animate-spin shrink-0" />
                ) : (
                    <ChevronDown
                        size={14}
                        className={`text-[var(--text-muted)] transition-transform duration-normal shrink-0 ${
                            isOpen ? 'rotate-180 text-[var(--accent-color)]' : ''
                        }`}
                    />
                )}
            </button>

            {/* Dropdown Menu Panel */}
            {(() => {
                const panel = (
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={menuRef}
                        {...{ [FLOATING_MENU_ATTR]: floating ? '' : undefined }}
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, y: -4, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                        style={floating ? menuStyle : undefined}
                        className={`${floating ? 'z-[1000] max-w-xs' : 'absolute right-0 top-full mt-1.5 z-[300] min-w-[240px] max-w-md'} w-max origin-top-right bg-[var(--bg-secondary)]/95 backdrop-blur-xl border border-[var(--border-color)] shadow-[var(--shadow-overlay)] [--nest-r:var(--radius-xl)] [--nest-p:calc(var(--space-unit)*1.5)] nest-outer overflow-hidden flex flex-col gap-xs`}
                    >
                        {(normalizedOptions.length >= 10 || selectedValues) && (
                            <div className="p-xs pb-1.5 border-b border-[var(--border-color)]/60">
                                <Input
                                    ref={searchInputRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={`Search ${normalizedOptions.length} options...`}
                                    sizeVariant="sm"
                                    leftIcon={<Search size={12} />}
                                    rightElement={searchQuery ? (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSearchQuery('');
                                            }}
                                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                                            title="Clear search"
                                        >
                                            <X size={11} />
                                        </button>
                                    ) : undefined}
                                    onClick={(e) => e.stopPropagation()}
                                />
                            </div>
                        )}

                        <div role="listbox" aria-multiselectable={selectedValues ? true : undefined} className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar">
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map((opt) => {
                                    const isSelected = selectedValues ? selectedValues.includes(opt.value) : String(opt.value) === String(value);
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            aria-disabled={opt.disabled || undefined}
                                            disabled={opt.disabled}
                                            onClick={() => handleSelect(opt.value)}
                                            className={`w-full flex items-center justify-between gap-md px-md py-sm nest-inner text-sm font-medium text-left transition-colors cursor-pointer group ${
                                                opt.disabled
                                                    ? 'opacity-50 cursor-not-allowed text-[var(--text-muted)]'
                                                    : isSelected
                                                    ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] font-bold'
                                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                            }`}
                                        >
                                            <div className="flex flex-col min-w-0">
                                                <span 
                                                    className="truncate"
                                                    style={previewFont || opt.fontFamily ? { fontFamily: opt.fontFamily || opt.value } : undefined}
                                                >
                                                    {opt.label}
                                                </span>
                                                {opt.description && (
                                                    <span className="text-2xs text-[var(--text-muted)] font-normal truncate mt-0.5">
                                                        {opt.description}
                                                    </span>
                                                )}
                                            </div>
                                            {isSelected && (
                                                <Check
                                                    size={14}
                                                    className="text-[var(--accent-color)] shrink-0"
                                                />
                                            )}
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="p-md text-center text-sm text-[var(--text-muted)]">
                                    No matching options for "{searchQuery}"
                                </div>
                            )}
                        </div>

                        {allowCustomInput && (
                            <div className="pt-sm mt-xs border-t border-[var(--border-color)] px-xs">
                                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                    <input
                                        type="text"
                                        value={customInputVal}
                                        onChange={(e) => setCustomInputVal(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                const trimmed = customInputVal.trim();
                                                if (trimmed) {
                                                    handleSelect(trimmed);
                                                    setCustomInputVal('');
                                                }
                                            }
                                        }}
                                        placeholder={customInputPlaceholder || 'Type custom...'}
                                        className="w-full px-2.5 py-1.5 text-sm rounded-md bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)] focus:border-[var(--accent-color)] focus:outline-none transition-all placeholder:text-[var(--text-muted)]"
                                    />
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const trimmed = customInputVal.trim();
                                            if (trimmed) {
                                                handleSelect(trimmed);
                                                setCustomInputVal('');
                                            }
                                        }}
                                        className="px-2.5 py-1.5 rounded-md text-xs font-bold bg-[var(--accent-color)]/15 hover:bg-[var(--accent-color)]/25 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shrink-0 cursor-pointer transition-all"
                                    >
                                        Set
                                    </button>
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
                );
                return floating ? createPortal(panel, document.body) : panel;
            })()}
        </div>
    );
}
