import { createElement as h, useRef, useState } from 'react';
import { CalendarDropdown, type DateRange } from '../../../sdk/src/ui/select/CalendarDropdown';
import { Button } from '@cluaiz/ui/button';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const fields: ControlField[] = [
    { name: 'mode', kind: 'select', options: ['range', 'single'], default: 'range' },
    { name: 'align', kind: 'select', options: ['left', 'center', 'right'], default: 'left' },
];

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const BOOKED = [daysAgo(1), daysAgo(3), daysAgo(8)];

function Demo({ values = {} }: { values?: ControlValues }) {
    const [open, setOpen] = useState(false);
    const [range, setRange] = useState<DateRange | undefined>();
    const [date, setDate] = useState(() => new Date());
    const triggerRef = useRef<HTMLButtonElement>(null);
    const align = (values.align as 'left' | 'center' | 'right') ?? 'left';
    const base = { isOpen: open, onClose: () => setOpen(false), triggerRef, align };
    const label = values.mode === 'single' ? date.toDateString()
        : range?.from ? `${range.from.toDateString()}${range.to ? ` to ${range.to.toDateString()}` : ''}` : 'Pick dates';
    return h('div', { className: 'w-72 min-h-[20rem]' }, h('div', { className: 'relative' },
        h(Button, { ref: triggerRef, variant: 'outline', size: 'sm', onClick: () => setOpen(!open) }, label),
        values.mode === 'single'
            ? h(CalendarDropdown, { ...base, mode: 'single', date, maxDate: new Date(), onDateChange: setDate })
            : h(CalendarDropdown, { ...base, dateRange: range, onDateRangeChange: setRange, bookedDates: BOOKED, filteredChatsCount: 3 })));
}

const RANGE_CODE = (align: string) => `const [open, setOpen] = useState(false);
const [range, setRange] = useState<DateRange | undefined>();
const triggerRef = useRef<HTMLButtonElement>(null);
<div className="relative">
    <Button ref={triggerRef} variant="outline" size="sm" onClick={() => setOpen(!open)}>Pick dates</Button>
    <CalendarDropdown isOpen={open} onClose={() => setOpen(false)} triggerRef={triggerRef} align="${align}"
        dateRange={range} onDateRangeChange={setRange} bookedDates={chatDays} filteredChatsCount={matches.length} />
</div>`;

const SINGLE_CODE = (align: string) => `const [open, setOpen] = useState(false);
const [date, setDate] = useState(() => new Date());
const triggerRef = useRef<HTMLButtonElement>(null);
<div className="relative">
    <Button ref={triggerRef} variant="outline" size="sm" onClick={() => setOpen(!open)}>{date.toDateString()}</Button>
    <CalendarDropdown mode="single" isOpen={open} onClose={() => setOpen(false)} triggerRef={triggerRef} align="${align}"
        date={date} maxDate={new Date()} onDateChange={setDate} />
</div>`;

const doc: ComponentDoc = {
    id: 'calendar-dropdown',
    title: 'CalendarDropdown',
    group: 'Inputs',
    description: 'A month calendar under a trigger. Range mode picks a span by click or drag, marks days that have data and shows a match count; single mode picks one day up to maxDate.',
    importLine: "import { CalendarDropdown } from '@cluaiz/sdk';",
    props: [
        { name: 'isOpen', type: 'boolean', description: 'Required. Shows the calendar.' },
        { name: 'onClose', type: '() => void', description: 'Required. A click outside, or a pick in single mode.' },
        { name: 'align', type: "'left' | 'center' | 'right'", default: "'right'", description: 'Place under the trigger. The parent needs position: relative.' },
        { name: 'triggerRef', type: 'RefObject<HTMLElement>', description: 'A click on the trigger does not count as outside.' },
        { name: 'mode', type: "'range' | 'single'", default: "'range'", description: 'Which set of props below applies.' },
        { name: 'dateRange (range)', type: '{ from?: Date; to?: Date } | undefined', description: 'Required in range mode. The picked span.' },
        { name: 'onDateRangeChange (range)', type: '(range: DateRange | undefined) => void', description: 'Required in range mode.' },
        { name: 'bookedDates (range)', type: 'Date[]', description: 'Required in range mode. Days drawn bold, for example days with chats.' },
        { name: 'filteredChatsCount (range)', type: 'number', description: 'Required in range mode. Count shown in the footer.' },
        { name: 'date (single)', type: 'Date', description: 'Required in single mode. The picked day.' },
        { name: 'maxDate (single)', type: 'Date', description: 'Required in single mode. Last day that can be picked.' },
        { name: 'onDateChange (single)', type: '(date: Date) => void', description: 'Required in single mode.' },
    ],
    examples: [
        { title: 'Range', code: RANGE_CODE('left'), render: () => h(Demo) },
        { title: 'Single day', code: SINGLE_CODE('left'), render: () => h(Demo, { values: { mode: 'single' } }) },
    ],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => (values.mode === 'single' ? SINGLE_CODE : RANGE_CODE)(String(values.align)),
    },
};

export default doc;
