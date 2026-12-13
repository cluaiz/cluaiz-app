import { useEffect } from 'react';
import { toast } from './toast';
import type { ToastAction } from './toastTypes';

/**
 * Shows a toast each time `message` changes to a new non-empty value: an error from a request, a warning
 * from a state change. It replaces inline alert banners, so every notice in the App is one toast.
 * Nothing is shown while `message` is empty, null or undefined.
 */
export function useToastWhen(
    message: string | null | undefined,
    type: 'error' | 'warning' | 'info' | 'success' = 'error',
    options?: { title?: string; action?: ToastAction; duration?: number }
): void {
    const title = options?.title;
    useEffect(() => {
        if (!message) return;
        toast[type](message, { title, action: options?.action, duration: options?.duration });
        // Only a new message raises a new toast; a new options object alone does not.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [message, type, title]);
}
