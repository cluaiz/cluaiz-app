import { isThemeDark, useThemeStore, type PanelStyle } from '../../../store/ui/useThemeStore';
import { islandsFrame } from '../../../core/panelStyle';
import React from 'react';
import { Check } from '../../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';

/*
 * Building blocks for Settings > Theme only. They follow the theme cards' look (rounded-[var(--radius-lg)] tiles, a
 * --text-primary border or fill for the chosen item, small semibold labels), so every part of the page reads
 * as one design. Other settings tabs keep SharedComponents; changing those would change every tab.
 *
 * Chosen items take the accent the user picked (owner, 2026-11-29): accent fill with --accent-contrast text,
 * or an accent border. They also keep a shape cue (knob position, check, thicker border), so a grey accent
 * is still readable.
 */

export function cn(...classes: (string | boolean | undefined | null)[]) {
    return classes.filter(Boolean).join(' ');
}

/** Shared frame for small controls on the right of a row (badge, buttons, zoom), so they line up */
export const CONTROL_FRAME = 'h-8 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]';

/** Rows inside one section card, split by thin lines */
export const ThemeRows = ({ children }: { children: React.ReactNode }) => (
    <div className="divide-y divide-[var(--border-color)]">{children}</div>
);

/**
 * One setting: icon tile, title and a one-line description on the left, the control on the right. Anything
 * passed as children (a slider, option tiles) sits under the text, so wide controls keep the same left edge.
 * The row has the "group" class: the animated icon set starts an icon when its closest .group is hovered.
 */
export function ThemeRow({ icon: Icon, title, description, control, children, onClick }: {
    icon: React.ComponentType<any>;
    title: string;
    description: string;
    control?: React.ReactNode;
    children?: React.ReactNode;
    /** Makes the whole row toggle a switch, like most settings apps */
    onClick?: () => void;
}) {
    return (
        <div
            onClick={onClick}
            className={cn('group px-5 max-sm:px-lg py-lg transition-colors hover:bg-[var(--text-primary)]/[0.03]', onClick && 'cursor-pointer')}
        >
            {/* Phone: the control moves under the text when both do not fit on one line */}
            <div className="flex items-center justify-between gap-lg max-sm:flex-wrap max-sm:gap-y-md">
                <div className="flex items-center gap-md min-w-0 max-sm:flex-1 max-sm:basis-40">
                    <div className="w-8 h-8 shrink-0 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                        <Icon size={16} />
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-px-13 font-semibold text-[var(--text-primary)] leading-tight">{title}</span>
                        <span className="text-xs text-[var(--text-muted)] leading-snug mt-0.5">{description}</span>
                    </div>
                </div>
                {control && <div className="shrink-0 flex items-center gap-sm max-sm:ml-auto max-sm:max-w-full" onClick={event => event.stopPropagation()}>{control}</div>}
            </div>
            {children && <div className="mt-md pl-11 max-sm:pl-0" onClick={event => event.stopPropagation()}>{children}</div>}
        </div>
    );
}

/** One switch for every on / off setting on this page: rounded track, round knob */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
    return (
        <Button variant="bare"
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={event => { event.stopPropagation(); onChange(!checked); }}
            className={cn(
                'relative w-9 h-5 shrink-0 rounded-full border transition-colors cursor-pointer',
                checked
                    ? 'bg-[var(--accent-color)] border-[var(--accent-color)]'
                    : 'bg-[var(--bg-tertiary)] border-[var(--border-color)] hover:border-[var(--text-muted)]'
            )}
        >
            <span
                className={cn(
                    'absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full shadow-[var(--shadow-sm)] transition-all',
                    checked ? 'left-[18px] bg-[var(--accent-contrast)]' : 'left-[2px] bg-[var(--text-muted)]'
                )}
            />
        </Button>
    );
}

/** Segmented control: a row of options in one frame, the chosen one filled with --text-primary */
export function Segmented<T extends string | number>({ options, value, onChange, className }: {
    options: { value: T; label: React.ReactNode; title?: string; style?: React.CSSProperties }[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
}) {
    return (
        <div role="radiogroup" className={cn('inline-flex items-center gap-0.5 p-0.5 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]', className)}>
            {options.map(option => {
                const active = option.value === value;
                return (
                    <Button variant="bare"
                        key={String(option.value)}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        title={option.title}
                        onClick={() => onChange(option.value)}
                        style={option.style}
                        className={cn(
                            'flex-1 h-7 px-md rounded-[var(--radius-md)] text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer',
                            active
                                ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                        )}
                    >
                        {option.label}
                    </Button>
                );
            })}
        </div>
    );
}

/** Current value of a slider, in the shared control frame */
export const ValueBadge = ({ children }: { children: React.ReactNode }) => (
    <span className={cn(CONTROL_FRAME, 'min-w-[3.25rem] px-sm flex items-center justify-center text-sm font-semibold tabular-nums text-[var(--text-primary)]')}>
        {children}
    </span>
);

/** Sets a slider back to 0; shown as chosen (filled) while the value already is 0 */
export function ResetChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
    return (
        <Button variant="bare"
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                CONTROL_FRAME,
                'px-md text-sm font-semibold transition-colors cursor-pointer',
                active
                    ? '!bg-[var(--accent-color)] !border-[var(--accent-color)] text-[var(--accent-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-muted)]'
            )}
        >
            {label}
        </Button>
    );
}

