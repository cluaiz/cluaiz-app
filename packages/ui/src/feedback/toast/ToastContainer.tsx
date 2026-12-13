import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion, useReducedMotion as useSystemReducedMotion } from 'framer-motion';
import { motionDuration, motionEase } from '../../motion/tokens';
import { useReducedMotion } from '../../motion/useReducedMotion';
import { useToastStore } from './useToastStore';
import { Toast } from './Toast';
import type { ToastItemData, ToastPosition } from './toastTypes';

const POSITIONS: ToastPosition[] = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];

// Where each stack sits. A top stack puts the newest toast on top, a bottom stack at the bottom, so the
// newest one is always nearest the edge.
const PLACE: Record<ToastPosition, string> = {
    'top-left': 'top-xl left-xl flex-col-reverse',
    'top-center': 'top-xl left-1/2 -translate-x-1/2 flex-col-reverse',
    'top-right': 'top-xl right-xl flex-col-reverse',
    'bottom-left': 'bottom-xl left-xl flex-col',
    'bottom-center': 'bottom-xl left-1/2 -translate-x-1/2 flex-col',
    'bottom-right': 'bottom-xl right-xl flex-col',
};

const EASE = [...motionEase.standard] as [number, number, number, number];

// Only the first mounted container draws, so a page that renders its own container inside an App that
// already has one (the SDK showcase inside the App) does not show every toast twice.
let mounted: number[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
};
const firstMounted = () => mounted[0];

export interface ToastContainerProps {
    /** Where toasts without their own `position` go. Default 'bottom-right'. */
    position?: ToastPosition;
}

/**
 * Draws every toast from the store. Render it once near the app root; then `toast(...)` works from anywhere.
 */
export const ToastContainer: React.FC<ToastContainerProps> = ({ position = 'bottom-right' }) => {
    // A module counter, not useId: the showcase is its own React root, where useId repeats the App's ids.
    const [id] = useState(() => ++nextId);
    useEffect(() => {
        mounted = [...mounted, id];
        notify();
        return () => {
            mounted = mounted.filter((m) => m !== id);
            notify();
        };
    }, [id]);
    const active = useSyncExternalStore(subscribe, firstMounted, () => undefined) === id;
    const toasts = useToastStore((state) => state.toasts);
    const removeToast = useToastStore((state) => state.removeToast);
    const reduce = useReducedMotion() || !!useSystemReducedMotion();
    const transition = { duration: reduce ? 0 : motionDuration.normal, ease: EASE };

    if (!active) return null;

    const stacks = new Map<ToastPosition, ToastItemData[]>();
    for (const t of toasts) {
        const at = t.position ?? position;
        stacks.set(at, [...(stacks.get(at) ?? []), t]);
    }

    return (
        <>
            {POSITIONS.filter((p) => stacks.has(p)).map((p) => {
                const from = p.startsWith('top') ? '-100%' : '100%';
                return (
                    <div
                        key={p}
                        role="region"
                        aria-label="Notifications"
                        aria-live="polite"
                        data-position={p}
                        className={`pointer-events-none fixed z-toast flex w-[calc(100vw-2*var(--space-xl))] max-w-sm gap-sm ${PLACE[p]}`}
                    >
                        <AnimatePresence mode="popLayout" initial={false}>
                            {stacks.get(p)!.map((t) => (
                                <motion.div
                                    key={t.id}
                                    layout={!reduce}
                                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: from }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: from }}
                                    transition={transition}
                                    className="w-full"
                                >
                                    <Toast toast={t} position={p} onClose={() => removeToast(t.id)} />
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </div>
                );
            })}
        </>
    );
};
