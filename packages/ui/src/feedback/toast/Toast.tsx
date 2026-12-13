import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion as useSystemReducedMotion } from 'framer-motion';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { Icons as AnimatedIcons } from '../../../../sdk/src/icons/animated';
import { Button } from '../../button/Button';
import { IconButton } from '../../button/IconButton';
import { motionDuration, motionEase } from '../../motion/tokens';
import { useReducedMotion } from '../../motion/useReducedMotion';
import type { ToastCloseReason, ToastItemData, ToastPosition, ToastType } from './toastTypes';

const { AlertCircle, CheckCircle2, AlertTriangle, Info, Loader2, HelpCircle } = AnimatedIcons;

/** Status colour of each type: a token, never a raw value (packages/ui/FOUNDATION.md). */
const TONE: Record<ToastType, string> = {
    success: 'var(--status-success)',
    error: 'var(--status-error)',
    warning: 'var(--status-warning)',
    info: 'var(--status-info)',
    loading: 'var(--status-info)',
    prompt: 'var(--accent-color)',
};

const ICON: Record<ToastType, React.ReactNode> = {
    success: <CheckCircle2 className="size-full" />,
    error: <AlertCircle className="size-full" />,
    warning: <AlertTriangle className="size-full" />,
    info: <Info className="size-full" />,
    loading: <Loader2 className="size-full animate-spin" />,
    prompt: <HelpCircle className="size-full" />,
};

// Swipe physics, unchanged from the earlier SwipeToast: a flick faster than FLICK px/ms or a drag past
// SWIPE_DISTANCE closes; a pull the other way is held back by a rubber band of RESIST_PX.
const EASE = [...motionEase.standard] as [number, number, number, number];
const FLICK = 0.11;
const DEAD_ZONE = 3;
const RESIST_PX = 24;
const SWIPE_DISTANCE = 40;
const SETTLE_BOUNCE = 0.2;