/**
 * A choice drawn as a small picture with its name under it, the same shape as the theme cards: a 2px
 * --text-primary border and a check mark when chosen, a lift on hover otherwise.
 */
export function OptionTile({ label, active, onClick, children }: {
    label: string; active: boolean; onClick: () => void; children: React.ReactNode;
}) {
    return (
        <Button variant="bare" type="button" onClick={onClick} aria-pressed={active} className="group/tile flex flex-col gap-sm text-left cursor-pointer">
            <div
                className={cn(
                    'relative w-full aspect-[16/9] rounded-[var(--radius-lg)] overflow-hidden bg-[var(--bg-primary)] transition-all',
                    active ? 'border-2 border-[var(--accent-color)]' : 'border border-[var(--border-color)] group-hover/tile:-translate-y-0.5 group-hover/tile:shadow-[var(--shadow-lg)]'
                )}
            >
                {children}
            </div>
            <div className="flex items-center justify-between px-0.5">
                <span className={cn('text-sm font-semibold', active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]')}>{label}</span>
                {active && <Check className="w-3.5 h-3.5 text-[var(--text-primary)]" />}
            </div>
        </Button>
    );
}

/**
 * A small picture of one panel style (Settings > Theme > Panel style), drawn in the current theme. Islands
 * shows its three cards (icon rail, sidebar panel, body) as the App draws them.
 */
export function PanelPreview({ variant }: { variant: PanelStyle }) {
    const dark = useThemeStore(state => isThemeDark(state.theme));
    const line = (width: string) => <div className="h-[3px] rounded-full bg-[var(--text-muted)]/60" style={{ width }} />;
    const rounded = variant !== 'flat';
    const islands = variant === 'islands';
    const edge = variant === 'bordered'
        ? 'rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--text-primary)_16%,transparent)]'
        : 'rounded-[var(--radius-lg)] shadow-[0_1px_4px_rgba(0,0,0,0.25)]';
    return (
        <div className={cn('absolute inset-0 flex', rounded && 'p-1.5 gap-1.5', !islands && rounded && 'bg-[var(--bg-secondary)]')}
            style={islands ? { background: islandsFrame(dark) } : undefined}>
            {islands && (
                <div className={cn('w-[9%] py-1.5 flex flex-col items-center gap-1.5 bg-[var(--bg-secondary)]', edge)}>
                    {[0, 1, 2].map(i => <div key={i} className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)]/60" />)}
                </div>
            )}
            <div className={cn(islands ? 'w-[24%]' : 'w-[28%]', 'p-1.5 flex flex-col gap-xs',
                islands ? cn('bg-[var(--bg-secondary)]', edge) : rounded ? '' : 'bg-[var(--bg-secondary)] border-r border-[var(--border-color)]')}>
                {line('80%')}{line('60%')}{line('70%')}
            </div>
            <div className={cn('flex-1 p-sm flex flex-col gap-xs bg-[var(--bg-primary)]', rounded && edge)}>
                {line('70%')}{line('50%')}
                <div className="mt-auto h-2.5 rounded-sm bg-[var(--bg-secondary)] border border-[var(--border-color)]" />
            </div>
        </div>
    );
}

/**
 * A few lines of code in highlight.js classes. The chosen code colour set is a global <style> that
 * ThemeProvider writes, so this sample shows exactly what chat answers will use.
 */
export const CodeSample = () => (
    <pre className="hljs rounded-[var(--radius-lg)] border border-[var(--border-color)] !bg-[var(--code-bg)] !text-[var(--code-fg)] !px-md !py-sm text-xs leading-relaxed font-mono overflow-hidden select-none">
        <code>
            <span className="hljs-comment">{'// sample'}</span>{'\n'}
            <span className="hljs-keyword">const</span> <span className="hljs-variable">total</span> = <span className="hljs-title function_">sum</span>(<span className="hljs-number">2</span>, <span className="hljs-number">40</span>);{'\n'}
            <span className="hljs-built_in">console</span>.<span className="hljs-title function_">log</span>(<span className="hljs-string">'total'</span>, total);
        </code>
    </pre>
);
