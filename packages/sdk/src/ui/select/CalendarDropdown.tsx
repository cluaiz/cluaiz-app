import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../../icons/animated';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';
const { ChevronLeft, ChevronRight } = AnimatedIcons;

export interface DateRange {
    from: Date | undefined;
    to?: Date | undefined;
}

type CalendarDropdownProps = {
    isOpen: boolean;
    onClose: () => void;
    align?: 'left' | 'right' | 'center';
    triggerRef?: React.RefObject<HTMLElement | null>;
} & ({
    mode?: 'range';
    dateRange: DateRange | undefined;
    onDateRangeChange: (range: DateRange | undefined) => void;
    bookedDates: Date[];
    filteredChatsCount: number;
} | {
    mode: 'single';
    date: Date;
    maxDate: Date;
    onDateChange: (date: Date) => void;
});

const formatDate = (date: Date | undefined) => {
    if (!date) return '';
    const day = String(date.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
};

export function CalendarDropdown(props: CalendarDropdownProps) {
    const { isOpen, onClose, align = 'right', triggerRef } = props;
    const single = props.mode === 'single';
    const range = single ? undefined : props.dateRange;
    const dateRange = single ? { from: props.date } : range;
    const selectedDay = dateRange?.from?.getTime();
    const resetOnOpen = single && isOpen;
    const dropdownRef = useRef<HTMLDivElement>(null);
    
    // Drag-to-select range states
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState<Date | null>(null);
    const lastMonthChangeRef = useRef<number>(0);

    // Initial calendar month/year
    const localToday = useMemo(() => new Date(), []);
    const today = single ? props.maxDate : localToday;
    const [viewDate, setViewDate] = useState(() => {
        return selectedDay === undefined ? new Date() : new Date(selectedDay);
    });

    // Update viewDate if dateRange changes from outside
    useEffect(() => {
        if ((!single || resetOnOpen) && selectedDay !== undefined) {
            setViewDate(new Date(selectedDay));
        }
    }, [selectedDay, range, single, resetOnOpen]);

    const selectDay = (date: Date) => {
        if (props.mode !== 'single') return;
        props.onDateChange(date);
        onClose();
        triggerRef?.current?.focus();
    };

    const currentMonth = viewDate.getMonth();
    const currentYear = viewDate.getFullYear();

    const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const prevMonth = () => {
        setViewDate(new Date(currentYear, currentMonth - 1, 1));
    };

    const nextMonth = () => {
        setViewDate(new Date(currentYear, currentMonth + 1, 1));
    };

    // Throttled month changes for boundary drags
    const throttleMonthChange = (dir: 'prev' | 'next') => {
        const now = Date.now();
        if (now - lastMonthChangeRef.current > 700) { // 700ms throttle for smooth flips
            lastMonthChangeRef.current = now;
            if (dir === 'prev') {
                prevMonth();
            } else {
                nextMonth();
            }
        }
    };

    // Global drag end listener
    useEffect(() => {
        const handleGlobalMouseUp = () => {
            if (isDragging) {
                setIsDragging(false);
                setDragStart(null);
            }
        };

        if (isDragging) {
            window.addEventListener('mouseup', handleGlobalMouseUp);
        }
        return () => {
            window.removeEventListener('mouseup', handleGlobalMouseUp);
        };
    }, [isDragging]);

    // Boundary check during drags (hits top/bottom/left/right of popover)
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDragging || !dropdownRef.current) return;
            const rect = dropdownRef.current.getBoundingClientRect();
            const padding = 24; // boundary detection thickness

            if (e.clientY >= rect.top && e.clientY <= rect.top + padding) {
                throttleMonthChange('prev');
            } else if (e.clientY <= rect.bottom && e.clientY >= rect.bottom - padding) {
                throttleMonthChange('next');
            } else if (e.clientX >= rect.left && e.clientX <= rect.left + padding) {
                throttleMonthChange('prev');
            } else if (e.clientX <= rect.right && e.clientX >= rect.right - padding) {
                throttleMonthChange('next');
            }
        };

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
        };
    }, [isDragging]);

    // Click outside handler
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

    // Helper to compare dates ignoring hours
    const isSameDay = (d1: Date | undefined, d2: Date) => {
        if (!d1) return false;
        return (
            d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate()
        );
    };

    const isFuture = (date: Date) => {
        const d = new Date(date);
        d.setHours(0, 0, 0, 0);
        const t = new Date(today);
        t.setHours(0, 0, 0, 0);
        return d > t;
    };

    const isFutureMonthDisabled = currentYear > today.getFullYear() || (currentYear === today.getFullYear() && currentMonth >= today.getMonth());

    // Calculate grid items
    const gridDays = useMemo(() => {
        const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
        const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
        const prevMonthTotalDays = new Date(currentYear, currentMonth, 0).getDate();

        const items: { date: Date; isCurrentMonth: boolean }[] = [];

        // Previous month padding
        for (let i = firstDayIndex - 1; i >= 0; i--) {
            items.push({
                date: new Date(currentYear, currentMonth - 1, prevMonthTotalDays - i),
                isCurrentMonth: false
            });
        }

        // Current month days
        for (let i = 1; i <= totalDays; i++) {
            items.push({
                date: new Date(currentYear, currentMonth, i),
                isCurrentMonth: true
            });
        }

        // Next month padding to complete 42 cells (6 rows * 7 days)
        const nextPadding = 42 - items.length;
        for (let i = 1; i <= nextPadding; i++) {
            items.push({
                date: new Date(currentYear, currentMonth + 1, i),
                isCurrentMonth: false
            });
        }

        return items;
    }, [currentMonth, currentYear]);

    // Mousedown starts drag range selection
    const handleDayMouseDown = (dayDate: Date) => {
        if (props.mode === 'single' || isFuture(dayDate)) return;
        setIsDragging(true);
        setDragStart(dayDate);
        props.onDateRangeChange({ from: dayDate, to: dayDate });
    };

    // MouseEnter expands range selection when holding/dragging
    const handleDayMouseEnter = (dayDate: Date, isCurrentMonth: boolean) => {
        if (props.mode === 'single' || !isDragging || !dragStart || isFuture(dayDate)) return;

        // Set range bound correctly
        if (dayDate >= dragStart) {
            props.onDateRangeChange({ from: dragStart, to: dayDate });
        } else {
            props.onDateRangeChange({ from: dayDate, to: dragStart });
        }

        // Navigate month if hovering padded outside dates
        if (!isCurrentMonth) {
            const firstOfCurrentMonth = new Date(currentYear, currentMonth, 1);
            throttleMonthChange(dayDate < firstOfCurrentMonth ? 'prev' : 'next');
        }
    };

    // Double click clears the active filter completely
    const handleDayDoubleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (props.mode !== 'single') props.onDateRangeChange(undefined);
    };

    // Check if date is booked (has chat history)
    const isBooked = (date: Date) => {
        return props.mode !== 'single' && props.bookedDates.some(bd => isSameDay(bd, date));
    };

    // Check if day is selected
    const getSelectionState = (date: Date) => {
        const from = dateRange?.from;
        const to = dateRange?.to;

        if (!from) return 'none';

        const isStart = isSameDay(from, date);
        const isEnd = to ? isSameDay(to, date) : false;

        if (isStart && !to) return 'single';
        if (isStart && isEnd) return 'single'; // same day selection
        if (isStart) return 'start';
        if (isEnd) return 'end';

        if (to && date > from && date < to) return 'middle';

        return 'none';
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    ref={dropdownRef}
                    role={single ? 'group' : undefined}
                    aria-label={single ? 'Choose a date' : undefined}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                    className={`absolute top-full mt-1.5 w-[240px] bg-[var(--bg-secondary)]/95 border border-[var(--border-color)] shadow-[var(--shadow-overlay)] z-dropdown rounded-xl backdrop-blur-md overflow-hidden select-none ${
                        align === 'right' ? 'right-2' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-2'
                    }`}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-md py-2.5 border-b border-[var(--border-color)]">
                        <button
                            type="button"
                            aria-label="Previous month"
                            onClick={prevMonth}
                            className="p-xs rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                        >
                            <ChevronLeft size={14} />
                        </button>
                        <span className="text-xs font-bold text-[var(--text-primary)] tracking-wide select-none">
                            {monthNames[currentMonth]} {currentYear}
                        </span>
                        <button
                            type="button"
                            aria-label="Next month"
                            onClick={nextMonth}
                            disabled={isFutureMonthDisabled}
                            className={`p-xs rounded-lg transition-colors ${isFutureMonthDisabled ? 'hidden' : 'hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'}`}
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>

                    {/* Weekday headers */}
                    <div className="grid grid-cols-7 gap-0.5 px-2.5 pt-sm text-px-9 font-black text-[var(--text-muted)] uppercase tracking-widest text-center select-none">
                        <span>Su</span>
                        <span>Mo</span>
                        <span>Tu</span>
                        <span>We</span>
                        <span>Th</span>
                        <span>Fr</span>
                        <span>Sa</span>
                    </div>

                    {/* Days grid */}
                    <div className="grid grid-cols-7 gap-y-0.5 gap-x-0.5 p-2.5">
                        {gridDays.map(({ date, isCurrentMonth }, idx) => {
                            const selection = getSelectionState(date);
                            const hasHistory = isBooked(date);
                            const isToday = isSameDay(today, date);

                            // Determine day classes
                            let dayClasses = "relative aspect-square flex items-center justify-center text-px-10.5 font-medium transition-all select-none ";
                            const isDateFuture = isFuture(date);
                            
                            if (isDateFuture) {
                                dayClasses += "text-[var(--text-muted)] opacity-30 cursor-not-allowed";
                            } else {
                                dayClasses += "cursor-pointer ";
                                if (selection === 'single') {
                                    dayClasses += "bg-[var(--accent-color)] text-[var(--accent-contrast)] rounded-md font-bold shadow-[0_0_12px_var(--accent-glow)] z-sticky";
                                } else if (selection === 'start') {
                                    dayClasses += "bg-[var(--accent-color)] text-[var(--accent-contrast)] rounded-l-md font-bold shadow-[0_0_12px_var(--accent-glow)] z-sticky";
                                } else if (selection === 'end') {
                                    dayClasses += "bg-[var(--accent-color)] text-[var(--accent-contrast)] rounded-r-md font-bold shadow-[0_0_12px_var(--accent-glow)] z-sticky";
                                } else if (selection === 'middle') {
                                    dayClasses += "bg-[var(--accent-color)]/20 text-[var(--accent-color)] hover:bg-[var(--accent-color)]/30";
                                } else {
                                    // Default state
                                    if (isCurrentMonth) {
                                        dayClasses += "text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 rounded-md";
                                    } else {
                                        dayClasses += "text-[var(--text-muted)] hover:bg-[var(--text-primary)]/5 rounded-md";
                                    }

                                    if (isToday) {
                                        dayClasses += " border border-[var(--border-color)] shadow-[var(--shadow-inset)]";
                                    }
                                }
                            }

                            // Booked style (chat history exists) overrides
                            const itemStyle: React.CSSProperties = {};
                            if (hasHistory && selection === 'none') {
                                itemStyle.fontWeight = '900';
                                itemStyle.color = 'var(--accent-color)';
                            }

                            if (single) return (
                                <button key={idx} type="button" aria-label={formatDate(date)} aria-pressed={selection === 'single'}
                                    disabled={isDateFuture} onClick={() => selectDay(date)} className={dayClasses}>
                                    {date.getDate()}
                                </button>
                            );

                            return (
                                <div
                                    key={idx}
                                    onMouseDown={() => handleDayMouseDown(date)}
                                    onMouseEnter={() => handleDayMouseEnter(date, isCurrentMonth)}
                                    onDoubleClick={(e) => handleDayDoubleClick(e)}
                                    className={dayClasses}
                                    style={itemStyle}
                                >
                                    <span>{date.getDate()}</span>
                                    {/* Optional microdot indicator for chat history */}
                                    {hasHistory && selection !== 'none' && (
                                        <span className="absolute bottom-0.5 w-1 h-1 bg-[var(--accent-contrast)] rounded-[var(--radius-full)]" />
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Footer */}
                    {props.mode !== 'single' && <div className="px-2.5 py-sm border-t border-[var(--border-color)] bg-[var(--bg-primary)] text-px-9 text-center text-[var(--text-muted)] font-bold select-none flex items-center justify-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-[var(--radius-full)] bg-[var(--accent-color)] animate-pulse flex-shrink-0" />
                        {dateRange?.from ? (
                            <span className="truncate max-w-full px-xs">
                                {formatDate(dateRange.from)}
                                {dateRange.to && !isSameDay(dateRange.from, dateRange.to) ? ` - ${formatDate(dateRange.to)}` : ''} : {props.filteredChatsCount} chats found
                            </span>
                        ) : (
                            <span>Bold dates have chat history</span>
                        )}
                    </div>}
                </motion.div>
            )}
        </AnimatePresence>
    );
}
