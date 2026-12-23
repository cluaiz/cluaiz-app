import type { ComponentType, ReactNode } from 'react';
import { Field } from '@cluaiz/ui/form';
import { Input } from '@cluaiz/ui/input';
import { ApiFields } from './ApiFields';
import { apiProblem, forgetKey, keepKey, type ApiDraft } from './apiKey';
import { pagesOf, siteOf, siteProblem, type SiteDraft } from './crawl';
import { SiteFields } from './SiteFields';
import { httpsUrl, type Source } from './record';

/** Where a source is added or used: the home's own folder, and its project (Personal has none) */
export interface Home { base: string; projectId?: string; name: string }
type Common = Omit<Extract<Source, { kind: 'link' }>, 'kind' | 'url'>;
/** `name` stands under the address and `note` with the options: the dialog keeps both, the same for every kind */
export interface FieldsProps<T> { draft: T; set: (part: Partial<T>) => void; home: Home; name?: ReactNode; note?: ReactNode }
/** One kind of source and its Add dialog: its fields, what is wrong with them, and the record they make */
export interface Kind<T> {
    id: Source['kind']; label: string; add: string; text: string;
    empty: T;
    Fields: ComponentType<FieldsProps<T>>;
    /** The address typed so far, for a first name */
    address: (draft: T) => string;
    problem: (draft: T) => string | null;
    make: (common: Common, draft: T, home: Home) => Promise<Source> | Source;
    /** Takes back what it keeps outside its folder; runs before the folder is removed */
    release?: (source: Source, home: Home) => Promise<void>;
    /** Where it points, for its folder */
    where: (source: Source) => string;
}

const link: Kind<{ url: string }> = {
    id: 'link', label: 'Link', add: 'Add link', text: 'An address to keep, with a note', empty: { url: '' },
    Fields: ({ draft, set, name, note }) => <><Field label="Address" required description="Such as https://example.com/guide">
        <Input sizeVariant="sm" value={draft.url} onChange={event => set({ url: event.target.value })} />
    </Field>{name}{note}</>,
    address: draft => draft.url,
    problem: draft => httpsUrl(draft.url) ? null : 'Type an address that starts with https://',
    make: (common, draft) => ({ ...common, kind: 'link', url: httpsUrl(draft.url)!.href }),
    where: source => source.kind === 'link' ? source.url : '',
};

export const NEW_SITE: SiteDraft = { start: '', sitemap: '', include: '', exclude: '', depth: 1, max_pages: 20, found: null, chosen: [] };
const website: Kind<SiteDraft> = {
    id: 'website', label: 'Website', add: 'Add website', text: 'Pages of a website, copied for chats to read', empty: NEW_SITE,
    Fields: SiteFields, address: draft => draft.start,
    problem: draft => siteProblem(draft) ?? (!draft.found ? 'Find its pages first, then pick the ones to keep' : !draft.chosen.length ? 'Pick at least one page' : null),
    make: (common, draft) => ({ ...common, kind: 'website', website: { ...siteOf(draft), pages: pagesOf(draft) } }),
    where: source => source.kind === 'website' ? `${source.website.pages.length} ${source.website.pages.length === 1 ? 'page' : 'pages'} of ${new URL(source.website.start).host}` : '',
};

const api: Kind<ApiDraft> = {
    id: 'api', label: 'API', add: 'Add API', text: 'An external service, with its endpoints',
    empty: { base: '', sign_in: 'none', methods: ['GET'], secret: '', parameter: '' },
    Fields: ApiFields, address: draft => draft.base, problem: apiProblem,
    make: async (common, draft, home) => ({ ...common, kind: 'api', api: { base: httpsUrl(draft.base)!.href.replace(/\/+$/, ''), sign_in: draft.sign_in,
        methods: draft.methods, endpoints: [], connection: await keepKey(home, common.id, draft) } }),
    release: async (source, home) => { if (source.kind === 'api') await forgetKey(home, source.api.connection); },
    where: source => source.kind === 'api' ? source.api.base : '',
};

// Each kind keeps its own draft type; the dialog only passes a kind's draft back to the same kind
export const KINDS = [website, api, link] as unknown as Kind<object>[];
export const kindOf = (source: Source) => KINDS.find(kind => kind.id === source.kind) ?? KINDS[0];
