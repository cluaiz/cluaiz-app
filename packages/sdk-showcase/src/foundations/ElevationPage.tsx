import { Section, TokenRow, useResolved } from './shared';

const SHADOWS: [string, string][] = [
    ['--shadow-none', 'flat items'],
    ['--shadow-sm', 'small raised items'],
    ['--shadow-md', 'cards'],
    ['--shadow-lg', 'floating cards'],
    ['--shadow-inset', 'pressed wells'],
    ['--shadow-overlay', 'menus, popups, dropdowns, dialogs; --popup-shadow per dark or light theme'],
];
const LAYERS: [string, string, string][] = [
    ['--z-base', '0', 'normal content'],
    ['--z-dropdown', '50', 'dropdowns and menus'],
    ['--z-overlay', '100', 'overlays and drawers'],
    ['--z-modal', '200', 'dialogs'],
    ['--z-toast', '9999', 'toasts'],
    ['--z-tooltip', '99999', 'tooltips, always on top'],
];

export function ElevationPage() {
    const { ref, values } = useResolved(SHADOWS.map(([name]) => name), 'boxShadow');
    return (
        <div ref={ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Shadows" text="Pick one step from the scale; never write a new shadow. Only --shadow-overlay changes with the theme.">
                <div className="sc-trows">
                    {SHADOWS.map(([name, use]) => (
                        <TokenRow key={name} name={name} value={values[name]} note={<>Use for: {use}.</>}
                            demo={<span className="sc-radius-box w-32" style={{ boxShadow: `var(${name})`, background: 'var(--bg-secondary)' }} />} />
                    ))}
                </div>
            </Section>
            <Section title="Layers" text="Stacking order. Never write a raw z-index; use these tokens. They are fixed.">
                <div className="sc-layers">
                    {LAYERS.map(([name, value, use], i) => (
                        <div key={name} className="sc-layer" style={{ marginLeft: `calc(${i} * var(--sc-s6))` }}>
                            <span className="sc-token-name">{name}</span>
                            <span className="sc-token-value">{value}</span>
                            <span className="sc-muted">{use}</span>
                        </div>
                    ))}
                </div>
            </Section>
        </div>
    );
}
