import React from 'react';
import { AnimatePresence, motion, useTransform } from 'framer-motion';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
import { ChatCallSettings } from './ChatCallSettings';
import { callFlow, isCallLive, type ChatCall } from './ChatCallView';
import { chatParts, useKeptScroll } from './callLayout';
import { useCallSheet, type CallSheet } from './useCallSheet';
import { VoiceCanvas, useVoiceDrawing } from './voice/VoiceCanvas';
import { VOICE_HEIGHT, voiceLook, type ChatVoiceLook } from './voice/look';

/** The large form ends at the middle of the free height over the message box: the messages above it stay in sight. In an empty chat the greeting needs some of it. */
const HALF = .5, HALF_EMPTY = .4;
/** The canvas is so much larger than the voice (px), so that its light ends in nothing over the messages and behind the box. */
const BLEED = { side: 24, top: 48, bottom: 16 };

/** How dark the messages behind the voice are, from the box up: behind the lower part of the voice they are gone, above it they come back evenly. It goes higher than the small voice, and never over the large one. */
const DIM = 'linear-gradient(to top, #000 30%, rgb(0 0 0 / .92) 42%, rgb(0 0 0 / .7) 58%, rgb(0 0 0 / .38) 75%, rgb(0 0 0 / .12) 90%, transparent)';
const DIM_LEAST = VOICE_HEIGHT * 1.8;

/** Everything of a call that the parts of the message box share. */
export interface CallPanel {
    look: ChatVoiceLook;
    setLook?(look: ChatVoiceLook): void;
    sheet: CallSheet;
    /** The height of the large form now (px). */
    full(): number;
    settings: boolean;
    setSettings(open: boolean): void;
    /** The place of the voice above the box. */
    spot: React.RefObject<HTMLDivElement | null>;
    /** The light of the voice inside the box (ChatCallTop). */
    light: React.RefObject<HTMLDivElement | null>;
}

export function useCallPanel(call: ChatCall | undefined, floating: boolean): CallPanel {
    const live = isCallLive(call?.phase), spot = React.useRef<HTMLDivElement>(null), light = React.useRef<HTMLDivElement>(null), saved = call?.look, look = React.useMemo(() => voiceLook(saved), [saved]);
    const [settings, setSettings] = React.useState(false), setLook = call?.onLookChange;
    const full = (): number => {
        if (!spot.current) return VOICE_HEIGHT;
        const { box, tall } = chatParts(spot.current);
        return Math.max(VOICE_HEIGHT * 1.5, (tall - box.offsetHeight) * (floating ? HALF_EMPTY : HALF));
    };
    const sheet = useCallSheet({ live, small: VOICE_HEIGHT, full });
    React.useEffect(() => { if (!live) setSettings(false); }, [live]);
    return { look, setLook, sheet, full, settings, setSettings, spot, light };
}

/**
 * The voice of a call right over the message box. In the large form it goes up to the middle of the chat. It lies over the end
 * of the messages, which grow dim towards the box and stay in sight above it. `alone`: nothing else stands between the messages
 * and the box; a card or the greeting of an empty chat (`floating`) is never covered, so then the voice gets room of its own.
 */
export function ChatCallStage({ call, panel, floating = false, alone = true }: { call: ChatCall; panel: CallPanel; floating?: boolean; alone?: boolean }) {
    const { look, setLook, sheet, spot, settings, setSettings, light } = panel, { height, form } = sheet, reduce = useReducedMotion(), live = isCallLive(call.phase), large = form !== 'small';
    const keeps = floating || !alone, voice = useVoiceDrawing(), dim = useTransform(height, now => Math.max(now, DIM_LEAST)), latest = React.useRef(panel.full);
    latest.current = panel.full;
    useKeptScroll(spot, live);
    // The canvas has the size of the large form all the way, so nothing is made anew while the voice grows
    const [most, setMost] = React.useState(VOICE_HEIGHT);
    React.useLayoutEffect(() => {
        const own = spot.current;
        if (!large || !own) return;
        const measure = () => { const now = latest.current(); setMost(now); if (form === 'large') height.set(now); };
        const { chat, box } = chatParts(own), sizes = new ResizeObserver(measure);
        measure();
        sizes.observe(chat);
        sizes.observe(box);
        return () => sizes.disconnect();
    }, [form, height, large, floating, spot]);

    // Escape is for this chat only while the keyboard is in it
    React.useEffect(() => {
        const element = spot.current?.closest<HTMLElement>('[data-chat-window]');
        if (!element || !(large || settings)) return;
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            if (settings) { setSettings(false); element.querySelector<HTMLElement>('[data-call-gear]')?.focus({ preventScroll: true }); } else sheet.show(false);
        };
        element.addEventListener('keydown', escape);
        return () => element.removeEventListener('keydown', escape);
    }, [large, settings, setSettings, sheet, spot]);

    const room = large ? Math.max(most, VOICE_HEIGHT) : VOICE_HEIGHT;
    const place = () => { const width = spot.current?.offsetWidth ?? 1, now = Math.min(room, height.get()); return { x: BLEED.side, y: BLEED.top + room - now, width, height: now, box: width }; };
    return <AnimatePresence initial={false}>{live && <motion.div key="voice" ref={spot} data-call-stage={form} className="relative" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
        transition={{ duration: reduce ? 0 : motionDuration.normal, ease: motionEase.standard }}>
        {/* Taken away, not set to 0: an element that once followed the height keeps its last one, and the messages would end far above the box */}
        {keeps && <motion.div style={{ height }} />}
        {!keeps && <motion.div aria-hidden="true" className="absolute bottom-0 pointer-events-none [background:var(--bg-primary)]" style={{ left: '-50cqw', right: '-50cqw', height: dim, maskImage: DIM }} />}
        <div aria-hidden="true" className="absolute pointer-events-none" style={{ left: -BLEED.side, right: -BLEED.side, bottom: -BLEED.bottom, height: room + BLEED.top + BLEED.bottom }}>
            <VoiceCanvas voice={voice} look={look} flow={callFlow(call)} level={call.level} sign={call.note?.title} light={light} place={place} className="w-full h-full" />
        </div>
        {settings && setLook && <ChatCallSettings look={look} onChange={setLook} onClose={() => setSettings(false)} />}
    </motion.div>}</AnimatePresence>;
}
