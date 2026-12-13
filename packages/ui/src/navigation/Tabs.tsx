import React, { useId, useRef } from 'react';
import { motion } from 'framer-motion';

export interface TabItem<T extends string = string> {
    id: T;
    label: React.ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
    count?: number;
    badge?: React.ReactNode;
    disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
    items: (TabItem<T> | T)[];
    value: T;
    onChange: (value: T) => void;
    variant?: 'pill' | 'underline' | 'tags';
    bordered?: boolean;
    className?: string;
    /** tags variant: side padding inside the scroll track, so the track can reach the parent's edges */
    trackPadding?: string;
    id?: string;
}

export function Tabs<T extends string = string>({
    items,
    value,
    onChange,
    variant = 'pill',
    bordered = true,
    className = '',
    trackPadding = 'px-sm',
    id: explicitId,
}: TabsProps<T>) {
    const autoId = useId();
    const layoutScope = explicitId || autoId;
    const scrollRef = useRef<HTMLDivElement>(null);

    const handleWheel = (e: React.WheelEvent) => {
        if (scrollRef.current) {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                scrollRef.current.scrollLeft += e.deltaY;
            } else {
                scrollRef.current.scrollLeft += e.deltaX;
            }
        }
    };

    // Normalize raw string items into TabItem objects
    const normalizedItems: TabItem<T>[] = items.map((item) => {
        if (typeof item === 'string') {
            return { id: item as T, label: item };
        }
        return item;
    });

    if (variant === 'underline') {
        return (
            <div
                ref={scrollRef}
                onWheel={handleWheel}
                className={`flex items-center gap-xs overflow-x-auto no-scrollbar scroll-smooth border-b border-[var(--border-color)]/60 ${className}`}
            >
                {normalizedItems.map((item) => {
                    const isActive = item.id.toLowerCase() === value.toLowerCase();
                    const Icon = item.icon;

                    return (
                        <button
                            key={item.id}
                            type="button"
                            disabled={item.disabled}
                            onClick={() => !item.disabled && onChange(item.id)}
                            className={`relative px-3.5 py-sm text-sm transition-colors cursor-pointer whitespace-nowrap flex items-center gap-sm select-none ${
                                isActive 
                                    ? 'text-[var(--text-primary)] font-semibold' 
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                            } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                        >
                            <span className="relative z-sticky flex items-center gap-sm">
                                {Icon && <Icon className="w-3.5 h-3.5" />}
                                <span>{item.label}</span>
                                {item.count !== undefined && (
                                    <span className="px-1.5 py-0.2 rounded-[var(--radius-full)] text-2xs bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-bold">
                                        {item.count}
                                    </span>
                                )}
                                {item.badge}
                            </span>
                            {isActive && (
                                <motion.div
                                    layoutId={`tab-underline-${layoutScope}`}
                                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--accent-color)] shadow-[0_0_8px_var(--accent-color)]"
                                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        );
    }

    if (variant === 'tags' || !bordered) {
        return (
            <div className={`relative w-full overflow-hidden ${className}`}>
                {/* Tags scrollable track. It runs edge to edge of its parent; the side padding (trackPadding) is wider than
                    the 10px edge fade, so tags fade only while scrolled under an edge, never at rest. */}
                <div
                    ref={scrollRef}
                    onWheel={handleWheel}
                    style={{
                        maskImage: 'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)',
                        WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 10px, black calc(100% - 10px), transparent 100%)',
                    }}
                    className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth w-full py-0.5 ${trackPadding}`}
                >
                    {normalizedItems.map((item) => {
                        const isActive = item.id.toLowerCase() === value.toLowerCase();
                        const Icon = item.icon;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                disabled={item.disabled}
                                onClick={() => !item.disabled && onChange(item.id)}
                                className={`relative px-2.5 py-xs text-sm rounded-md transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 select-none border ${
                                    isActive
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border-[var(--accent-color)]/40 font-semibold shadow-2xs'
                                        : 'bg-[var(--bg-tertiary)]/50 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] border-[var(--border-color)]/50'
                                } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                            >
                                <span className="relative z-sticky flex items-center gap-1.5">
                                    {Icon && <Icon className="w-3 h-3" />}
                                    <span>{item.label}</span>
                                    {item.count !== undefined && (
                                        <span className="px-xs py-0.2 rounded-md text-px-9 font-mono bg-[var(--bg-secondary)] text-[var(--text-muted)] font-bold">
                                            {item.count}
                                        </span>
                                    )}
                                    {item.badge}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    // Default 'pill' variant with bordered container
    return (
        <div
            ref={scrollRef}
            onWheel={handleWheel}
            className={`flex items-center gap-xs overflow-x-auto no-scrollbar scroll-smooth nest-outer h-[var(--control-h)] [--nest-r:var(--radius-lg)] [--nest-p:var(--space-1)] bg-[var(--bg-secondary)]/70 border border-[var(--border-color)]/60 ${className}`}
        >
            {normalizedItems.map((item) => {
                const isActive = item.id.toLowerCase() === value.toLowerCase();
                const Icon = item.icon;

                return (
                    <button
                        key={item.id}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => !item.disabled && onChange(item.id)}
                        className={`relative h-full px-md text-sm nest-inner transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 select-none ${
                            isActive
                                ? 'text-[var(--text-primary)] font-semibold'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--state-hover)]'
                        } ${item.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                        {isActive && (
                            <motion.div
                                layoutId={`tab-pill-${layoutScope}`}
                                className="absolute inset-0 nest-inner bg-[var(--bg-tertiary)] border border-[var(--text-primary)]/10 shadow-xs"
                                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                            />
                        )}
                        <span className="relative z-sticky flex items-center gap-1.5">
                            {Icon && <Icon className="w-3.5 h-3.5" />}
                            <span>{item.label}</span>
                            {item.count !== undefined && (
                                <span className="px-1.5 py-0.2 rounded-[var(--radius-full)] text-2xs bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-bold">
                                    {item.count}
                                </span>
                            )}
                            {item.badge}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export default Tabs;
