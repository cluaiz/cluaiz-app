import React from 'react';
import { Ghost } from '../icon/lucide';

export interface AvatarProps {
    /** The first letter stands in the circle. Without a letter (a phone number, nobody known) it is the sign of an unknown person. */
    name?: string;
    /** Address of a picture. One that does not load gives way to the letter. */
    picture?: string;
    /** A dot at the lower right: this person is here now. */
    online?: boolean;
    size?: keyof typeof SIZE;
    /** `accent`: the one person a page is about. Default: neutral. */
    tone?: 'neutral' | 'accent';
    className?: string;
}

const SIZE = { '2xs': ['1.125rem', 'text-2xs'], xs: ['1.5rem', 'text-xs'], sm: ['2rem', 'text-sm'], md: ['2.25rem', 'text-base'], lg: ['4rem', 'text-2xl'], xl: ['5.5rem', 'text-4xl'] } as const;
/** The first letter with its signs; in Indian scripts a joined first sound stays whole. */
const letterOf = (name = '') => name.match(/\p{L}(?:[\u094D\u09CD\u0ACD]\p{L}|\p{M})*/u)?.[0].toLocaleUpperCase();
/** The gap around the dot is cut out, so it has the colour of whatever lies behind. */
const DOT_CUT = 'radial-gradient(circle at 86% 86%, transparent 21%, #000 22.5%)';

/** A person: a picture, else the first letter of the name, else the sign of an unknown person. The name is not read out, because it stands beside it. An agent of a chat has ChatAgentAvatar. */
export function Avatar({ name, picture, online = false, size = 'md', tone = 'neutral', className = '' }: AvatarProps) {
    const [broken, setBroken] = React.useState<string>(), letter = letterOf(name), [side, text] = SIZE[size];
    return <span data-avatar className={`relative inline-flex shrink-0 select-none ${className}`} style={{ width: side, height: side }}>
        <span aria-hidden="true" className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full font-semibold leading-none ${tone === 'accent' ? 'bg-[var(--accent-color)] text-[var(--accent-contrast,var(--bg-primary))]' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'} ${text}`} style={online ? { maskImage: DOT_CUT } : undefined}>
            {picture && picture !== broken ? <img src={picture} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setBroken(picture)} />
                : letter ?? <Ghost className="h-[45%] w-[45%]" />}
        </span>
        {online && <><span aria-hidden="true" className="absolute h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--status-success)]" style={{ left: '86%', top: '86%' }} /><span className="sr-only">Online</span></>}
    </span>;
}
