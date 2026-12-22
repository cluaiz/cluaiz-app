import { Caption, Feel, Pair, Sandbox, TYPE_STEPS, type SandboxSettings } from './sandbox';

/** Fonts the preview can show without a download. Settings > Theme > Font offers the App's 25 (src/config/fonts.ts). */
export const PREVIEW_FONTS: Record<string, string> = {
    System: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    Serif: 'Georgia, "Times New Roman", serif',
    Monospace: 'ui-monospace, Consolas, monospace',
};

/** The main preview: every step at its fixed size in the chosen font. */
export function TypographyPreview({ settings, sample }: { settings: SandboxSettings; sample: string }) {
    return (
        <Sandbox settings={settings} className="flex w-full min-w-0 flex-col gap-[var(--space-lg)]">
            <Caption name="--font-family" note="Settings > Theme > Font. Every size below is a name; a screen writes the name, never a number." />
            <div className="flex w-full min-w-0 flex-col">
                {TYPE_STEPS.map(step => (
                    <div key={step.name} className="flex min-w-0 flex-col gap-[var(--space-xs)] border-b border-[var(--border-color)] py-[var(--space-md)] last:border-b-0 @md:flex-row @md:items-baseline @md:gap-[var(--space-lg)]">
                        <span className="flex shrink-0 flex-row items-baseline justify-between gap-[var(--space-sm)] @md:w-36 @md:flex-col @md:justify-start">
                            <code className="font-mono text-[length:var(--text-xs)] text-[var(--text-primary)]">{step.name}</code>
                            <span className="font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">{step.size}</span>
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" style={{ fontSize: `var(${step.name})` }}>{sample}</span>
                        <span className="hidden w-44 shrink-0 text-right text-[length:var(--text-xs)] text-[var(--text-secondary)] @2xl:block">{step.use}</span>
                    </div>
                ))}
            </div>
        </Sandbox>
    );
}

/** Example: a settings card built from the steps, the way App screens use them. */
export function TypographyInUse(settings: SandboxSettings) {
    return (
        <Sandbox settings={settings}>
            <div className="flex max-w-md flex-col gap-[var(--space-lg)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
                <span className="text-[length:var(--text-xl)] font-semibold">Chat memory</span>
                <span className="text-[length:var(--text-base)] text-[var(--text-secondary)]">The App keeps a short summary of each chat so later answers can use it.</span>
                <div className="flex items-center justify-between rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-md)] py-[var(--space-sm)]">
                    <span className="text-[length:var(--text-sm)] font-medium">Keep summaries</span>
                    <span className="rounded-[var(--radius-full)] border border-[var(--border-color)] px-[var(--space-sm)] text-[length:var(--text-2xs)] text-[var(--text-secondary)]">On</span>
                </div>
                <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">Saved 2 minutes ago</span>
            </div>
        </Sandbox>
    );
}

function Card({ title, body, meta, flat }: { title: string; body: string; meta: string; flat?: boolean }) {
    return (
        <div className="flex w-full max-w-xs flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
            <span className={flat ? 'text-[length:var(--text-base)]' : 'text-[length:var(--text-lg)] font-semibold'}>{title}</span>
            <span className={flat ? 'text-[length:var(--text-base)]' : 'text-[length:var(--text-base)] text-[var(--text-secondary)]'}>{body}</span>
            <span className={flat ? 'text-[length:var(--text-base)]' : 'text-[length:var(--text-xs)] text-[var(--text-muted)]'}>{meta}</span>
        </div>
    );
}

export function TypographyFeel() {
    return (
        <Feel>
            <Pair good={<Card title="Daily notes" body="Summaries of every chat from today" meta="Edited 2 minutes ago" />}
                bad={<Card flat title="Daily notes" body="Summaries of every chat from today" meta="Edited 2 minutes ago" />}
                goodNote="Three steps apart: the eye finds the title, then the text, then the time."
                badNote="One size for all: nothing leads, every line asks to be read." />
        </Feel>
    );
}
