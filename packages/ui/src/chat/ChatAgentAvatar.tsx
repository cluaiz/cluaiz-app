import React from 'react';
import { AlertCircle, Check, ShieldAlert, Square } from '../icon/lucide';
import { useReducedMotion } from '../motion/useReducedMotion';
import { pickPicture, pictureOf } from './agentPictures';
import type { ChatJobStatus } from './ChatJobCards';

/** Agent name to the number of its picture, in the order in which the agents came. */
export type ChatPictures = Record<string, number>;
/** `give` can run while React draws, so what is new is saved by `keep`, after it. */
const Pictures = React.createContext<{ give(name: string): number; keep(): void } | null>(null);

export interface ChatAgentPicturesProps {
    /** The chat. Another one starts with its own pictures. */
    id: string;
    /** The pictures that were given before, so an agent keeps its own after a reload. */
    saved?(id: string): ChatPictures | undefined;
    onSave?(id: string, pictures: ChatPictures): void;
    children: React.ReactNode;
}

/** Around a chat and its agent profile: each agent in it gets a face that no other one has, as long as there are free ones. */
export function ChatAgentPictures({ id, saved, onSave, children }: ChatAgentPicturesProps) {
    const save = React.useRef(onSave);
    save.current = onSave;
    const book = React.useMemo(() => {
        const pictures: ChatPictures = { ...saved?.(id) };
        let fresh = false;
        return {
            give(name: string) {
                if (!Object.prototype.hasOwnProperty.call(pictures, name)) { pictures[name] = pickPicture(name, Object.values(pictures)); fresh = true; }
                return pictures[name];
            },
            keep() { if (fresh) { fresh = false; save.current?.(id, { ...pictures }); } },
        };
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
    return <Pictures.Provider value={book}>{children}</Pictures.Provider>;
}

const SIZE = { '2xs': 'w-[1.125rem] h-[1.125rem]', xs: 'w-6 h-6', sm: 'w-8 h-8', md: 'w-10 h-10', lg: 'w-16 h-16' };
const BADGE = {
    waiting: [ShieldAlert, 'bg-[var(--status-warning)]'], done: [Check, 'bg-[var(--status-success)]'],
    failed: [AlertCircle, 'bg-[var(--status-error)]'], stopped: [Square, 'bg-[var(--text-secondary)]'],
} as const;

const TOPS = [<><path d="M12 7V4.5" /><circle cx="12" cy="3.8" r="1.2" fill="currentColor" /></>, <path d="M8 7L6.5 4.5M16 7l1.5-2.5" />, <path d="M9 6.5q3-3 6 0" />, null];
const HEADS = [<rect x="5.5" y="7" width="13" height="11" rx="4" />, <circle cx="12" cy="12.5" r="6.3" />, <path d="M6 10.5a6 6 0 0 1 12 0V16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" />, <rect x="6" y="6.8" width="12" height="11.4" rx="2" />];
const EYES = [<><circle cx="9.6" cy="12" r="1.3" /><circle cx="14.4" cy="12" r="1.3" /></>, <><rect x="8.5" y="10.8" width="2.2" height="2.6" rx="0.7" /><rect x="13.3" y="10.8" width="2.2" height="2.6" rx="0.7" /></>, <rect x="8" y="10.8" width="8" height="2.4" rx="1.2" />];
const MOUTHS = [<path d="M10 15.2q2 1.5 4 0" />, <path d="M10.3 15.5h3.4" />, <path d="M10.6 15.3q1.4 1 2.8 0" />];

/**
 * The picture of an agent: a small face made from its name, the same for the same name in every place of a chat
 * (ChatAgentPictures). With `status` a ring turns around it while it works, and a sign in the corner says how it stands.
 * `quiet`, for faces in a row or beside a word that says the state: nothing covers the face, and the ring turns slowly on its edge, in the light colour of the face, which is seen in each theme.
 * `over` is a short text on the face, such as "+2": the face lies a little blurred under a layer of its own dark colour, a bit stronger behind the text, so the text is clear on each face in each theme.
 */
export function ChatAgentAvatar({ name, status, size = 'sm', quiet = false, over }: { name: string; status?: ChatJobStatus; size?: keyof typeof SIZE; quiet?: boolean; over?: string }) {
    const reduce = useReducedMotion(), book = React.useContext(Pictures), picture = book ? book.give(name) : pickPicture(name), { hue, head, top, eyes, mouth } = pictureOf(picture);
    React.useEffect(() => book?.keep(), [book, name]);
    const light = `oklch(0.8 0.11 ${hue})`, dark = `oklch(0.33 0.06 ${hue})`, badge = !quiet && status && status !== 'working' ? BADGE[status] : null, Icon = badge?.[0];
    return <span data-agent-avatar={name} data-picture={picture} aria-hidden="true" className={`relative inline-flex shrink-0 rounded-full select-none ${SIZE[size]} ${over ? 'overflow-hidden' : ''}`} style={over ? { background: dark } : undefined}>
        <svg viewBox="0 0 24 24" className={`w-full h-full rounded-full ${over ? 'opacity-70 blur-[0.6px]' : ''}`} style={{ background: dark, color: light }} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            {TOPS[top]}<g fill="currentColor" stroke="none">{HEADS[head]}</g><g fill={dark} stroke="none">{EYES[eyes]}</g><g stroke={dark}>{MOUTHS[mouth]}</g>
        </svg>
        {status === 'working' && <svg viewBox="0 0 40 40" className={`absolute inset-0 w-full h-full ${quiet ? '' : 'scale-110 text-[var(--accent-color)]'} ${reduce ? '' : quiet ? 'animate-[spin_3s_linear_infinite]' : 'animate-spin'}`} style={quiet ? { color: light } : undefined}>
            <circle cx="20" cy="20" r="18.8" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.2" />
            <circle cx="20" cy="20" r="18.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="34 100" /></svg>}
        {over && <span className="absolute inset-0 flex items-center justify-center text-2xs font-bold tabular-nums tracking-tight" style={{ color: `oklch(0.98 0.01 ${hue})`, background: `radial-gradient(90% 34% at 50% 50%, color-mix(in srgb, ${dark} 40%, transparent) 62%, transparent)` }}>{over}</span>}
        {badge && Icon && <span key={status} className={`animate-pop absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full ring-2 ring-[var(--bg-secondary)] text-[var(--bg-primary)] ${size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} ${badge[1]}`}>
            <Icon className={`${size === 'lg' ? 'w-3 h-3' : 'w-2.5 h-2.5'} ${status === 'stopped' ? 'fill-current scale-75' : ''}`} strokeWidth={3} /></span>}
    </span>;
}
