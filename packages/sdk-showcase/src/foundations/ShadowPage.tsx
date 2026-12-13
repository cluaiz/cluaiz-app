import type { ReactNode } from 'react';
import { THEME_CHOICES } from '@cluaiz/ui/theme';
import { Feel, Pair, Sandbox, isDarkTheme } from './sandbox';

/**
 * The four shadows. `uses` counts the Tailwind class plus var(--name) in src/ and packages/{ui,sdk}/src on
 * 2026-12-12; overlay counts var(--popup-shadow) and var(--shadow-overlay).
 */
export const SHADOWS: { name: string; use: string; uses: number }[] = [
    { name: '--shadow-sm', use: 'a small raised item: chat message, selected segment', uses: 84 },
    { name: '--shadow-md', use: 'a card lifted on hover', uses: 32 },
    { name: '--shadow-lg', use: 'a dragged item', uses: 27 },
    { name: '--shadow-overlay', use: 'menus, dropdowns, popovers, dialogs, drawers, toasts', uses: 16 },
];

/** A numbered label that points at one layer of the scene. */
function Tag({ n, children }: { n: number; children: ReactNode }) {
    return (
        <span className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--text-secondary)]">
            <span className="flex h-5 w-5 items-center justify-center rounded-[var(--radius-full)] bg-[var(--accent-color)] text-[length:var(--text-2xs)] font-semibold text-[var(--accent-contrast)]">{n}</span>
            {children}
        </span>
    );
}

/** A small App screen in layers: page, card on the page, a menu and a toast floating above. */
function Scene({ shadows }: { shadows: boolean }) {
    const float = shadows ? 'var(--shadow-overlay)' : 'none';
    return (
        <div className="relative h-72 w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-[var(--space-lg)]">
            <div className="absolute left-[var(--space-sm)] top-[var(--space-sm)]"><Tag n={1}>page: no shadow</Tag></div>
            <div className="mt-[var(--space-xl)] flex w-64 flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)]">
                <Tag n={2}>card: border + surface, no shadow</Tag>
                <span className="text-[length:var(--text-base)] font-semibold">Weekly report</span>
                <span className="text-[length:var(--text-sm)] text-[var(--text-secondary)]">Summaries of 14 chats</span>
            </div>
            <div className="absolute left-48 top-24 flex w-44 flex-col rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)]" style={{ boxShadow: float }}>
                <div className="px-[var(--space-sm)] py-[var(--space-xs)]"><Tag n={3}>menu: overlay</Tag></div>
                {['Rename', 'Pin', 'Delete'].map(item => (
                    <span key={item} className="rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)] hover:bg-[var(--state-hover)]">{item}</span>
                ))}
            </div>
            <div className="absolute bottom-[var(--space-lg)] right-[var(--space-lg)] flex flex-col gap-[var(--space-xs)] rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-lg)] py-[var(--space-md)]" style={{ boxShadow: float }}>
                <Tag n={4}>toast: overlay</Tag>
                <span className="text-[length:var(--text-sm)]">Chat saved</span>
            </div>
        </div>
    );
}

/**
 * One shadow on all eight themes: each tile is the page colour with no border, so only the shadow draws it.
 * The shade comes from the theme (SHADOW_VALUES in sandbox.tsx), so it shows on black as clearly as on white.
 */
export function ShadowOnThemes({ name }: { name: string }) {
    return (
        <div className="grid w-full grid-cols-2 gap-[var(--sc-s3)] md:grid-cols-4">
            {THEME_CHOICES.map(theme => (
                <Sandbox key={theme} settings={{ theme }} className="flex flex-col gap-[var(--space-md)]">
                    <div className="h-16 rounded-[var(--radius-lg)] bg-[var(--bg-primary)]" style={{ boxShadow: `var(${name})` }} />
                    <span className="text-[length:var(--text-xs)] text-[var(--text-secondary)]">{theme}</span>
                </Sandbox>
            ))}
        </div>
    );
}

/** The main preview: the layered scene in the chosen theme. */
export function ShadowPreview({ theme, shadows, borders }: { theme: string; shadows: boolean; borders: number }) {
    const dark = isDarkTheme(theme);
    return (
        <Sandbox settings={{ theme, borders }} className="flex flex-col gap-[var(--space-xl)]">
            <Scene shadows={shadows} />
            <p className="m-0 text-[length:var(--text-sm)] text-[var(--text-secondary)]">
                {dark
                    ? 'Dark theme: a black shadow plus a slightly lighter face (the higher it floats, the lighter), so it shows even on a pure black page. No border, no glow. Turn Shadows off: the menu and the toast sink into the page.'
                    : 'Light theme: the shadow takes the theme text colour, a dark shade, soft but clear. Turn Shadows off: the menu and the toast sink flat into the page.'}
            </p>
        </Sandbox>
    );
}

function CardList({ shadow }: { shadow?: string }) {
    return (
        <div className="flex flex-col gap-[var(--space-md)]">
            {['Chat history', 'Memory', 'Tools'].map(title => (
                <div key={title} className="w-56 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-lg)] py-[var(--space-md)] text-[length:var(--text-sm)]"
                    style={shadow ? { boxShadow: `var(${shadow})` } : undefined}>{title}</div>
            ))}
        </div>
    );
}

function MenuOverCard({ right }: { right: boolean }) {
    return (
        <div className="relative h-36 w-64">
            <div className="h-28 w-56 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-lg)] text-[length:var(--text-sm)]">Weekly report</div>
            <div className={`absolute left-20 top-10 flex w-40 flex-col rounded-[var(--radius-xl)] p-[var(--space-xs)] ${right ? 'border border-[var(--border-color)] bg-[var(--bg-tertiary)] shadow-[var(--shadow-overlay)]' : 'bg-[var(--bg-secondary)]'}`}>
                {['Rename', 'Pin', 'Delete'].map(item => <span key={item} className="px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
            </div>
        </div>
    );
}

export function ShadowFeel() {
    return (
        <Feel>
            <Pair settings={{ theme: 'light' }} good={<CardList />} bad={<CardList shadow="--shadow-lg" />}
                goodNote="Cards on the page: border only. Nothing looks lifted, so a menu will stand out."
                badNote="A shadow on every card: everything floats, so nothing does." />
            <Pair settings={{ theme: 'dark' }} good={<MenuOverCard right />} bad={<MenuOverCard right={false} />}
                goodNote="Dark theme: the menu steps up a surface, has a border and the overlay shadow."
                badNote="Same colour, no border, no shadow: the menu melts into the card." />
        </Feel>
    );
}
