import type { ReactNode } from 'react';

/** What the toast is about. It picks the icon and the status colour (--status-* or --accent-color). */
export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'prompt' | 'loading';

/** Which corner or edge of the window the toast stack sits in. */
export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

/** Why a toast closed; passed to `onDismiss`. */
export type ToastCloseReason = 'timeout' | 'swipe' | 'action' | 'cancel' | 'close' | 'escape';

/** The main button of a toast. A click runs `onClick` and closes the toast. */
export interface ToastAction {
    label: string;
    onClick: () => void;
    /** Draws the button with the destructive look. */
    isDestructive?: boolean;
    /** primary (default) is the accent button, secondary the quiet one. */
    variant?: 'primary' | 'secondary';
}

/** The second, quiet button ("Not now", "Undo"). A click runs `onClick` when set and closes the toast. */
export interface ToastCancel {
    label: string;
    onClick?: () => void;
}

/** Everything `toast(message, options)` accepts. Every field is optional. */
export interface ToastOptions {
    /** Default 'info'. */
    type?: ToastType;
    /** Bold first line. Without it the message is the first line. */
    title?: string;
    /** Extra line under the message. */
    description?: string;
    action?: ToastAction;
    cancel?: ToastCancel;
    /** Ms before it closes by itself. 0 keeps it until closed. Default 4000; prompt 0; loading always stays. */
    duration?: number;
    /** Shows the close button and allows Escape and swipe. Default true; loading toasts are never dismissible. */
    dismissible?: boolean;
    /** Swipe toward the screen edge to close. Default true; needs dismissible. */
    swipe?: boolean;
    /** Overrides the container's position for this toast. */
    position?: ToastPosition;
    /** A custom icon, or false for no icon. Default: the icon of the type. */
    icon?: ReactNode | false;
    /** Shows the close (X) button. Default true. With false the toast still closes on Escape, swipe and its timer
     *  when it is dismissible; only the button is hidden. */
    closeButton?: boolean;
    /** Shows the spinning loader of a loading toast. Default true. With false a loading toast has no icon. */
    spinner?: boolean;
    /** Called once when the toast closes, with the reason. */
    onDismiss?: (reason: ToastCloseReason) => void;
}

/** One toast in the store. */
export interface ToastItemData extends Omit<ToastOptions, 'type'> {
    id: string;
    type: ToastType;
    message: string;
}
