/** Minutes before a task that a reminder can be sent; an own number is typed */
export const REMIND_CHOICES = [0, 5, 10, 30, 60, 1440];

/** "10 minutes", "1 hour", "2 days" */
export function spanWords(minutes: number): string {
    const [value, word] = minutes % 1440 === 0 ? [minutes / 1440, 'day'] : minutes % 60 === 0 ? [minutes / 60, 'hour'] : [minutes, 'minute'];
    return `${value} ${word}${value === 1 ? '' : 's'}`;
}
export const beforeWords = (minutes: number): string => minutes === 0 ? 'At the time' : `${spanWords(minutes)} before`;
/** null: the default of the settings; none: no reminder */
export const remindWords = (remind: number[] | null | undefined): string => !remind ? 'Reminder as in Settings' : remind.length === 0 ? 'No reminder' : remind.length === 1 ? beforeWords(remind[0]) : `${remind.length} reminders`;
