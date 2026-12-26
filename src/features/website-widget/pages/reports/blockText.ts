import type { BadgeTone } from '@cluaiz/ui/display';
import { NotSupported } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import type { Measure, SplitId, Unit } from './measures.ts';
import { NotCounted, NotKept } from './reader.ts';

/** `38 s`, `1 min 36 s`, `2 h 5 min` */
export function durationText(ms: number): string {
    const seconds = Math.max(0, Math.round(ms / 1000)), minutes = Math.floor(seconds / 60), hours = Math.floor(minutes / 60);
    if (hours) return [`${hours.toLocaleString()} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
    return minutes ? [`${minutes} min`, seconds % 60 && `${seconds % 60} s`].filter(Boolean).join(' ') : `${seconds} s`;
}

/** A number as it is read: `1,204`, `24%`, `1 min 36 s` */
export function numberText(value: number, unit: Unit): string {
    if (unit === 'duration') return durationText(value);
    if (unit === 'percent') return value > 0 && value < 1 ? 'under 1%' : `${Math.round(value)}%`;
    return Math.round(value).toLocaleString();
}

/** Against the time before. The colour says good or bad, so it depends on what is counted; the words say up or down. */
export function compareText(value: number | null | undefined, before: number | null | undefined, { unit, good }: Pick<Measure, 'unit' | 'good'>): { text: string; tone: BadgeTone } | null {
    if (value === null || value === undefined || before === null || before === undefined || (!before && unit !== 'percent')) return null;
    const by = unit === 'percent' ? Math.round(value) - Math.round(before) : Math.round(((value - before) / before) * 100);
    if (by === 0) return { text: 'Same as before', tone: 'neutral' };
    const amount = unit === 'percent' ? `${Math.abs(by)} ${Math.abs(by) === 1 ? 'point' : 'points'}` : `${Math.abs(by).toLocaleString()}%`;
    return { text: `${by > 0 ? 'Up' : 'Down'} ${amount}`, tone: !good ? 'neutral' : (by > 0) === (good === 'more') ? 'success' : 'danger' };
}

/** These parts together are everything, so a part says how much of it, and a full bar is the whole. A chat can have two labels, so labels are not. */
const WHOLE: ReadonlySet<SplitId> = new Set(['page', 'form', 'stage', 'person', 'source', 'device', 'place', 'who', 'length', 'pages']);
export const isWhole = (split: SplitId, unit: Unit): boolean => unit === 'count' && WHOLE.has(split);

export interface Missing { text: string; /** A higher level of the website analytics has it */ level?: boolean; /** Asking again can help */ again?: boolean }
export function missingText(error: unknown): Missing {
    if (error instanceof NotKept) return { text: 'The website analytics of your widget is set to a level that does not keep this.', level: true };
    if (error instanceof NotSupported && error.method.startsWith('widgets.analytics')) return { text: 'The connected server does not count website visits yet. An update of the server brings it.' };
    if (error instanceof NotCounted && error.says) return { text: `${error.says} An update of the server brings it.` };
    if (error instanceof NotSupported || error instanceof NotCounted) return { text: 'The connected server does not count this yet. An update of the server brings it.' };
    return { text: problemText(error), again: true };
}
