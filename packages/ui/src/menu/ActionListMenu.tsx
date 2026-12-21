import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { motion } from 'framer-motion';
import { X as AnimatedX } from '../icon/animated/x';
import { toCssPx } from '../utils/toCssPx';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';

export interface MenuAction {
    id: string;
    label: string;
    /** Left out in a menu drawn with `showIcons={false}` */
    icon?: React.ComponentType<{ size?: number; className?: string }>;
    /** Text colour class, e.g. for a destructive action */
    color?: string;
    /** A line above this action */
    divider?: boolean;
    disabled?: boolean;
    /** Shown at the right, e.g. a shortcut */
    hint?: string;
    /** A shortcut drawn as key caps at the right, one per key (`['Ctrl', 'C']`); used in place of `hint` */
    keys?: string[];
    /** Draws the row in --status-error (a destructive action). */
    danger?: boolean;
}

export interface ActionListMenuProps {
    x: number;
    y: number;
    isOpen: boolean;
    /** Heading of the menu; leave it empty for a menu without a header. */
    title?: string;
    actions: MenuAction[];
    onAction: (id: string) => void;
    onClose: () => void;
    /** Shows the close button in the header. Default: true. */
    showClose?: boolean;
    /** Shows the icons of the rows. Default: true. */
    showIcons?: boolean;
    /** Panel width in px. Default: 224. */
    width?: number;
    /** Extra classes on the panel. */
    className?: string;
}

const cn = (...classes: (string | boolean | undefined | null)[]) => classes.filter(Boolean).join(' ');
const EDGE = 8;

/**
 * A titled list of actions at the pointer (the chat's right-click menu), closed by a click outside, Escape or a
 * chosen row. It has the Dropdown look: a floating surface (.ui-surface, --radius-surface, solid border,
 * --shadow-md, --space-1 padding) and Dropdown rows (.ui-dd-item: --control-h-sm tall, --radius-surface-inner,
 * hover --state-hover). It is placed at the pointer and moved back inside the window when it would overflow.
 */
export function ActionListMenu({ x, y, isOpen, title = '', actions, onAction, onClose, showClose = true, showIcons = true, width = 224, className = '' }: ActionListMenuProps) {
    const menuRef = useRef<HTMLDivElement>(null);
    const reduce = useReducedMotion();
    const [pos, setPos] = useState({ left: x, top: y });

    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) onClose();
        };
        const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey, true);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey, true);
        };
    }, [isOpen, onClose]);

    // Measure the drawn menu and keep it EDGE px inside the window.
    useLayoutEffect(() => {
        if (!isOpen) return;
        const el = menuRef.current;
        const w = el ? el.offsetWidth : width;
        const h = el ? el.offsetHeight : 0;
        const viewW = toCssPx(window.innerWidth);
        const viewH = toCssPx(window.innerHeight);
        setPos({
            left: Math.max(EDGE, Math.min(x, viewW - w - EDGE)),
            top: Math.max(EDGE, Math.min(y, viewH - h - EDGE)),
        });
    }, [isOpen, x, y, width, actions.length]);

    if (!isOpen || typeof document === 'undefined') return null;
    const hasHeader = Boolean(title) || showClose;

    return ReactDOM.createPortal(
        <motion.div
            ref={menuRef}
            role="menu"
            aria-label={title || undefined}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduce ? 0 : motionDuration.fast, ease: motionEase.standard }}
            style={{ position: 'fixed', top: pos.top, left: pos.left, width, zIndex: 'var(--z-tooltip)' as unknown as number, transformOrigin: 'top left' }}
            className={cn('ui-surface flex flex-col gap-0.5 p-[var(--surface-p)] select-none', className)}
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
        >
            {hasHeader && (
                <>
                    <div className="ui-surface-header">
                        <span className="truncate">{title}</span>
                        {showClose && (
                            <button type="button" aria-label="Close" onClick={onClose}
                                className="inline-flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer">
                                <AnimatedX size={14} animateOnHover />
                            </button>
                        )}
                    </div>
                    <div className="ui-dd-separator" style={{ marginTop: 0 }} />
                </>
            )}

            {actions.map(act => (
                <React.Fragment key={act.id}>
                    {act.divider && <div className="ui-dd-separator" role="separator" />}
                    <button
                        type="button"
                        role="menuitem"
                        disabled={act.disabled}
                        aria-disabled={act.disabled || undefined}
                        data-danger={act.danger || undefined}
                        onClick={() => { onAction(act.id); onClose(); }}
                        className={cn('ui-dd-item', act.color)}
                    >
                        {showIcons && act.icon && <span className="ui-dd-item-icon"><act.icon size={14} className={act.color} /></span>}
                        <span className="ui-dd-item-label flex-1">{act.label}</span>
                        {act.keys ? <span className="ui-dd-item-keys">{act.keys.map(key => <kbd key={key} className="ui-kbd">{key}</kbd>)}</span>
                            : act.hint && <span className="ui-dd-item-hint">{act.hint}</span>}
                    </button>
                </React.Fragment>
            ))}
        </motion.div>,
        document.body
    );
}
