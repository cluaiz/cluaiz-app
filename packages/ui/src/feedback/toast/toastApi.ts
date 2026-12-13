import { useToastStore } from './useToastStore';
import type { ToastAction, ToastItemData, ToastOptions } from './toastTypes';

type Shortcut = (message: string, options?: Omit<ToastOptions, 'type'>) => string;

interface ToastApi {
    /** Shows a toast and returns its id. `options.type` picks the look (default 'info'). */
    (message: string, options?: ToastOptions): string;
    success: Shortcut;
    error: Shortcut;
    warning: Shortcut;
    info: Shortcut;
    /** A toast with an action button. It stays until closed unless a duration is given. */
    prompt: (message: string, action: ToastAction, options?: Omit<ToastOptions, 'type' | 'action'>) => string;
    /** A spinner toast that stays until it is updated or dismissed. */
    loading: Shortcut;
    /** Changes a toast on screen, for example loading to success. */
    update: (id: string, updates: Partial<Omit<ToastItemData, 'id'>>) => void;
    /** A loading toast that turns into a success or error toast when the promise settles. */
    promise: <T>(
        promise: Promise<T> | (() => Promise<T>),
        msgs: {
            loading: string;
            success: string | ((data: T) => string);
            error: string | ((err: any) => string);
        },
        options?: Omit<ToastOptions, 'type'>
    ) => Promise<T>;
    dismiss: (id: string) => void;
    clear: () => void;
}

const show = (message: string, options: ToastOptions = {}): string => {
    const { type = 'info', ...rest } = options;
    return useToastStore.getState().addToast({ ...rest, type, message });
};

/**
 * The one way to show a notice in the App and in extensions: `toast(message, options)` or a shortcut
 * (`toast.success`, `toast.error`, ...). Every toast is drawn by the one `ToastContainer` at the app root.
 */
export const toast: ToastApi = Object.assign(show, {
    success: (message: string, options?: Omit<ToastOptions, 'type'>) => show(message, { ...options, type: 'success' }),
    error: (message: string, options?: Omit<ToastOptions, 'type'>) => show(message, { ...options, type: 'error' }),
    warning: (message: string, options?: Omit<ToastOptions, 'type'>) => show(message, { ...options, type: 'warning' }),
    info: (message: string, options?: Omit<ToastOptions, 'type'>) => show(message, { ...options, type: 'info' }),
    prompt: (message: string, action: ToastAction, options?: Omit<ToastOptions, 'type' | 'action'>) =>
        // Prompts do not close by themselves unless a duration is given.
        show(message, { ...options, type: 'prompt', action, duration: options?.duration ?? 0 }),
    loading: (message: string, options?: Omit<ToastOptions, 'type'>) => show(message, { ...options, type: 'loading' }),
    update: (id: string, updates: Partial<Omit<ToastItemData, 'id'>>) => {
        useToastStore.getState().updateToast(id, updates);
    },
    promise: async <T>(
        promise: Promise<T> | (() => Promise<T>),
        msgs: {
            loading: string;
            success: string | ((data: T) => string);
            error: string | ((err: any) => string);
        },
        options?: Omit<ToastOptions, 'type'>
    ): Promise<T> => {
        const id = toast.loading(msgs.loading, options);
        try {
            const res = await (typeof promise === 'function' ? promise() : promise);
            const successMsg = typeof msgs.success === 'function' ? msgs.success(res) : msgs.success;
            toast.update(id, { type: 'success', message: successMsg, duration: options?.duration ?? 4000 });
            return res;
        } catch (err: any) {
            const errorMsg = typeof msgs.error === 'function' ? msgs.error(err) : (err?.message || msgs.error);
            toast.update(id, { type: 'error', message: errorMsg, duration: options?.duration ?? 5000 });
            throw err;
        }
    },
    dismiss: (id: string) => {
        useToastStore.getState().removeToast(id);
    },
    clear: () => {
        useToastStore.getState().clearToasts();
    },
});
