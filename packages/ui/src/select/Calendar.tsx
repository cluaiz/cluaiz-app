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
 * Period mode: the first and the last day of a range in one grid: click both, or press and drag. `onDone` is called once both are known.
 * Days before `minDate` and after `maxDate` are dim and cannot be chosen.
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
    mode: 'period';
    dateRange: DateRange | undefined;
    minDate?: Date;
    maxDate: Date;
    onDateRangeChange: (range: { from: Date; to: Date }) => void;
    onDone?: (range: { from: Date; to: Date }) => void;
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
    const single = props.mode === 'single', period = props.mode === 'period';
    /** Period mode: the day that was clicked first, until the second one */
    const firstDay = useRef<Date | null>(null);
    /** Period mode: the day under the pointer while the second one is chosen */
    const [near, setNear] = useState<Date>();
    const range = props.mode === 'single' ? undefined : props.dateRange;
    const upTo = firstDay.current && near ? near < firstDay.current ? { from: near, to: firstDay.current } : { from: firstDay.current, to: near } : range;
    const dateRange: DateRange | undefined = props.mode === 'single' ? { from: props.date } : upTo;
    const selectedDay = dateRange?.from?.getTime();
    const dropdownRef = useRef<HTMLDivElement>(null);
    
    // Drag-to-select range states
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState<Date | null>(null);
    const lastMonthChangeRef = useRef<number>(0);

    // Initial calendar month/year
    const localToday = useMemo(() => new Date(), []);
    const today = props.mode === 'single' || props.mode === 'period' ? props.maxDate : localToday;
    const [viewDate, setViewDate] = useState(() => {
        return period && range?.to ? new Date(range.to) : selectedDay === undefined ? new Date() : new Date(selectedDay);
    });

    // Update viewDate if dateRange changes from outside
    useEffect(() => {
        if (selectedDay !== undefined && !period) {
            setViewDate(new Date(selectedDay));
        }
    }, [selectedDay, range, single, period]);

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
                // Dragged over more than one day: both ends are known
                if (props.mode === 'period' && !firstDay.current && range?.from && range.to) props.onDone?.({ from: range.from, to: range.to });
            }
        };

        if (isDragging) {
            window.addEventListener('mouseup', handleGlobalMouseUp);
        }
        return () => {
            window.removeEventListener('mouseup', handleGlobalMouseUp);
        };
    }, [isDragging, props, range]);

    // Boundary check during drags (hits top/bottom/left/right of popover)
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            // In period mode only the dim days of the next month turn the page: the first column lies at the edge
            if (period || !isDragging || !dropdownRef.current) return;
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
    }, [isDragging, period]);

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

    const minDate = props.mode === 'period' ? props.minDate : undefined;
    /** Before the first day that can be chosen, or after the last one */
    const isClosed = (date: Date) => isFuture(date) || Boolean(minDate && date < minDate && !isSameDay(minDate, date));
    const isPastMonthDisabled = Boolean(minDate && new Date(currentYear, currentMonth, 1) <= minDate);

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
        if (props.mode === 'single' || isClosed(dayDate)) return;
        if (props.mode === 'period') {
            setNear(undefined);
            const first = firstDay.current;
            if (first) {
                const whole = dayDate < first ? { from: dayDate, to: first } : { from: first, to: dayDate };
                firstDay.current = null;
                props.onDateRangeChange(whole);
                props.onDone?.(whole);
                return;
            }
            firstDay.current = dayDate;
        }
        setIsDragging(true);
        setDragStart(dayDate);
        props.onDateRangeChange({ from: dayDate, to: dayDate });
    };

    // MouseEnter expands range selection when holding/dragging
    const handleDayMouseEnter = (dayDate: Date, isCurrentMonth: boolean) => {
        if (period && !isDragging && firstDay.current && !isClosed(dayDate)) setNear(dayDate);
        if (props.mode === 'single' || !isDragging || !dragStart || isClosed(dayDate)) return;

        if (!isSameDay(dragStart, dayDate)) firstDay.current = null;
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
        if (props.mode !== 'single' && props.mode !== 'period') props.onDateRangeChange(undefined);
    };

    // Check if date is booked (has chat history)
    const isBooked = (date: Date) => {
        return props.mode !== 'single' && props.mode !== 'period' && props.bookedDates.some(bd => isSameDay(bd, date));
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
            role={single || period ? 'group' : undefined}
            aria-label={single ? 'Choose a date' : period ? 'Choose the first and the last day' : undefined}
            className={`ui-cal ${props.className ?? ''}`}
        >
            <div className="ui-cal-header">
                <button type="button" aria-label="Previous month" onClick={prevMonth} disabled={isPastMonthDisabled}
                    className="ui-cal-nav" style={isPastMonthDisabled ? { visibility: 'hidden' } : undefined}>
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
                    const isDateFuture = isClosed(date);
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

                    if (period) return (
                        <button key={idx} type="button" aria-label={formatDate(date)} aria-pressed={selection !== 'none'} disabled={isDateFuture}
                            onMouseDown={() => handleDayMouseDown(date)} onMouseEnter={() => handleDayMouseEnter(date, isCurrentMonth)}
                            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleDayMouseDown(date); setIsDragging(false); setDragStart(null); } }} {...dayProps}>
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

            {props.mode !== 'single' && props.mode !== 'period' && (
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
