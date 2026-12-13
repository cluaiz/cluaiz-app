import React from 'react';

/** Small text button inside a `ComposerAttachment`, such as Steer. */
export const composerAttachmentAction =
    'flex items-center gap-xs text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0 disabled:opacity-disabled disabled:cursor-default';

/** Icon-only button inside a `ComposerAttachment`, such as edit, remove or cancel. */
export const composerAttachmentIcon =
    'text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0 flex items-center justify-center disabled:opacity-disabled';

/**
 * The card that sits on top of the chat input: a queued prompt, the message being edited, a reply target, a
 * call waiting for approval. It was `AttachedTab` in @cluaiz/ui/display; it has no selected state, so it is not
 * a tab (the one tab component is `Tabs`, FOUNDATION.md section 11) and lives here with the composer.
 * It is drawn as part of the input (owner, 2026-11-29): same background, the input's border colour, no shadow
 * of its own, and its border turns the accent together with the input's while typing (group/composer on
 * ChatInput's root). Content on the left, actions on the right after a divider, an optional part below.
 */
export function ComposerAttachment({ children, actions, below, onClick, title }: {
    children: React.ReactNode;
    actions?: React.ReactNode;
    below?: React.ReactNode;
    onClick?: () => void;
    title?: string;
}) {
    return (
        <div className="w-full rounded-t-lg bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-sm text-[var(--text-secondary)] select-none">
            <div className="flex items-center justify-between px-3.5 py-sm">
                <div
                    onClick={onClick}
                    title={title}
                    className={`flex items-center gap-sm min-w-0 flex-1 mr-md ${onClick ? 'cursor-pointer group/attachment' : ''}`}
                >
                    {children}
                </div>
                {actions && (
                    <div className="flex items-center gap-md shrink-0 border-l border-[var(--border-color)] pl-md">{actions}</div>
                )}
            </div>
            {below && <div className="px-3.5 pb-2.5">{below}</div>}
        </div>
    );
}
