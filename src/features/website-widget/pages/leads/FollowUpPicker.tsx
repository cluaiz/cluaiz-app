import { Button } from '@cluaiz/ui/button';
import { Calendar, Dropdown } from '@cluaiz/ui/select';
import { dayAfter } from './leadsQuery.ts';
import { followText } from './leadsText.ts';

const SOON: [string, number][] = [['Today', 0], ['Tomorrow', 1], ['In a week', 7]];

/** The day of the next follow-up: three near days with one click, any other from the calendar */
export function FollowUpPicker({ day, now, disabled, onChange }: { day: string | null; now: number; disabled: boolean; onChange: (day: string | null) => void }) {
    const known = day && !Number.isNaN(Date.parse(day)) ? new Date(`${day.slice(0, 10)}T00:00:00`) : new Date(now), last = new Date(now);
    last.setFullYear(last.getFullYear() + 2);
    return <Dropdown popupRole="dialog" trigger="field" size="sm" label="Follow-up" panelClassName="max-h-[min(25rem,var(--dd-room,100vh))]" placeholder={day ? followText(day, now).text : 'Not planned'} disabled={disabled}>
        {({ close }) => {
            const choose = (next: string | null) => { close(); if (next !== day) onChange(next); };
            return <div className="space-y-sm p-sm">
                <div className="flex flex-wrap gap-xs">{SOON.map(([label, days]) => <Button key={label} size="sm" variant="outline" onClick={() => choose(dayAfter(now, days))}>{label}</Button>)}
                    {day && <Button size="sm" variant="ghost" onClick={() => choose(null)}>Remove</Button>}</div>
                <Calendar mode="single" date={known} maxDate={last} onDateChange={date => choose(dayAfter(date.getTime(), 0))} />
            </div>;
        }}
    </Dropdown>;
}
