import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { toCssPx } from '../utils/toCssPx';
import { useZoom } from '../hooks/useZoom';
import { motionDuration, motionEase } from '../motion';

export type TooltipPosition = 'right' | 'top' | 'bottom' | 'bottom-end' | 'left';

export interface TooltipProps {
    children: React.ReactNode;
    /** Main text. */
    title: string;
    /** Second, muted line (for example a shortcut), or a few short rows. */
    subtitle?: React.ReactNode;
    /** Also shows it while the trigger has the keyboard focus; Escape hides it. Default: false. */
    showOnFocus?: boolean;
    disabled?: boolean;
    /** Preferred side; it flips to the other side when there is no room. Default: top. */
    position?: TooltipPosition;
    /** Ms the pointer rests on the trigger before the tooltip shows. Default: 0. */
    delay?: number;
    /** Draws the small arrow that points at the trigger. Default: true. */
    arrow?: boolean;
    /** Px between the trigger and the tooltip. Default: 8. */
    offset?: number;
    /** Class for the trigger wrapper. */
    className?: string;
}

type Side = 'top' | 'bottom' | 'right' | 'left';

interface CoordsState {
    x: number;
    y: number;
    arrowX: number;
    side: Side;
}

const PAD = 12;

/**
 * A hover label with an optional second line, drawn in a portal and kept inside the window. It has the look of
 * every floating surface (--radius-surface, solid border, --shadow-md) one fill step up (--bg-tertiary).
 */
export function Tooltip({ children, title, subtitle, showOnFocus = false, disabled = false, position = 'top', delay = 0, arrow = true, offset = 8, className = '' }: TooltipProps) {
    const [isVisible, setIsVisible] = useState(false);
    // The portal target (document.body) exists only in the browser. Server
    // renders and the first client render skip the portal; it mounts after hydration.
    const [mounted, setMounted] = useState(false);
    useEffect(() => { setMounted(true); }, []);
    const zoom = useZoom();
    const triggerRef = useRef<HTMLElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [coords, setCoords] = useState<CoordsState>({
        x: 0,
        y: 0,
        arrowX: 0,
        side: position === 'bottom' || position === 'bottom-end' ? 'bottom' : position === 'right' ? 'right' : position === 'left' ? 'left' : 'top'
    });

    const updateCoords = useCallback(() => {
        if (!triggerRef.current) return;
        const bounds = triggerRef.current.getBoundingClientRect();
        const rect = {
            left: toCssPx(bounds.left), right: toCssPx(bounds.right),
            top: toCssPx(bounds.top), bottom: toCssPx(bounds.bottom),
            width: toCssPx(bounds.width), height: toCssPx(bounds.height),
        };
        const viewW = toCssPx(window.innerWidth);
        const viewH = toCssPx(window.innerHeight);
        const tipW = tooltipRef.current ? tooltipRef.current.offsetWidth : 260;
        const tipH = tooltipRef.current ? tooltipRef.current.offsetHeight : 44;
        const centerX = rect.left + rect.width / 2;
        const clampX = (x: number) => Math.max(PAD, Math.min(viewW - tipW - PAD, x));

        let side: Side;
        let left: number;
        let top: number;
        if (position === 'right' || position === 'left') {
            const roomRight = viewW - rect.right - offset - PAD >= tipW;
            const roomLeft = rect.left - offset - PAD >= tipW;
            side = position === 'right' ? (roomRight || !roomLeft ? 'right' : 'left') : (roomLeft || !roomRight ? 'left' : 'right');
            left = side === 'right' ? rect.right + offset : rect.left - tipW - offset;
            top = rect.top + rect.height / 2 - tipH / 2;
        } else {
            const roomAbove = rect.top - offset - PAD >= tipH;
            const roomBelow = viewH - rect.bottom - offset - PAD >= tipH;
            side = position === 'top' ? (roomAbove || !roomBelow ? 'top' : 'bottom') : (roomBelow || !roomAbove ? 'bottom' : 'top');
            left = clampX(position === 'bottom-end' ? rect.right - tipW : centerX - tipW / 2);
            top = side === 'top' ? rect.top - tipH - offset : rect.bottom + offset;
        }
        top = Math.max(PAD, Math.min(viewH - tipH - PAD, top));
        const arrowX = Math.max(PAD, Math.min(tipW - PAD, centerX - left));

        setCoords({ x: Math.round(left), y: Math.round(top), arrowX: Math.round(arrowX), side });
    }, [position, offset]);

    useEffect(() => {
        if (isVisible) {
            updateCoords();
            // Re-measure after element is mounted to get exact DOM dimensions
            const raf = requestAnimationFrame(() => {
                updateCoords();
            });
            const handleScroll = () => setIsVisible(false);
            window.addEventListener('scroll', handleScroll, true);
            window.addEventListener('resize', updateCoords);
            return () => {
                cancelAnimationFrame(raf);
                window.removeEventListener('scroll', handleScroll, true);
                window.removeEventListener('resize', updateCoords);
            };
        }
    }, [isVisible, updateCoords, zoom]);

    useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

    const show = () => {
        if (disabled) return;
        if (timer.current) clearTimeout(timer.current);
        if (delay > 0) {
            timer.current = setTimeout(() => { updateCoords(); setIsVisible(true); }, delay);
        } else {
            updateCoords();
            setIsVisible(true);
        }
    };
    const hide = () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        setIsVisible(false);
    };

    return (
        <span
            ref={triggerRef as any}
            className={`relative inline-flex items-center align-middle cursor-pointer ${className}`}
            onMouseEnter={show}
            onMouseLeave={hide}
            onFocus={showOnFocus ? event => { if (event.target.matches(':focus-visible')) show(); } : undefined}
            onBlur={showOnFocus ? hide : undefined}
            onKeyDown={showOnFocus ? event => { if (event.key === 'Escape') hide(); } : undefined}
        >
            {children}

            {!disabled && mounted && createPortal(
                <AnimatePresence>
                    {isVisible && (
                        <motion.div
                            ref={tooltipRef}
                            role="tooltip"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: motionDuration.fast, ease: motionEase.standard }}
                            style={{
                                position: 'fixed',
                                left: coords.x,
                                top: coords.y,
                                maxWidth: 'min(420px, calc(100vw / var(--app-zoom, 1) - 24px))',
                                zIndex: 'var(--z-tooltip)' as unknown as number,
                                fontFamily: 'var(--font-family)',
                            }}
                            className="ui-tooltip transition-none"
                        >
                            <div className="text-[var(--text-primary)] font-semibold text-2xs break-words leading-tight">
                                {title}
                            </div>
                            {subtitle && (
                                <div className="text-[var(--text-muted)] text-2xs mt-0.5 leading-snug">
                                    {subtitle}
                                </div>
                            )}
                            {arrow && (
                                <span
                                    aria-hidden="true"
                                    data-side={coords.side}
                                    className="ui-tooltip-arrow"
                                    style={coords.side === 'top' || coords.side === 'bottom' ? { left: coords.arrowX } : undefined}
                                />
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </span>
    );
}
