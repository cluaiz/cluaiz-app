import React from 'react';
import { Plus, X } from '../icon/lucide';
import { Button } from '../button';
import { Tabs } from '../navigation/Tabs';
import { ColorField } from '../picker/ColorPicker';
import { zoomOf } from './callLayout';
import { VoiceTiles } from './voice/VoiceTiles';
import { DEFAULT_VOICE_LOOK, MIX_COLOURS, VOICE_HEIGHT, type ChatVoiceLook } from './voice/look';

const COLOURS = [{ id: 'theme', label: 'Theme' }, { id: 'mix', label: 'My mix' }] as const;
/** A new colour of the mix is the first of these that it does not have. */
const NEXT = ['#8b5cf6', '#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#f87171', '#22d3ee', '#a3e635', '#fb923c', '#e879f9', '#60a5fa', '#2dd4bf', '#facc15', '#fb7185', '#c4b5fd', '#f5f5f4'];
/** Colours that go well together, to begin a mix with. */
const READY = [
    { name: 'Sunset', mix: ['#7c3aed', '#ec4899', '#fb923c', '#fbbf24'] },
    { name: 'Ocean', mix: ['#1d4ed8', '#0ea5e9', '#22d3ee', '#5eead4'] },
    { name: 'Aurora', mix: ['#34d399', '#22d3ee', '#818cf8', '#c084fc'] },
    { name: 'Forest', mix: ['#166534', '#22c55e', '#a3e635', '#fde68a'] },
    { name: 'Candy', mix: ['#f472b6', '#c4b5fd', '#7dd3fc', '#fbcfe8'] },
    { name: 'Gold', mix: ['#92400e', '#d97706', '#fcd34d', '#fef3c7'] },
    { name: 'Fire', mix: ['#991b1b', '#ef4444', '#fb923c', '#fde047'] },
    { name: 'Ice', mix: ['#60a5fa', '#bae6fd', '#f0f9ff', '#a5b4fc'] },
] as const;
/** The settings need so much (px). With less room over the voice they stand on it, down to the box. */
const ENOUGH = 360;
const GAP = 8;

/** The settings of the voice, over it and inside the chat: its style and its colours. A change is seen at once; the host keeps it. */
export function ChatCallSettings({ look, onChange, onClose }: { look: ChatVoiceLook; onChange(look: ChatVoiceLook): void; onClose(): void }) {
    const panel = React.useRef<HTMLDivElement>(null), close = React.useRef(onClose), [room, setRoom] = React.useState<{ bottom: number | string; maxHeight: number } | null>(null);
    const set = (change: Partial<ChatVoiceLook>) => onChange({ ...look, ...change }), { mix } = look;
    close.current = onClose;
    React.useLayoutEffect(() => {
        const own = panel.current!, spot = own.parentElement!, chat = spot.closest<HTMLElement>('[data-chat-window]')!;
        const measure = () => {
            const area = chat.getBoundingClientRect(), zoom = zoomOf(spot), above = (spot.getBoundingClientRect().bottom - area.top) / zoom - VOICE_HEIGHT - 2 * GAP;
            setRoom(above >= ENOUGH ? { bottom: VOICE_HEIGHT + GAP, maxHeight: above } : { bottom: GAP, maxHeight: above + VOICE_HEIGHT });
        };
        measure();
        // Its place stays while a slider in it changes the height of the voice
        const sizes = new ResizeObserver(measure);
        sizes.observe(chat);
        own.focus({ preventScroll: true });
        // The colour picker opens outside of it
        const outside = (event: PointerEvent) => { if (event.target instanceof Element && chat.contains(event.target) && !own.contains(event.target) && !event.target.closest('[data-call-gear]')) close.current(); };
        document.addEventListener('pointerdown', outside);
        return () => { sizes.disconnect(); document.removeEventListener('pointerdown', outside); };
    }, []);
    const name = 'text-sm text-[var(--text-secondary)]', line = 'flex items-center justify-between gap-md';
    return <div ref={panel} role="dialog" aria-label="Voice settings" data-call-settings tabIndex={-1} style={room ?? undefined}
        className="ui-surface absolute right-0 z-dropdown w-[min(24rem,100%)] flex flex-col outline-none">
        <div className="shrink-0 flex items-center gap-xs pl-lg pr-sm pt-sm pb-xs">
            <span className="flex-1 text-base font-semibold text-[var(--text-primary)]">Voice</span>
            <Button variant="ghost" size="sm" type="button" onClick={() => onChange(DEFAULT_VOICE_LOOK)}>Reset</Button>
            <Button variant="bare" type="button" className="ui-chat-icon cursor-pointer text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]" title="Close" aria-label="Close the voice settings" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-lg px-lg pt-xs pb-lg [&>*]:shrink-0">
            <VoiceTiles look={look} onChange={style => set({ style })} />
            <div className={line}><span className={name}>Colour</span><Tabs items={COLOURS} value={look.colour} onChange={colour => set({ colour })} variant="segment" size="sm" aria-label="Colour" /></div>
            {look.colour === 'mix' && <div role="group" aria-label="Ready mixes" className="grid grid-cols-4 gap-xs">{READY.map(({ name, mix: ready }) => <Button key={name} variant="bare" type="button" aria-pressed={ready.join() === mix.join()} onClick={() => set({ mix: [...ready] })}
                className="min-w-0 flex flex-col items-center gap-1 p-1 rounded-[var(--radius-md)] cursor-pointer text-xs text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] aria-pressed:bg-[var(--state-selected,var(--state-hover))] aria-pressed:text-[var(--text-primary)]">
                <span aria-hidden="true" className="block w-full h-4 rounded-full" style={{ background: `linear-gradient(90deg, ${ready.join(', ')})` }} />{name}</Button>)}</div>}
            {look.colour === 'mix' && <div role="group" aria-label="Colours of my mix" className="grid grid-cols-8 gap-x-xs gap-y-md">{mix.map((colour, index) => <span key={index} className="group/colour relative flex w-7 h-7 justify-self-center">
                <ColorField variant="swatch" aria-label={`Colour ${index + 1}`} value={colour} onChange={next => set({ mix: mix.map((old, at) => at === index ? next : old) })} />
                {mix.length > 1 && <Button variant="bare" type="button" title="Remove" aria-label={`Remove colour ${index + 1}`} onClick={() => set({ mix: mix.filter((_, at) => at !== index) })}
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 flex items-center justify-center rounded-full cursor-pointer bg-[var(--text-primary)] text-[var(--bg-primary)] transition-opacity opacity-0 group-hover/colour:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"><X className="w-2.5 h-2.5" /></Button>}
            </span>)}
                {mix.length < MIX_COLOURS && <Button variant="bare" type="button" title="Add a colour" aria-label="Add a colour" onClick={() => set({ mix: [...mix, NEXT.find(colour => !mix.includes(colour)) ?? NEXT[mix.length % NEXT.length]] })}
                    className="w-7 h-7 justify-self-center flex items-center justify-center rounded-full cursor-pointer border border-dashed border-[var(--text-muted)] text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"><Plus className="w-4 h-4" /></Button>}
            </div>}
        </div>
    </div>;
}
