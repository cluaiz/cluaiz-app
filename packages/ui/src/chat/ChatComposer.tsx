import React from 'react';
import { ComposerFrame, type ComposerFrameProps } from './ComposerFrame';

export interface ChatComposerProps extends Omit<ComposerFrameProps, 'children'> {
    /** The cards on top of the box (ChatComposerTabs: approvals, edit, reply, queued prompts). */
    tabs?: React.ReactNode;
    /** The inside of the box (ChatComposerContent). */
    children: React.ReactNode;
}

/**
 * The whole chat composer as the App draws it: the outer strip (group/composer, so the cards and the box light up
 * together while typing), the cards on top and the ComposerFrame box. The App's ChatInput and ChatWindowComposer
 * both render this, so the SDK window and the App have one composer.
 */
export function ChatComposer({ tabs, children, floating, ...frame }: ChatComposerProps) {
    return <div data-composer-root className={`group/composer w-full min-w-0 max-w-full @max-[300px]/chat:p-0.5 p-xs pb-0 flex-shrink-0 z-sticky relative ${floating ? 'bg-transparent' : 'bg-[var(--bg-primary)] has-[[data-call-stage=moving],[data-call-stage=large]]:bg-transparent'}`}>
        {tabs}
        <ComposerFrame floating={floating} {...frame}>{children}</ComposerFrame>
    </div>;
}
