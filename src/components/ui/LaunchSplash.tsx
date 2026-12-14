import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEngineStore } from '../../store/engine/useEngineStore';

/**
 * Launch screen (owner, 2026-11-29; shimmer and engine wait 2026-12-14): on every start of the App the logo pops
 * in with "Cluaiz" under it, and a soft light keeps sweeping across both, the way the SDK's animate-shimmer
 * sweeps a loading line (same cz-shimmer keyframes and 1.6s speed).
 *
 * How long it stays: at least MIN_MS, then until the first Engine check has an answer (connected, offline or
 * asks for a token), and never longer than MAX_MS, so an offline Engine never keeps the App hidden.
 * The App loads underneath meanwhile.
 *
 * Why the logo and the text are drawn dim with a bright band, not a white light over them: the logo and the
 * text are already white, so a white light over white cannot be seen (the old one-pass light was invisible).
 */
const MIN_MS = 1500;
const MAX_MS = 6000;
const LOGO = '/logo/logo.svg';
const BAND = 'linear-gradient(100deg, var(--text-secondary) 38%, var(--text-primary) 50%, var(--text-secondary) 62%)';
const SHIMMER = { backgroundImage: BAND, backgroundSize: '300% 100%', animation: 'cz-shimmer 1.6s linear infinite' };

export function LaunchSplash() {
    const [minDone, setMinDone] = useState(false);
    const [maxDone, setMaxDone] = useState(false);
    const engineAnswered = useEngineStore(state => state.fetchStatus !== 'idle' && state.fetchStatus !== 'loading');
    useEffect(() => {
        const min = window.setTimeout(() => setMinDone(true), MIN_MS);
        const max = window.setTimeout(() => setMaxDone(true), MAX_MS);
        return () => { window.clearTimeout(min); window.clearTimeout(max); };
    }, []);
    const visible = !(maxDone || (minDone && engineAnswered));

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    key="launch-splash"
                    role="status"
                    aria-label="Cluaiz is starting"
                    className="fixed inset-0 z-[2147483646] flex flex-col items-center justify-center gap-lg bg-[var(--bg-primary)]"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.35, ease: 'easeOut' } }}
                >
                    {/* The logo's white parts filled with the moving band. A luminance mask, not the alpha shape: the logo has a
                        black outline (eyes, hair lines) that must stay black, or the logo turns into one flat blob. */}
                    <motion.div
                        aria-hidden="true"
                        className="w-24 h-24"
                        initial={{ scale: 0.55, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                        style={{
                            ...SHIMMER,
                            maskImage: `url(${LOGO})`, maskMode: 'luminance',
                            maskSize: 'contain', maskRepeat: 'no-repeat', maskPosition: 'center',
                        }}
                    />
                    {/* The letters filled with the same band */}
                    <motion.div
                        className="text-3xl font-bold tracking-[0.3em] pl-[0.3em] text-transparent bg-clip-text select-none"
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.4, ease: 'easeOut' }}
                        style={{ ...SHIMMER, WebkitBackgroundClip: 'text' }}
                    >
                        Cluaiz
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
