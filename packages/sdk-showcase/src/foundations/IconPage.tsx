import React, { useMemo, useState } from 'react';
import { Icon } from '../../../sdk/src/icons/Icon';
import * as Lucide from '../../../sdk/src/icons/lucide';
import { ICON_NAMES, iconByName } from '../../../sdk/src/icons/iconByName';
import { Input } from '../../../sdk/src/ui/input/Input';
import { Section, TokenRow, useResolved } from './shared';

const STATIC_NAMES = Object.keys(Lucide).filter(name => /^[A-Z]/.test(name)).sort();
const SIZES = ['xs', 'sm', 'md', 'lg'] as const;
const PAGE = 96;
const COLORS = ['--text-primary', '--text-secondary', '--text-muted', '--accent-color'];

function useCopied() {
    const [copied, setCopied] = useState('');
    const copy = (key: string, text: string) => void navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1200); });
    return { copied, copy };
}

/** The Icon page: every icon in a searchable gallery, the size tokens, the text colours and labels. */
export function IconPage() {
    const [query, setQuery] = useState('');
    const [shown, setShown] = useState(PAGE);
    const { copied, copy } = useCopied();
    const sizes = useResolved(SIZES.map(size => `--icon-${size}`), 'width');
    const q = query.trim().toLowerCase();
    const animated = useMemo(() => ICON_NAMES.filter(name => name.toLowerCase().includes(q)), [q]);
    const statics = STATIC_NAMES.filter(name => name.toLowerCase().includes(q));
    const tile = (key: string, title: string, glyph: React.ReactNode, text: string) => (
        <button key={key} type="button" title={`Copy: ${text}`} onClick={() => copy(key, text)} className="ui-btn ui-btn-ghost flex h-auto min-w-0 flex-col items-center gap-[var(--sc-s1)] py-[var(--sc-s2)]">
            {glyph}<span className="sc-muted w-full truncate text-[length:var(--text-xs)]">{copied === key ? 'Copied' : title}</span>
        </button>
    );
    return (
        <div ref={sizes.ref} className="flex flex-col gap-[var(--sc-s8)]">
            <Section title="Gallery" text="Click an icon to copy how to use it.">
                <Input sizeVariant="sm" placeholder={`Search ${ICON_NAMES.length + STATIC_NAMES.length} icons`} value={query} onChange={event => { setQuery(event.target.value); setShown(PAGE); }} />
                <h3 className="sc-h3">Lucide namespace ({statics.length}): use with Icon</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-[var(--sc-s2)]">
                    {statics.slice(0, shown).map(name => tile(`s-${name}`, name, <Icon icon={(Lucide as unknown as Record<string, Lucide.LucideIcon>)[name]} />, `<Icon icon={Lucide.${name}} />`))}
                </div>
                <h3 className="sc-h3">Animated set ({animated.length}): look up by name</h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-[var(--sc-s2)]">
                    {animated.slice(0, shown).map(name => {
                        const Glyph = iconByName(name);
                        return tile(`a-${name}`, name, Glyph && <Glyph className="h-[var(--icon-md)] w-[var(--icon-md)]" />, `const ${name}Icon = iconByName('${name}');`);
                    })}
                </div>
                {(animated.length > shown || statics.length > shown) && <button type="button" className="ui-btn ui-btn-outline ui-btn-sm self-start" onClick={() => setShown(shown + PAGE)}>Show more</button>}
            </Section>
            <Section title="Sizes" text="size picks an icon token. Values are live, so they follow the theme root.">
                <div className="sc-trows">
                    {SIZES.map(size => <TokenRow key={size} name={`--icon-${size}`} value={sizes.values[`--icon-${size}`]} demo={<Icon icon={Lucide.Star} size={size} />} note={<>size="{size}"</>} />)}
                </div>
            </Section>
            <Section title="Colour" text="Icons draw in currentColor, so they take the text colour token of their parent.">
                <div className="sc-trows">
                    {COLORS.map(name => <TokenRow key={name} name={name} demo={<span style={{ color: `var(${name})` }}><Icon icon={Lucide.Sparkles} size="lg" /></span>}
                        note={<>{`<span className="text-[var(${name})]"><Icon icon={Lucide.Sparkles} /></span>`}</>} />)}
                </div>
            </Section>
            <Section title="Label" text="Without label an icon is decorative (aria-hidden). With label it is an image with that name; use it when no text next to the icon says the same.">
                <div className="sc-trows">
                    <div className="sc-trow"><span className="flex items-center gap-[var(--sc-s2)]"><Icon icon={Lucide.Moon} />Dark theme</span><code className="sc-token-value">{'<Icon icon={Lucide.Moon} /> Dark theme'}</code></div>
                    <div className="sc-trow"><Icon icon={Lucide.Moon} label="Dark theme" /><code className="sc-token-value">{'<Icon icon={Lucide.Moon} label="Dark theme" />'}</code></div>
                </div>
            </Section>
        </div>
    );
}
