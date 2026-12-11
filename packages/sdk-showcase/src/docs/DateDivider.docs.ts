import { createElement as h, useState } from 'react';
import { DateDivider } from '../../../sdk/src/ui/display/DateDivider';
import type { DateRange } from '../../../sdk/src/ui/select/CalendarDropdown';
import type { ComponentDoc } from '../types';

function Demo() {
    const [range, setRange] = useState<DateRange | undefined>();
    return h('div', { style: { width: 360, position: 'relative' } },
        h(DateDivider, { date: new Date(), dateRange: range, onDateRangeChange: setRange }));
}

const doc: ComponentDoc = {
    id: 'date-divider',
    title: 'DateDivider',
    group: 'Display',
    description: 'A sticky day label between chat messages ("Today", "Yesterday" or the date). Clicking it opens a calendar to filter messages by a date range.',
    importLine: "import { DateDivider } from '@cluaiz/sdk';",
    props: [
        { name: 'date', type: 'Date', description: 'Required. The day shown.' },
        { name: 'dateRange', type: '{ from: Date | undefined; to?: Date }', description: 'Active filter; replaces the label when set.' },
        { name: 'onDateRangeChange', type: '(range: DateRange | undefined) => void', description: 'Called when a range is picked or cleared.' },
        { name: 'bookedDates', type: 'Date[]', description: 'Days marked in the calendar (days with messages).' },
        { name: 'filteredMessagesCount', type: 'number', description: 'Matching message count, passed to the calendar.' },
    ],
    examples: [
        {
            title: 'With filter',
            code: 'const [range, setRange] = useState<DateRange | undefined>();\n<DateDivider date={new Date()} dateRange={range} onDateRangeChange={setRange} />',
            render: () => h(Demo),
        },
    ],
};

export default doc;
