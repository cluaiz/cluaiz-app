import type { WidgetSource } from './source.ts';

/** Sample records are only for a developer who asks for them in the address: `?widget-sample=1` in a development build */
export const previewAsked = (address: string, development: boolean): boolean =>
    development && new URLSearchParams(address).get('widget-sample') === '1';

let shown = false;
const listeners = new Set<() => void>();
/** The button "Show sample data" of a development build. It holds until the App is loaded again. */
export const sampleShown = { get: () => shown, set(next: boolean) { shown = next; listeners.forEach(tell => tell()); }, subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; } };

/** The real server, unless `preview` is true. An error of the server never leads to sample records. */
export async function openWidgetSource(preview: boolean): Promise<WidgetSource> {
    if (preview) return (await import('./sampleSource.ts')).createSampleSource();
    const [{ createCepSource }, { callCep }] = await Promise.all([import('./cepSource.ts'), import('../../../api/client/cep')]);
    return createCepSource((method, params, options) => callCep(method, params, options));
}
