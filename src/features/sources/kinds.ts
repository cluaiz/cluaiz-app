import { apiProblem, forgetKey, keepKey, type ApiDraft } from './apiKey';
import { pagesOf, siteOf, siteProblem, type SiteDraft } from './crawl';
import { httpsUrl, typedUrl, type Source } from './record';

/** Where a source is added or used: the home's own folder, and its project (Personal has none) */
export interface Home { base: string; projectId?: string; name: string }
type Common = Omit<Extract<Source, { kind: 'link' }>, 'kind' | 'url'>;
/** One kind of source: its words, what is wrong with a filled form, and the record it makes */
export interface Kind<T> {
    id: Source['kind']; label: string; add: string;
    problem: (draft: T) => string | null;
    make: (common: Common, draft: T, home: Home) => Promise<Source> | Source;
    /** Takes back what it keeps outside its folder; runs before the folder is removed */
    release?: (source: Source, home: Home) => Promise<void>;
    /** Where it points, for its folder */
    where: (source: Source) => string;
}

const link: Kind<{ url: string }> = {
    id: 'link', label: 'Link', add: 'Add link',
    problem: draft => httpsUrl(draft.url) ? null : 'Type an address that starts with https://',
    make: (common, draft) => ({ ...common, kind: 'link', url: httpsUrl(draft.url)!.href }),
    where: source => source.kind === 'link' ? source.url : '',
};

const website: Kind<SiteDraft> = {
    id: 'website', label: 'Website', add: 'Add website',
    problem: draft => siteProblem(draft) ?? (!draft.found ? 'Find its pages first, then pick the ones to keep' : !draft.chosen.length ? 'Pick at least one page' : null),
    make: (common, draft) => ({ ...common, kind: 'website', website: { ...siteOf(draft), pages: pagesOf(draft) } }),
    where: source => source.kind === 'website' ? `${source.website.pages.length} ${source.website.pages.length === 1 ? 'page' : 'pages'} of ${new URL(source.website.start).host}` : '',
};

const api: Kind<ApiDraft> = {
    id: 'api', label: 'API', add: 'Connect API', problem: apiProblem,
    make: async (common, draft, home) => ({ ...common, kind: 'api', api: { base: typedUrl(draft.base)!.href.replace(/\/+$/, ''), sign_in: draft.sign_in,
        methods: draft.methods, endpoints: [], connection: await keepKey(home, common.id, draft) } }),
    release: async (source, home) => { if (source.kind === 'api') await forgetKey(home, source.api.connection); },
    where: source => source.kind === 'api' ? source.api.base : '',
};

// Each kind keeps its own draft type; a page only passes a draft to its own kind
export const KINDS = [website, api, link] as unknown as Kind<object>[];
export const kindOf = (source: Source) => KINDS.find(kind => kind.id === source.kind) ?? KINDS[0];
