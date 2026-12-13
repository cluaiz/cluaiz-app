import type { ReactNode } from 'react';
import { Badge, Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Caption, Feel, Pair, RADIUS_STEPS, Sandbox } from './sandbox';

function demoFor(name: string): ReactNode {
    if (name === '--radius-sm') return <Badge tone="accent">Badge</Badge>;
    if (name === '--radius-md') return <Button>Button</Button>;
    if (name === '--radius-lg') return <Card className="px-[var(--space-lg)] py-[var(--space-md)] text-[length:var(--text-sm)]">Card</Card>;
    if (name === '--radius-xl') return <div className="flex h-14 w-28 items-center justify-center rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[length:var(--text-sm)] shadow-[var(--shadow-overlay)]">Menu</div>;
    return <ToggleSwitch active aria-label="Switch" onToggle={() => {}} />;
}

/** The main preview: every corner step on the component that uses it. */
export function ShapePreview() {
    return (
        <Sandbox className="flex flex-col gap-[var(--space-xl)]">
            <Caption name="Five corner steps" note="Each name has one fixed value. A component writes the name, never a number." />
            <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-[var(--space-lg)]">
                {RADIUS_STEPS.map(step => (
                    <div key={step.name} className="flex flex-col gap-[var(--space-md)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
                        <div className="flex h-16 items-center justify-center">{demoFor(step.name)}</div>
                        <Caption name={step.name} note={`${step.size}: ${step.use}`} />
                    </div>
                ))}
            </div>
        </Sandbox>
    );
}

/** The accent quarter circle that marks a corner's radius, drawn over the top-left corner of a box. */
function Arc({ radius, className = '' }: { radius: string; className?: string }) {
    return <span className={`absolute border-l-2 border-t-2 border-[var(--accent-color)] ${className}`} style={{ width: radius, height: radius, borderTopLeftRadius: radius }} />;
}

/**
 * One corner step made visible: the dotted box is the same box with sharp corners, the filled box is rounded with
 * the step, and the accent arc shows how far the rounding reaches. `round` uses half the box height.
 */
export function CornerMark({ name }: { name: string }) {
    const step = RADIUS_STEPS.find(item => item.name === name)!;
    const round = step.size === 'round';
    const radius = round ? '2.5rem' : `var(${name})`;
    return (
        <Sandbox className="flex flex-wrap items-center justify-center gap-[var(--space-2xl)]">
            <div className="flex flex-col gap-[var(--space-sm)]">
                <span className="font-mono text-[length:var(--text-xs)] text-[var(--accent-color)]">{name}: {step.size}</span>
                <div className={`relative ${round ? 'h-20' : 'h-28'} w-48`}>
                    <span className="absolute inset-0 border border-dashed border-[var(--text-muted)]" />
                    <span className="absolute inset-0 border border-[var(--border-color)] bg-[var(--bg-tertiary)]" style={{ borderRadius: round ? '9999px' : radius }} />
                    <Arc radius={radius} className="left-0 top-0" />
                </div>
            </div>
            <div className="flex flex-col items-center gap-[var(--space-sm)]">
                <div className="flex h-16 items-center">{demoFor(name)}</div>
                <span className="text-[length:var(--text-xs)] text-[var(--text-secondary)]">{step.use}</span>
            </div>
        </Sandbox>
    );
}

/** A label pinned next to a part of the nesting diagram. */
function Note({ className, children }: { className: string; children: ReactNode }) {
    return <span className={`absolute whitespace-nowrap font-mono text-[length:var(--text-2xs)] text-[var(--text-primary)] ${className}`}>{children}</span>;
}

const stripes = { backgroundImage: 'repeating-linear-gradient(135deg, var(--text-muted) 0 1.5px, transparent 1.5px 6px)' };

/**
 * A box inside a padded, rounded box. The padding is striped in the theme grey and measured by a bracket on the
 * right with its step name; each corner has its arc and its radius written beside it.
 */
