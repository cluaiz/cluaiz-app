import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox } from './sandbox';

/** The layer order, bottom to top. All of them are in tokens.css. */
export const LAYERS: { name: string; value: string; use: string }[] = [
    { name: '--z-base', value: '0', use: 'the page, cards, rows' },
    { name: '--z-sticky', value: '10', use: 'headers and bars that stay while the page scrolls' },
    { name: '--z-dropdown', value: '50', use: 'menus, selects, dropdowns' },
    { name: '--z-overlay', value: '100', use: 'popovers, drawers' },
    { name: '--z-modal', value: '200', use: 'dialogs and their dark backdrop' },
    { name: '--z-toast', value: '9999', use: 'toasts, above dialogs' },
    { name: '--z-tooltip', value: '99999', use: 'tooltips, always on top' },
];

/** Blur steps and the dialog backdrop. */
export const BLUR_STEPS: { name: string; value: string; cls: string; use: string }[] = [
    { name: '--blur-bar', value: '8px', cls: 'layer-bar', use: 'a sticky bar over scrolling content' },
    { name: '--blur-backdrop', value: '4px', cls: 'layer-scrim', use: 'the light backdrop behind a dialog (with --scrim)' },
];

const Z: Record<string, string> = {
    '--z-base': 'z-[var(--z-base)]', '--z-sticky': 'z-[var(--z-sticky)]', '--z-dropdown': 'z-[var(--z-dropdown)]',
    '--z-overlay': 'z-[var(--z-overlay)]', '--z-modal': 'z-[var(--z-modal)]', '--z-toast': 'z-[var(--z-toast)]', '--z-tooltip': 'z-[var(--z-tooltip)]',
};
export const zClass = (name: string) => Z[name];

/** The stack drawn apart, like sheets of paper: each layer a little higher and to the right of the one below. */
export function StackDemo() {
    return (
        <Sandbox className="flex justify-center overflow-x-auto">
            <div className="relative h-[19rem] w-full max-w-[22rem] min-w-[16rem]">
                {LAYERS.map((layer, index) => (
                    <div key={layer.name}
                        className={`absolute flex h-16 w-[min(14rem,78%)] flex-col justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-md)] shadow-[var(--shadow-md)] ${zClass(layer.name)}`}
                        style={{ left: `${index * 8}%`, bottom: `${index * 2.25}rem` }}>
                        <code className="font-mono text-[length:var(--text-xs)] text-[var(--text-primary)]">{layer.name}: {layer.value}</code>
                        <span className="truncate text-[length:var(--text-xs)] text-[var(--text-muted)]">{layer.use}</span>
                    </div>
                ))}
            </div>
        </Sandbox>
    );
}

const TEXT = Array.from({ length: 10 }, (_, i) => `Message ${i + 1}: the page scrolls under the bar, and the bar stays on top.`);

