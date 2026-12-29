/** Days as the Engine writes them, "2026-12-29", in the time of this computer. Only the calendar's grid and words are made here: when a repeating task falls is the Engine's answer. */
const two = (value: number) => String(value).padStart(2, '0');

export const dayOf = (at: Date | number | string): string => {
    const date = new Date(at);
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};
export const dateOf = (day: string): Date => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
export const addDays = (day: string, count: number): string => {
    const date = dateOf(day);
    date.setDate(date.getDate() + count);
    return dayOf(date);
};
/** "11:00" of a moment */
export const clockOf = (at: string): string => { const date = new Date(at); return `${two(date.getHours())}:${two(date.getMinutes())}`; };
export const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const timeOf = (minutes: number): string => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;

/** "11:00" as this computer writes a time */
export const timeWords = (time: string): string => {
    const [hours, minutes] = time.split(':').map(Number);
    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

/** "Today", "Tomorrow", "Yesterday", "Tuesday" within the next six days, else "Tue 29 Dec", with the year when it is another one */
export function dayWords(day: string, today: string): string {
    if (day === today) return 'Today';
    if (day === addDays(today, 1)) return 'Tomorrow';
    if (day === addDays(today, -1)) return 'Yesterday';
    const date = dateOf(day);
    if (day > today && day < addDays(today, 7)) return date.toLocaleDateString([], { weekday: 'long' });
    return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) });
}
/** "Mon", "Mon and Thu", "Mon, Tue and Thu" */
export const joined = (words: string[]): string => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
export const longDay = (day: string): string => dateOf(day).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