function Nest({ outer, inner, pad, outerLabel, innerLabel, padLabel }: {
    outer: string; inner: string; pad: string; outerLabel: string; innerLabel: string; padLabel: string;
}) {
    return (
        <div className="relative mr-[10rem] mt-[var(--space-xl)]">
            <Note className="-top-[var(--space-lg)] left-0">{outerLabel}</Note>
            <div className="relative border border-[var(--border-color)] bg-[var(--bg-secondary)]" style={{ borderRadius: outer, padding: pad, ...stripes }}>
                <Arc radius={outer} className="-left-px -top-px" />
                <div className="relative h-24 w-48 bg-[var(--bg-tertiary)] px-[var(--space-lg)] pt-[var(--space-lg)]" style={{ borderRadius: inner }}>
                    <Arc radius={inner} className="left-0 top-0" />
                    <span className="block font-mono text-[length:var(--text-2xs)] leading-relaxed text-[var(--text-primary)]">{innerLabel}</span>
                </div>
                <div className="absolute left-full top-0 ml-[var(--space-xs)] flex items-center gap-[var(--space-xs)]" style={{ height: pad }}>
                    <span className="h-full w-2 border-y-2 border-r-2 border-[var(--text-muted)]" />
                    <span className="whitespace-nowrap font-mono text-[length:var(--text-2xs)] text-[var(--text-secondary)]">{padLabel}</span>
                </div>
            </div>
        </div>
    );
}

/** Way 1, outer radius first: the inner corner is the outer radius minus the padding. */
export function OuterFirst() {
    const pad = 'var(--space-sm)';
    const labels = { outerLabel: 'outer --radius-xl (1rem)  set first', padLabel: 'padding --space-sm (0.5rem)' };
    return (
        <Pair
            good={<Nest {...labels} outer="var(--radius-xl)" pad={pad} inner="calc(var(--radius-xl) - var(--space-sm))" innerLabel="inner = 1rem - 0.5rem = 0.5rem" />}
            bad={<Nest {...labels} outer="var(--radius-xl)" pad={pad} inner="var(--radius-xl)" innerLabel="inner = 1rem (padding not taken off)" />}
            goodNote="Outer --radius-xl, minus the padding --space-sm, gives the inner corner 0.5rem. The striped padding stays even all round."
            badNote="The inner box copies the outer 1rem: the striped padding swells at the corners." />
    );
}

/** Way 2, inner radius first: the outer corner is the inner radius plus the padding. */
export function InnerFirst() {
    const pad = 'var(--space-md)';
    const labels = { innerLabel: 'inner --radius-md (0.5rem)  set first', padLabel: 'padding --space-md (0.75rem)' };
    return (
        <Pair
            good={<Nest {...labels} inner="var(--radius-md)" pad={pad} outer="calc(var(--radius-md) + var(--space-md))" outerLabel="outer = 0.5rem + 0.75rem = 1.25rem" />}
            bad={<Nest {...labels} inner="var(--radius-md)" pad={pad} outer="var(--radius-md)" outerLabel="outer = 0.5rem (padding not added)" />}
            goodNote="Inner --radius-md, plus the padding --space-md, gives the outer corner 1.25rem. The striped padding stays even all round."
            badNote="The outer box copies the inner 0.5rem: the outer corner looks sharp and the padding is thin at the corners." />
    );
}

function MixedCard({ even }: { even: boolean }) {
    return (
        <div className={`flex w-56 flex-col gap-[var(--space-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)] ${even ? 'rounded-[var(--radius-lg)]' : 'rounded-[var(--radius-sm)]'}`}>
            <span className="text-[length:var(--text-sm)] font-medium">Delete chat?</span>
            <div className="flex gap-[var(--space-sm)]">
                <span className={`border border-[var(--border-color)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)] ${even ? 'rounded-[var(--radius-md)]' : 'rounded-[var(--radius-full)]'}`}>Cancel</span>
                <span className={`bg-[var(--accent-color)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)] text-[var(--accent-contrast)] ${even ? 'rounded-[var(--radius-md)]' : 'rounded-[var(--radius-xl)]'}`}>Delete</span>
            </div>
        </div>
    );
}

export function ShapeFeel() {
    return (
        <Feel>
            <Pair good={<MixedCard even />} bad={<MixedCard even={false} />}
                goodNote="Each component takes its own step: card lg, buttons md."
                badNote="Sharp card, pill button, round button: three shapes fight in one box." />
        </Feel>
    );
}
