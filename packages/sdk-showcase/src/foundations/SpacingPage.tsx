import type { CSSProperties, ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox, SPACE_STEPS } from './sandbox';

/** Stripes in a theme colour, used as is: how the overlay marks padding (accent) and gaps (muted text). */
const stripes = (color: string): CSSProperties => ({ backgroundImage: `repeating-linear-gradient(135deg, var(${color}) 0 1.5px, transparent 1.5px 6px)` });

const sizeOf = (name: string) => SPACE_STEPS.find(step => step.name === name)?.size ?? '';
export const labelOf = (name: string) => `${name} (${sizeOf(name)})`;

/** A legend chip: a striped square, the variable and what it marks. */
function Key({ color, label }: { color: string; label: string }) {
    return (
        <span className="flex items-center gap-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--text-secondary)]">
            <span className="h-4 w-4 rounded-[var(--radius-sm)] border border-[var(--border-color)]" style={stripes(color)} />
            {label}
        </span>
    );
}

/**
 * A card drawn the way browser devtools inspect a box: the padding is striped in the accent, the gaps between
 * the children in muted text. Children keep the card colour, so only the space shows stripes.
 */
export function Inspected({ padding, gap, overlay = true, children }: { padding: string; gap: string; overlay?: boolean; children: ReactNode[] }) {
    return (
        <div className="w-full max-w-sm overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] transition-[padding] duration-normal"
            style={{ padding: `var(${padding})`, ...(overlay ? stripes('--accent-color') : {}) }}>
            <div className="flex flex-col transition-[gap] duration-normal" style={{ gap: `var(${gap})`, ...(overlay ? stripes('--text-muted') : {}) }}>
                {children.map((child, i) => <div key={i} className="bg-[var(--bg-secondary)]">{child}</div>)}
            </div>
        </div>
    );
}

/** The content of the inspected card: a small settings card. */
export const CARD_CONTENT = [
    <span key="t" className="block text-[length:var(--text-lg)] font-semibold">Chat memory</span>,
    <span key="b" className="block text-[length:var(--text-base)] text-[var(--text-secondary)]">Keep a short summary of each chat.</span>,
    <div key="a" className="flex gap-[var(--space-sm)]"><Button size="sm">Turn on</Button><Button size="sm" variant="outline">Later</Button></div>,
];

/** The main preview: the steps at real size, then one card with its space made visible. */
export function SpacingPreview({ padding, gap, overlay }: { padding: string; gap: string; overlay: boolean }) {
    return (
        <Sandbox className="flex flex-col gap-[var(--space-xl)]">
            <div className="flex flex-col gap-[var(--space-sm)]">
                <Caption name="Six spacing steps" note="Each name has one fixed value. A screen writes the name, never a number." />
                <div className="flex flex-col gap-[var(--space-xs)]">
                    {SPACE_STEPS.map(step => (
                        <div key={step.name} className="flex items-center gap-[var(--space-md)]">
                            <code className="w-24 shrink-0 font-mono text-[length:var(--text-xs)] text-[var(--text-primary)]">{step.name}</code>
                            <span className="w-16 shrink-0 font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">{step.size}</span>
                            <span className="h-3 rounded-[var(--radius-sm)] transition-[width] duration-normal"
                                style={{ width: `calc(var(${step.name}) * 4)`, ...(step.name === padding ? { background: 'var(--accent-color)' } : step.name === gap ? stripes('--text-muted') : { background: 'var(--bg-tertiary)' }) }} />
                            <span className="hidden text-[length:var(--text-xs)] text-[var(--text-secondary)] md:block">{step.use}</span>
                        </div>
                    ))}
                    <span className="pt-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--text-muted)]">Bars are drawn four times longer than the step, so the small steps can be seen.</span>
                </div>
            </div>
            <div className="h-px bg-[var(--border-color)]" />
            <div className="flex flex-wrap items-center gap-[var(--space-xl)]">
                <Inspected padding={padding} gap={gap} overlay={overlay}>{CARD_CONTENT}</Inspected>
                <div className="flex flex-col gap-[var(--space-md)]">
                    <Key color="--accent-color" label={`padding: ${labelOf(padding)}`} />
                    <Key color="--text-muted" label={`gap: ${labelOf(gap)}`} />
                    <span className="max-w-xs text-[length:var(--text-sm)] text-[var(--text-muted)]">Change Padding or Gap: the stripes grow or shrink and the card follows.</span>
                </div>
            </div>
        </Sandbox>
    );
}

/** Example: one card at three densities, overlay on. */
export function DensityExample() {
    const rows: [string, string, string][] = [['Tight', '--space-sm', '--space-xs'], ['Right', '--space-lg', '--space-sm'], ['Loose', '--space-xl', '--space-lg']];
    return (
        <Sandbox className="grid gap-[var(--space-xl)] md:grid-cols-3">
            {rows.map(([name, padding, gap]) => (
                <div key={name} className="flex flex-col gap-[var(--space-sm)]">
                    <Inspected padding={padding} gap={gap}>{CARD_CONTENT}</Inspected>
                    <Caption name={name} note={`padding ${padding}, gap ${gap}`} />
                </div>
            ))}
        </Sandbox>
    );
}

/**
 * One step on the thing it is made for, with only that step striped in the accent: padding around the content
 * or the gap between the children. Children keep their own fill so only the space shows stripes.
 */