/** A small app window: a blurred sticky bar, a menu, a dialog on a dark backdrop and a toast. Play opens them in order. */
export function LiveDemo() {
    const [step, setStep] = useState(0);
    useEffect(() => {
        if (step === 0 || step === 4) return;
        const timer = window.setTimeout(() => setStep(step + 1), 1100);
        return () => window.clearTimeout(timer);
    }, [step]);
    const menu = step >= 1, dialog = step >= 2, toast = step >= 3;
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <div className="relative h-72 w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]">
                <div className="h-full overflow-y-auto">
                    <div className="layer-sticky layer-bar flex items-center justify-between border-b border-[var(--border-color)] px-[var(--space-md)] py-[var(--space-sm)]">
                        <span className="text-[length:var(--text-sm)] font-semibold">Chat</span>
                        <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">--z-sticky, --blur-bar</span>
                    </div>
                    <div className="flex flex-col gap-[var(--space-sm)] p-[var(--space-md)]">
                        {TEXT.map(line => <p key={line} className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-[var(--space-sm)] text-[length:var(--text-sm)]">{line}</p>)}
                    </div>
                </div>
                {menu && (
                    <div className={`animate-pop absolute right-[var(--space-md)] top-10 flex w-40 flex-col rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)] shadow-[var(--shadow-overlay)] ${zClass('--z-dropdown')}`}>
                        {['Rename', 'Export', 'Delete'].map(item => <span key={item} className="rounded-[var(--radius-md)] px-[var(--space-sm)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
                        <code className="px-[var(--space-sm)] font-mono text-[length:var(--text-2xs)] text-[var(--text-muted)]">--z-dropdown</code>
                    </div>
                )}
                {dialog && (
                    <div className={`animate-fade layer-scrim absolute inset-0 flex items-center justify-center ${zClass('--z-modal')}`}>
                        <div className="animate-pop flex w-56 flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)] shadow-[var(--shadow-lg)]">
                            <span className="text-[length:var(--text-base)] font-semibold">Delete chat?</span>
                            <code className="font-mono text-[length:var(--text-2xs)] text-[var(--text-muted)]">--z-modal, --scrim, --blur-backdrop</code>
                        </div>
                    </div>
                )}
                {toast && (
                    <div className={`animate-slide-up absolute bottom-[var(--space-md)] left-1/2 -translate-x-1/2 rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)] shadow-[var(--shadow-overlay)] ${zClass('--z-toast')}`}>
                        Chat deleted. <code className="font-mono text-[length:var(--text-2xs)] text-[var(--text-muted)]">--z-toast</code>
                    </div>
                )}
            </div>
            <div className="flex items-center gap-[var(--space-md)]">
                <Button size="sm" variant="outline" onClick={() => setStep(step === 0 ? 1 : 0)}>{step === 0 ? 'Play: menu, dialog, toast' : 'Close all'}</Button>
                <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">Scroll the page: it goes under the bar.</span>
            </div>
        </Sandbox>
    );
}

/** The two blur steps side by side, each over the same busy text. */
export function BlurDemo() {
    const busy = (
        <div className="absolute inset-0 flex flex-col gap-[var(--space-xs)] p-[var(--space-sm)]">
            {TEXT.slice(0, 5).map(line => <span key={line} className="text-[length:var(--text-sm)]">{line}</span>)}
        </div>
    );
    return (
        <Sandbox className="flex flex-wrap justify-center gap-[var(--space-xl)]">
            {BLUR_STEPS.map(step => (
                <div key={step.name} className="flex w-full max-w-[16rem] flex-col gap-[var(--space-sm)]">
                    <div className="relative h-28 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
                        {busy}
                        <div className={`absolute inset-x-0 ${step.cls === 'layer-bar' ? 'top-0 h-10 border-b border-[var(--border-color)]' : 'inset-y-0'} ${step.cls}`} />
                    </div>
                    <Caption name={`${step.name}: ${step.value}`} note={step.use} />
                </div>
            ))}
        </Sandbox>
    );
}

/** A toolbar with an open menu and, below it, a sticky bar. Only the menu's z changes. */
function MenuOverBar({ menuZ }: { menuZ: string }) {
    return (
        <div className="relative h-36 w-52">
            <div className="flex h-9 items-center rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--space-sm)] text-[length:var(--text-sm)]">Toolbar</div>
            <div className={`absolute left-[var(--space-sm)] top-8 flex w-36 flex-col rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)] shadow-[var(--shadow-overlay)] ${menuZ}`}>
                {['Rename', 'Export', 'Delete'].map(item => <span key={item} className="px-[var(--space-sm)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
            </div>
            <div className="relative z-20 mt-[var(--space-md)] flex h-12 items-center rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-sm)] text-[length:var(--text-sm)]">Sticky bar (z-20)</div>
        </div>
    );
}

const DIALOG = (backdrop: ReactNode) => (
    <div className="relative h-36 w-56 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
        <div className="flex flex-col gap-[var(--space-xs)] p-[var(--space-sm)]">{TEXT.slice(0, 5).map(line => <span key={line} className="truncate text-[length:var(--text-sm)]">{line}</span>)}</div>
        {backdrop}
    </div>
);
const DIALOG_BOX = <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)] font-semibold shadow-[var(--shadow-lg)]">Delete chat?</div>;

export function LayersFeel() {
    return (
        <Feel>
            <Pair
                good={<MenuOverBar menuZ={zClass('--z-dropdown')} />}
                bad={<MenuOverBar menuZ="z-10" />}
                goodNote="The menu uses --z-dropdown (50), so it opens over every bar on the page."
                badNote="The menu picked its own z-10: the z-20 bar below cuts it off." />
            <Pair
                good={DIALOG(<div className="layer-scrim absolute inset-0 flex items-center justify-center">{DIALOG_BOX}</div>)}
                bad={DIALOG(<div className="absolute inset-0 flex items-center justify-center">{DIALOG_BOX}</div>)}
                goodNote="A dialog sits on the dark, slightly blurred backdrop: the eye goes straight to it."
                badNote="No backdrop: the dialog mixes with the text behind it." />
        </Feel>
    );
}
