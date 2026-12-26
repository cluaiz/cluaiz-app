import React from 'react';
import { Avatar } from '../display/Avatar';
import { Button } from '../button';

export interface ChatPersonLabelProps {
    /** What the person is called: a name, a number, "Visitor 4F2A". */
    title: string;
    /** `title` is a real name: its letter stands in the picture. */
    named?: boolean;
    picture?: string;
    online?: boolean;
    /** One line under the name: "Online, on /pricing". */
    note?: React.ReactNode;
    /** `sm`: in the bar of a chat. `lg`: in the middle, on top of a details pane. Default sm. */
    size?: 'sm' | 'lg';
    /** The label becomes a button, for example to open the details. */
    onClick?(): void;
    /** What the button does, for screen readers and the tooltip. */
    clickLabel?: string;
    /** With `onClick`: the details are open. */
    expanded?: boolean;
}

/** Who the other person of a chat is. */
export function ChatPersonLabel({ title, named, picture, online, note, size = 'sm', onClick, clickLabel, expanded }: ChatPersonLabelProps) {
    const large = size === 'lg';
    const inside = <>
        <Avatar name={named ? title : undefined} picture={picture} online={online} size={large ? 'lg' : 'sm'} />
        <span className="flex min-w-0 max-w-full flex-col">
            <span dir="auto" className={`font-semibold text-[var(--text-primary)] ${large ? 'break-words text-lg' : 'truncate text-base leading-normal'}`}>{title}</span>
            {note && <span className={`text-[var(--text-secondary)] ${large ? 'text-sm' : 'truncate text-xs leading-tight'}`}>{note}</span>}
        </span>
    </>;
    const look = large ? 'flex w-full flex-col items-center gap-sm text-center' : 'flex min-w-0 items-center gap-sm text-left';
    return onClick ? <Button variant="bare" type="button" onClick={onClick} title={clickLabel} aria-expanded={expanded} className={`state-layer cursor-pointer rounded-[var(--radius-md)] px-xs py-0.5 ${look}`}>{inside}</Button>
        : <span className={look}>{inside}</span>;
}
