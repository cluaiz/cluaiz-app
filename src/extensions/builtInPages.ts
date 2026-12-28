import type { ComponentType } from 'react';
import { workspaceExtensions } from './bundled';

/** The pages of the App itself that are registered as extensions (Projects and the Library). They have no grants, nothing to start and
 *  nothing to clean up, so a page that was loaded once is drawn at once the next time. */
const known = new Map<string, ComponentType>(), loading = new Map<string, Promise<ComponentType>>();
const keyOf = (id: string, viewId: string) => `${id}/${viewId}`;

export const isBuiltInPage = (id: string): boolean => {
    const entry = workspaceExtensions.get(id);
    return Boolean(entry?.builtIn && !entry.grants.length);
};
export const builtInPage = (id: string, viewId: string): ComponentType | undefined => known.get(keyOf(id, viewId));

export function loadBuiltInPage(id: string, viewId: string): Promise<ComponentType> {
    const key = keyOf(id, viewId);
    let read = loading.get(key);
    if (!read) {
        read = workspaceExtensions.loadView(id, viewId).then(({ View }) => {
            known.set(key, View as ComponentType);
            return View as ComponentType;
        });
        loading.set(key, read);
        // The next opening tries again
        read.catch(() => loading.delete(key));
    }
    return read;
}

/** Loads these pages when the App has nothing else to do. Gives back what stops it. */
export function loadBuiltInPagesWhenIdle(): () => void {
    const load = () => { for (const { id } of workspaceExtensions.list()) if (isBuiltInPage(id)) void loadBuiltInPage(id, 'main').catch(() => undefined); };
    if (typeof requestIdleCallback === 'function') {
        const waiting = requestIdleCallback(load, { timeout: 4000 });
        return () => cancelIdleCallback(waiting);
    }
    const waiting = setTimeout(load, 1500);
    return () => clearTimeout(waiting);
}
