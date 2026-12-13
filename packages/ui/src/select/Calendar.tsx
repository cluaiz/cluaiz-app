import { useState, useEffect, useMemo, useRef } from 'react';
import { Icons as AnimatedIcons } from '../icon/animated';
const { ChevronLeft, ChevronRight } = AnimatedIcons;

export interface DateRange {
    from: Date | undefined;
    to?: Date | undefined;
}

/**
 * A month grid. It is content, not a popup: put it inside a Dropdown (`<Dropdown trigger={...} popupRole="dialog">
 * {({ close }) => <Calendar ... />}</Dropdown>`) so it opens in the same panel as every other dropdown.
 * Range mode: press a day and drag to pick a range; a double click clears it; bold days are `bookedDates`.
 * Single mode: a click picks one day, never after `maxDate`.
 */
export type CalendarProps = {
    className?: string;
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

export function Calendar(props: CalendarProps) {
    const single = props.mode === 'single';
    const range = single ? undefined : props.dateRange;
    const dateRange = single ? { from: props.date } : range;
    const selectedDay = dateRange?.from?.getTime();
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
        if (selectedDay !== undefined) {
            setViewDate(new Date(selectedDay));
        }
    }, [selectedDay, range, single]);

    const selectDay = (date: Date) => {
        if (props.mode !== 'single') return;
        props.onDateChange(date);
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
        <div
            ref={dropdownRef}
            role={single ? 'group' : undefined}
            aria-label={single ? 'Choose a date' : undefined}
            className={`ui-cal ${props.className ?? ''}`}
        >
            <div className="ui-cal-header">
                <button type="button" aria-label="Previous month" onClick={prevMonth} className="ui-cal-nav">
                    <ChevronLeft size={14} />
                </button>
                <span className="ui-cal-title">{monthNames[currentMonth]} {currentYear}</span>
                {/* Hidden, not removed, so the month name stays centred when the next month is not allowed. */}
                <button type="button" aria-label="Next month" onClick={nextMonth} disabled={isFutureMonthDisabled}
                    aria-hidden={isFutureMonthDisabled || undefined} tabIndex={isFutureMonthDisabled ? -1 : undefined}
                    className="ui-cal-nav" style={isFutureMonthDisabled ? { visibility: 'hidden' } : undefined}>
                    <ChevronRight size={14} />
                </button>
            </div>

            <div className="ui-cal-grid ui-cal-weekdays" aria-hidden="true">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <span key={d}>{d}</span>)}
            </div>

            <div className="ui-cal-grid">
                {gridDays.map(({ date, isCurrentMonth }, idx) => {
                    const selection = getSelectionState(date);
                    const hasHistory = isBooked(date);
                    const isToday = isSameDay(today, date);
                    const isDateFuture = isFuture(date);
                    const dayProps = {
                        className: 'ui-cal-day',
                        'data-selection': selection === 'none' ? undefined : selection,
                        'data-outside': isCurrentMonth ? undefined : '',
                        'data-today': isToday ? '' : undefined,
                        'data-booked': hasHistory ? '' : undefined,
                        'data-future': isDateFuture ? '' : undefined,
                    };

                    if (single) return (
                        <button key={idx} type="button" aria-label={formatDate(date)} aria-pressed={selection === 'single'}
                            disabled={isDateFuture} onClick={() => selectDay(date)} {...dayProps}>
                            {date.getDate()}
                        </button>
                    );

                    return (
                        <div
                            key={idx}
                            onMouseDown={() => handleDayMouseDown(date)}
                            onMouseEnter={() => handleDayMouseEnter(date, isCurrentMonth)}
                            onDoubleClick={(e) => handleDayDoubleClick(e)}
                            {...dayProps}
                        >
                            <span>{date.getDate()}</span>
                            {hasHistory && selection !== 'none' && <span className="ui-cal-dot" />}
                        </div>
                    );
                })}
            </div>

            {props.mode !== 'single' && (
                <div className="ui-cal-footer">
                    <span className="ui-cal-footer-dot" />
                    {dateRange?.from ? (
                        <span className="truncate">
                            {formatDate(dateRange.from)}
                            {dateRange.to && !isSameDay(dateRange.from, dateRange.to) ? ` - ${formatDate(dateRange.to)}` : ''}: {props.filteredChatsCount} chats found
                        </span>
                    ) : (
                        <span className="truncate">Bold dates have chat history</span>
                    )}
                </div>
            )}
        </div>
    );
}
