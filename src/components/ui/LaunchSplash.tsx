import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Launch screen (owner, 2026-11-29): on every start of the App the logo pops in with "Cluaiz" under it,
 * a light sweeps across both from left to right, and after 2 seconds the screen fades into the App.
 * The App loads underneath meanwhile, so the splash adds no waiting time of its own beyond those 2 seconds.
 * The light is a gradient band masked by the logo's own shape and by the text, so it never shows as a
 * stripe over the background.
 */
const SHOW_MS = 2000;
const LOGO = '/logo/logo.svg';
const SHINE = 'linear-gradient(100deg, transparent 35%, rgba(255,255,255,0.85) 50%, transparent 65%)';

export function LaunchSplash() {
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const timer = window.setTimeout(() => setVisible(false), SHOW_MS);
        return () => window.clearTimeout(timer);
    }, []);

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
                    <motion.div
                        className="relative w-24 h-24"
                        initial={{ scale: 0.55, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    >
                        <img src={LOGO} alt="" className="w-full h-full object-contain select-none pointer-events-none" />
                        {/* The light, cut to the logo's shape */}
                        <motion.div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                backgroundImage: SHINE,
                                backgroundSize: '250% 100%',
                                backgroundRepeat: 'no-repeat',
                                WebkitMaskImage: `url(${LOGO})`, maskImage: `url(${LOGO})`,
                                WebkitMaskSize: 'contain', maskSize: 'contain',
                                WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
                                WebkitMaskPosition: 'center', maskPosition: 'center',
                                mixBlendMode: 'overlay',
                            }}
                            initial={{ backgroundPosition: '130% 0' }}
                            animate={{ backgroundPosition: '-30% 0' }}
                            transition={{ delay: 0.45, duration: 0.9, ease: 'easeInOut' }}
                        />
                    </motion.div>
                    <motion.div
                        className="relative text-3xl font-bold tracking-[0.3em] pl-[0.3em] text-[var(--text-primary)]"
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.4, ease: 'easeOut' }}
                    >
                        Cluaiz
                        {/* The same light, cut to the letters */}
                        <motion.span
                            aria-hidden="true"
                            className="absolute inset-0 pl-[0.3em] text-transparent bg-clip-text pointer-events-none"
                            style={{ backgroundImage: SHINE, backgroundSize: '250% 100%', backgroundRepeat: 'no-repeat', WebkitBackgroundClip: 'text' }}
                            initial={{ backgroundPosition: '130% 0' }}
                            animate={{ backgroundPosition: '-30% 0' }}
                            transition={{ delay: 0.6, duration: 0.9, ease: 'easeInOut' }}
                        >
                            Cluaiz
                        </motion.span>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