type Sample = [number, number];
const rubberband = (over: number, dim: number, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
const velocityOf = (hist: Sample[]) => {
    if (hist.length < 2) return 0;
    const [t0, y0] = hist[0];
    const [t1, y1] = hist[hist.length - 1];
    return performance.now() - t1 > 100 ? 0 : (y1 - y0) / Math.max(1, t1 - t0);
};

/** Ms the toast stays. Loading always stays; prompt stays unless a duration is given; the rest 4000. */
export function toastDuration(t: Pick<ToastItemData, 'type' | 'duration'>): number {
    if (t.type === 'loading') return 0;
    const d = t.duration ?? (t.type === 'prompt' ? 0 : 4000);
    return d > 0 ? d : 0;
}

export interface ToastProps {
    toast: ToastItemData;
    /** Where its stack sits; a top stack swipes up, a bottom stack swipes down. Default 'bottom-right'. */
    position?: ToastPosition;
    /** Called once when the toast should leave. The container removes it from the store. */
    onClose: (reason: ToastCloseReason) => void;
}

/**
 * One toast card. It is drawn by `ToastContainer`; app code calls `toast(...)` instead of rendering it.
 * A line at the bottom shows the time left; pointer hover, keyboard focus, a drag or a hidden window pause it.
 */
export const Toast: React.FC<ToastProps> = ({ toast: t, position = 'bottom-right', onClose }) => {
    const reduce = useReducedMotion() || !!useSystemReducedMotion();
    const dir = position.startsWith('top') ? -1 : 1;
    const duration = toastDuration(t);
    const dismissible = t.type !== 'loading' && t.dismissible !== false;
    const swipe = dismissible && t.swipe !== false;
    const tone = TONE[t.type];
    const icon = t.icon === false ? null : (t.icon ?? ICON[t.type]);
    const heading = t.title || t.message;
    const body = t.title ? t.message : undefined;

    const y = useMotionValue(0);
    const fade = useMotionValue(1);
    const cardRef = useRef<HTMLDivElement>(null);
    const fuseRef = useRef<HTMLElement>(null);
    const anim = useRef<Animation | null>(null);
    const drag = useRef<{ id: number; startY: number; grab: number | null; moved: boolean; hist: Sample[] } | null>(null);
    const flags = useRef({ hover: false, interacting: false, focus: false, hidden: false });
    const closed = useRef(false);
    const [swiping, setSwiping] = useState(false);
    const latest = useRef({ onClose, t });
    latest.current = { onClose, t };

    const close = (reason: ToastCloseReason) => {
        if (closed.current) return;
        closed.current = true;
        anim.current?.pause();
        latest.current.t.onDismiss?.(reason);
        latest.current.onClose(reason);
    };
    const syncFuse = () => {
        const a = anim.current;
        if (!a) return;
        const f = flags.current;
        if (f.hover || f.interacting || f.focus || f.hidden) a.pause();
        else if (a.playState === 'paused') a.play();
    };

    // The time-left line burns down over `duration`; when it ends the toast closes. A new type or duration
    // (loading turned into success) starts it again.
    useEffect(() => {
        if (duration <= 0 || !fuseRef.current || typeof fuseRef.current.animate !== 'function') return undefined;
        const a = fuseRef.current.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
            duration,
            easing: 'linear',
            fill: 'forwards',
        });
        a.onfinish = () => close('timeout');
        anim.current = a;
        syncFuse();
        return () => {
            a.onfinish = null;
            a.cancel();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [duration, t.type]);

    useEffect(() => {
        const onVisibility = () => {
            flags.current.hidden = document.hidden;
            syncFuse();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const swipeOut = (dy: number, v: number) => {
        anim.current?.pause();
        if (!reduce && cardRef.current) {
            animate(y, dy + dir * cardRef.current.offsetHeight, { type: 'spring', duration: 0.3, bounce: 0, velocity: v * 1000 });
        }
        animate(fade, 0, { duration: motionDuration.normal, ease: EASE }).then(() => close('swipe'));
    };

    const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 || !swipe || drag.current || closed.current || (e.target as HTMLElement).closest('button')) return;
        try {
            cardRef.current?.setPointerCapture(e.pointerId);
        } catch {}
        y.stop();
        drag.current = { id: e.pointerId, startY: e.clientY, grab: null, moved: false, hist: [[performance.now(), y.get()]] };
        flags.current.interacting = true;
        syncFuse();
    };
    const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (d.grab === null) {
            if (Math.abs(e.clientY - d.startY) < DEAD_ZONE) return;
            d.grab = e.clientY - y.get();
            setSwiping(true);
        }
        // Work in "toward the edge" units: positive is away from the screen centre for both stacks.
        const raw = (e.clientY - d.grab) * dir;
        const next = (raw >= 0 ? raw : rubberband(raw, RESIST_PX)) * dir;
        y.set(next);
        d.moved = true;
        d.hist.push([performance.now(), next * dir]);
        if (d.hist.length > 4) d.hist.shift();
    };
    const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        setSwiping(false);
        try {
            cardRef.current?.releasePointerCapture(e.pointerId);
        } catch {}
        flags.current.interacting = false;
        const out = y.get() * dir;
        const v = velocityOf(d.hist);
        if (out > 0 && (v > FLICK || (out >= SWIPE_DISTANCE && v >= 0))) {
            swipeOut(y.get(), v * dir);
            return;
        }
        if (d.moved) {
            animate(
                y,
                0,
                reduce
                    ? { duration: motionDuration.normal, ease: EASE }
                    : { type: 'spring', duration: 0.5, bounce: SETTLE_BOUNCE, velocity: v * dir * 1000 }
            );
        }
        syncFuse();
    };

    return (
        <motion.div
            ref={cardRef}
            role={t.type === 'error' ? 'alert' : 'status'}
            aria-atomic="true"
            tabIndex={0}
            data-type={t.type}
            data-swiping={swiping ? '' : undefined}
            style={{ y, opacity: fade, ['--toast-tone' as string]: tone }}
            className={`pointer-events-auto relative flex w-full items-start gap-sm overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md text-[var(--text-primary)] shadow-[var(--shadow-md)] outline-none select-none focus-visible:border-[var(--accent-color)] ${swipe ? 'cursor-grab touch-none data-[swiping]:cursor-grabbing' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerEnter={e => {
                if (e.pointerType === 'mouse') {
                    flags.current.hover = true;
                    syncFuse();
                }
            }}
            onPointerLeave={e => {
                if (e.pointerType === 'mouse') {
                    flags.current.hover = false;
                    syncFuse();
                }
            }}
            onFocus={() => {
                flags.current.focus = true;
                syncFuse();
            }}
            onBlur={e => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    flags.current.focus = false;
                    syncFuse();
                }
            }}
            onKeyDown={e => {
                if (e.key === 'Escape' && dismissible) {
                    e.stopPropagation();
                    close('escape');
                }
            }}
        >
            {icon ? (
                <span aria-hidden="true" className="inline-flex size-[var(--icon-md)] flex-none" style={{ color: tone }}>
                    {icon}
                </span>
            ) : null}
            <div className="flex min-w-0 flex-auto flex-col gap-xs">
                <span className="text-base font-medium break-words">{heading}</span>
                {body ? <span className="text-sm text-[var(--text-secondary)] break-words">{body}</span> : null}
                {t.description ? <span className="text-sm text-[var(--text-muted)] break-words">{t.description}</span> : null}
                {t.action || t.cancel ? (
                    <div className="mt-xs flex flex-wrap items-center gap-sm">
                        {t.action ? (
                            <Button
                                type="button"
                                size="sm"
                                variant={t.action.isDestructive ? 'destructive' : t.action.variant === 'secondary' ? 'secondary' : 'default'}
                                onClick={() => {
                                    latest.current.t.action?.onClick();
                                    close('action');
                                }}
                            >
                                {t.action.label}
                            </Button>
                        ) : null}
                        {t.cancel ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    latest.current.t.cancel?.onClick?.();
                                    close('cancel');
                                }}
                            >
                                {t.cancel.label}
                            </Button>
                        ) : null}
                    </div>
                ) : null}
            </div>
            {dismissible ? (
                <IconButton aria-label="Close" size="xs" className="-mr-xs -mt-xs flex-none" onClick={() => close('close')}>
                    <HugeiconsIcon icon={Cancel01Icon} className="size-[var(--icon-xs)]" strokeWidth={2.5} />
                </IconButton>
            ) : null}
            <i
                ref={fuseRef}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--toast-tone)] ${duration > 0 ? '' : 'hidden'}`}
            />
        </motion.div>
    );
};
