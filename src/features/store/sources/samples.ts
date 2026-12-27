import { AppWindow, FileText, Globe, Workflow } from '@cluaiz/ui/icon';
import type { StoreItem, StoreSource } from '../storeTypes';

/**
 * SAMPLE DATA. The only invented items of the Store: they show how a fuller App shelf looks while few apps exist.
 * They are in development builds only, carry a "Sample" mark, have no maker, version or numbers, and cannot be
 * installed or opened. Delete an entry when a real app takes its place.
 */
const sample = (id: string, name: string, summary: string, tags: string[], glyph: StoreItem['icon']['glyph']): StoreItem => ({
    key: `app:sample.${id}`, kind: 'app', id: `sample.${id}`, name, maker: '', summary, tags, icon: { glyph }, state: 'sample',
    place: { store: 'Apps', app: `sample.${id}` },
});

export const SAMPLE_ITEMS: StoreItem[] = import.meta.env.DEV ? [
    sample('forms', 'Sample: Forms', 'Build a form, share it and read the answers in one table.', ['Forms', 'Documents'], FileText),
    sample('site-check', 'Sample: Site check', 'Looks at the pages of a website and lists what is broken.', ['Web', 'Testing'], Globe),
    sample('approvals', 'Sample: Approvals', 'One list of everything that waits for a yes.', ['Workflow', 'Automation'], Workflow),
    sample('kiosk', 'Sample: Kiosk', 'A full screen chat for a tablet at a counter.', ['Chat'], AppWindow),
] : [];

export const sampleSource: StoreSource = { id: 'samples', read: () => ({ items: SAMPLE_ITEMS, loading: false }) };