function Striped({ pad, gap, row, fill = 'bg-[var(--bg-secondary)]', className = '', children }: {
    pad?: string; gap?: string; row?: boolean; fill?: string; className?: string; children: ReactNode;
}) {
    return (
        <div className={`border border-[var(--border-color)] ${fill} ${className}`} style={pad ? { padding: `var(${pad})`, ...stripes('--accent-color') } : undefined}>
            <div className={`flex ${row ? 'flex-row items-center' : 'flex-col'}`} style={gap ? { gap: `var(${gap})`, ...stripes('--accent-color') } : undefined}>
                {(Array.isArray(children) ? children : [children]).map((child, i) => <div key={i} className={fill}>{child}</div>)}
            </div>
        </div>
    );
}

const Dot = () => <span className="block h-3 w-3 rounded-[var(--radius-full)] bg-[var(--accent-color)]" />;
const Box = ({ w = 'w-48' }: { w?: string }) => <span className={`block h-[var(--control-h-sm)] ${w} rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)]`} />;

/** What each step is shown on, in the same order as SPACE_STEPS. */
const STEP_DEMOS: Record<string, () => ReactNode> = {
    '--space-xs': () => <Striped pad="--space-xs" className="rounded-[var(--radius-sm)]"><span className="text-[length:var(--text-2xs)] font-semibold">BADGE</span></Striped>,
    '--space-sm': () => <Striped gap="--space-sm" row className="rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)]"><Dot /><span className="text-[length:var(--text-sm)]">Projects</span></Striped>,
    '--space-md': () => <Striped gap="--space-md" className="rounded-[var(--radius-lg)] p-[var(--space-lg)]"><Box /><Box /><Box /></Striped>,
    '--space-lg': () => <Striped pad="--space-lg" className="w-64 rounded-[var(--radius-lg)]"><span className="text-[length:var(--text-lg)] font-semibold">Chat memory</span><span className="text-[length:var(--text-base)] text-[var(--text-secondary)]">Keep a short summary.</span></Striped>,
    '--space-xl': () => <Striped pad="--space-xl" className="w-72 rounded-[var(--radius-xl)] shadow-[var(--shadow-overlay)]"><span className="text-[length:var(--text-xl)] font-semibold">Delete chat?</span><span className="text-[length:var(--text-base)] text-[var(--text-secondary)]">This cannot be undone.</span></Striped>,
    '--space-2xl': () => <Striped pad="--space-2xl" fill="bg-[var(--bg-primary)]" className="w-80 rounded-[var(--radius-md)]"><span className="text-[length:var(--text-xl)] font-semibold">No chats yet</span><span className="text-[length:var(--text-base)] text-[var(--text-secondary)]">Start one from the box below.</span></Striped>,
};

/** One spacing step in a sandbox: the striped demo plus its name and value. */
export function SpaceStep({ name }: { name: string }) {
    const step = SPACE_STEPS.find(item => item.name === name)!;
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            {STEP_DEMOS[name]()}
            <Key color="--accent-color" label={`${name}: ${step.size}`} />
        </Sandbox>
    );
}

function Field({ label }: { label: string }) {
    return (
        <>
            <span className="text-[length:var(--text-sm)] text-[var(--text-secondary)]">{label}</span>
            <div className="h-[var(--control-h-sm)] w-56 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />
        </>
    );
}

/** Two fields. `inner` = label to its own field, `outer` = between the two fields. */
function Form({ inner, outer }: { inner: string; outer: string }) {
    return (
        <div className="flex flex-col" style={{ gap: `var(${outer})` }}>
            <div className="flex flex-col" style={{ gap: `var(${inner})` }}><Field label="Name" /></div>
            <div className="flex flex-col" style={{ gap: `var(${inner})` }}><Field label="Email" /></div>
        </div>
    );
}

function Cards({ padding, gap }: { padding: string; gap: string }) {
    return (
        <div className="flex flex-col" style={{ gap: `var(${gap})` }}>
            {['Chat history', 'Memory'].map(title => (
                <div key={title} className="w-56 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" style={{ padding: `var(${padding})` }}>
                    <span className="block text-[length:var(--text-sm)] font-medium">{title}</span>
                    <span className="block text-[length:var(--text-xs)] text-[var(--text-muted)]">12 items</span>
                </div>
            ))}
        </div>
    );
}

/**
 * Three rows in a card. `gap`: the space is set once on the list (striped grey). Otherwise each row has its own
 * bottom margin (striped red), and the last one adds space the card never asked for.
 */
function RowList({ gap }: { gap: boolean }) {
    const rows = ['Chats', 'Projects', 'Memory'];
    return (
        <div className="w-48 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-md)]">
            <div className="flex flex-col" style={gap ? { gap: 'var(--space-sm)', ...stripes('--text-muted') } : undefined}>
                {rows.map(row => (
                    <div key={row} style={gap ? undefined : { paddingBottom: 'var(--space-sm)', ...stripes('--border-error') }}>
                        <span className="block rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{row}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function SpacingFeel() {
    return (
        <Feel>
            <Pair good={<Form inner="--space-sm" outer="--space-lg" />} bad={<Form inner="--space-md" outer="--space-md" />}
                goodNote="Label sits close to its field (sm), fields sit far apart (lg): you see two pairs."
                badNote="Same space everywhere (md): is 'Email' the label of the first box or the second?" />
            <Pair good={<Cards padding="--space-md" gap="--space-md" />} bad={<Cards padding="--space-xl" gap="--space-xs" />}
                goodNote="Space between cards is at least the space inside them: each card stands alone."
                badNote="Big inside, tiny between: the two cards melt into one block." />
            <Pair good={<RowList gap />} bad={<RowList gap={false} />}
                goodNote="Space between rows is one gap on the list (gap-[var(--space-sm)]): the card's padding stays even."
                badNote="A bottom margin on every row (mb-sm): the last one adds extra space at the bottom." />
        </Feel>
    );
}
