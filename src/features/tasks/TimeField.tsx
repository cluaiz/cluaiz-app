import { Clock } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';

/**
 * A time of the day. The clock before it opens the list of the browser: the browser's own mark for that is black on every theme, so
 * it lies unseen over the clock. `!`: a field of the SDK is as wide as its row otherwise.
 */
export function TimeField({ label, title, value, onChange, onBlur }: { label: string; title?: string; value: string; onChange: (value: string) => void; onBlur?: () => void }) {
    return <Input sizeVariant="sm" type="time" aria-label={label} title={title} leftIcon={<Clock size={14} />} wrapperClassName="!w-36" value={value} onChange={event => onChange(event.target.value)} onBlur={onBlur}
        className="[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:left-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-8 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0" />;
}
