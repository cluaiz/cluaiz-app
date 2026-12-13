import { useEffect } from 'react';
import { toast } from './toastApi';
import type { ToastOptions } from './toastTypes';

/**
 * Shows a toast each time `message` changes to a new non-empty value: an error from a request, a warning
 * from a state change. It replaces inline alert banners, so every notice in the App is one toast.
 * Nothing is shown while `message` is empty, null or undefined.
 */
export function useToastWhen(
    message: string | null | undefined,
    type: 'error' | 'warning' | 'info' | 'success' = 'error',
    options?: Omit<ToastOptions, 'type'>
): void {
    const title = options?.title;
    useEffect(() => {
        if (!message) return;
        toast(message, { ...options, type });
        // Only a new message raises a new toast; a new options object alone does not.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [message, type, title]);
}
