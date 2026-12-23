import type { ComponentType } from 'react';
import { Link2 } from '@cluaiz/ui/icon';
import { Field } from '@cluaiz/ui/form';
import { Input } from '@cluaiz/ui/input';
import { httpsUrl, type Source } from './record';

/** Where a source is added or used: the home's own folder, and its project (Personal has none) */
export interface Home { base: string; projectId?: string; name: string }
type Common = Omit<Extract<Source, { kind: 'link' }>, 'kind' | 'url'>;
export interface FieldsProps<T> { draft: T; set: (part: Partial<T>) => void; home: Home }
/** One kind of source in the Add dialog: its fields, what is wrong with them, and the record they make */
export interface Kind<T> {
    id: Source['kind']; label: string; text: string; icon: ComponentType<{ className?: string }>;
    empty: T;
    Fields: ComponentType<FieldsProps<T>>;
    problem: (draft: T) => string | null;
    make: (common: Common, draft: T, home: Home) => Promise<Source> | Source;
    /** Where it points, for its row */
    where: (source: Source) => string;
}

const link: Kind<{ url: string }> = {
    id: 'link', label: 'Link', text: 'An address to keep, with a note', icon: Link2, empty: { url: '' },
    Fields: ({ draft, set }) => <Field label="Address" required>
        <Input sizeVariant="sm" value={draft.url} placeholder="https://example.com/guide" onChange={event => set({ url: event.target.value })} />
    </Field>,
    problem: draft => httpsUrl(draft.url) ? null : 'Type an address that starts with https://',
    make: (common, draft) => ({ ...common, kind: 'link', url: httpsUrl(draft.url)!.href }),
    where: source => source.kind === 'link' ? source.url : '',
};

// Each kind keeps its own draft type; the dialog only passes a kind's draft back to the same kind
export const KINDS = [link] as unknown as Kind<object>[];
export const kindOf = (source: Source) => KINDS.find(kind => kind.id === source.kind) ?? KINDS[0];
