import supported from './supportedProviders.json';
import { readPublicCatalogue } from './public';

export type CloudModelKind = 'chat' | 'embedding' | 'tts' | 'stt' | 'realtime' | 'unknown';
/** US dollars per million tokens */
export interface CloudPrice {
    input?: number; output?: number; cacheRead?: number; cacheWrite?: number;
    audioInput?: number; audioOutput?: number; audioCacheRead?: number;
    imageInput?: number; imageCacheRead?: number; unit: string;
}
export interface CloudModel {
    id: string; name: string; description: string; family: string; kind: CloudModelKind;
    context?: number; output?: number; price?: CloudPrice;
    inputs: string[]; outputs: string[]; tools: boolean; reasoning: boolean; openWeights: boolean;
    knowledge: string; released: string; updated: string; status: string;
    inputLimit?: number; source?: string; docs?: string; pricingDocs?: string; realtimeDocs?: string; realtimeRelease?: string;
    apiFormat?: string; endpoint?: string; freeTier?: boolean; defaultVoice?: string; catalogueRead?: string;
    voices?: string[]; languages?: string[];
    pdfLimitBytes?: number; fileInputDocs?: string;
}
export interface CloudProvider {
    id: string; name: string; api: string; env: string[]; doc: string;
    /** The Engine's provider tests cover this provider's stream format */
    tested: boolean;
    models: CloudModel[];
}
interface SupportedProvider {
    base_url?: string; tested?: boolean; pricingDocs?: string; realtimeDocs?: string; realtimeRelease?: string;
    speechDocs?: string; speechFormat?: string; speechEndpoint?: string;
    models?: Record<string, Partial<Pick<CloudModel, 'price' | 'freeTier' | 'defaultVoice' | 'pricingDocs' | 'voices' | 'languages'
        | 'name' | 'inputs' | 'outputs' | 'docs' | 'inputLimit' | 'output' | 'pdfLimitBytes' | 'fileInputDocs'>> & { kind?: string }>;
    realtimeModels?: Omit<CloudModel, 'kind' | 'catalogueRead'>[];
}

const SOURCE = 'https://models.dev/api.json';
/**
 * Providers the Engine supports, by models.dev id: the ones with recorded streams in the Engine's
 * provider tests are `tested`, the others are formats the Engine tells from their URL.
 * `base_url` is given where models.dev names none.
 */
const SUPPORTED: Record<string, SupportedProvider> = supported;
const isSupported = (id: string) => Object.prototype.hasOwnProperty.call(SUPPORTED, id);
/** Bundled provider documentation for exact models, including saved records that only have a context window. */
export function documentedProviderModel(provider: string, endpoint: string, id: string) {
    const config = isSupported(provider) ? SUPPORTED[provider] : undefined;
    if (!config?.base_url || config.base_url !== endpoint.replace(/\/+$/, '')) return undefined;
    return Object.prototype.hasOwnProperty.call(config.models ?? {}, id) ? config.models?.[id] : undefined;
}
const KINDS = new Map<string, CloudModelKind>([
    ['chat', 'chat'], ['embedding', 'embedding'], ['speech', 'tts'], ['tts', 'tts'], ['transcription', 'stt'], ['stt', 'stt'],
]);

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => typeof value === 'string' ? value.slice(0, 2048) : '';
const strings = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const number = (value: unknown, min: number) => typeof value === 'number' && Number.isFinite(value) && value >= min ? value : undefined;

function baseUrl(id: string, provider: Record<string, unknown>): string {
    try {
        const url = new URL(SUPPORTED[id].base_url || text(provider.api));
        return url.protocol === 'https:' ? url.href.replace(/\/+$/, '') : '';
    } catch { return ''; }
}

function model(id: string, value: unknown, provider: SupportedProvider, docs: string, catalogueRead: string): CloudModel | null {
    if (!object(value)) return null;
    const modalities = object(value.modalities) ? value.modalities : {};
    const inputs = strings(modalities.input), outputs = strings(modalities.output);
    const declared = text(value.type);
    const profile = Object.prototype.hasOwnProperty.call(provider.models ?? {}, id) ? provider.models?.[id] : undefined;
    const chat = outputs.includes('text') && inputs.includes('text') && !outputs.includes('audio');
    const catalogueKind = declared && declared !== 'chat' ? KINDS.get(declared)
        : chat || (declared === 'chat' && outputs.length === 0) ? 'chat' : undefined;
    const kind = KINDS.get(profile?.kind ?? '') ?? catalogueKind;
    if (!kind) return null;
    const limit = object(value.limit) ? value.limit : {}, cost = object(value.cost) ? value.cost : {};
    const rates = { input: number(cost.input, 0), output: number(cost.output, 0), cacheRead: number(cost.cache_read, 0),
        cacheWrite: number(cost.cache_write, 0), audioInput: number(cost.input_audio, 0), audioOutput: number(cost.output_audio, 0) };
    const speech = kind === 'tts' ? provider : undefined;
    const price = profile?.price ?? (Object.values(rates).some(rate => rate !== undefined) ? { ...rates, unit: '1M tokens' } : undefined);
    return {
        id, name: profile?.name ?? (text(value.name) || id), description: text(value.description), family: text(value.family), kind,
        context: number(limit.context, 1), inputLimit: profile?.inputLimit ?? number(limit.input, 1), output: profile?.output ?? number(limit.output, 1),
        price, inputs: profile?.inputs ?? inputs, outputs: profile?.outputs ?? outputs, source: SOURCE, catalogueRead,
        docs: profile?.docs || speech?.speechDocs || docs || undefined,
        pdfLimitBytes: profile?.pdfLimitBytes, fileInputDocs: profile?.fileInputDocs,
        pricingDocs: profile?.pricingDocs ?? provider.pricingDocs,
        realtimeDocs: provider.realtimeDocs, realtimeRelease: provider.realtimeRelease,
        apiFormat: speech?.speechFormat, endpoint: speech?.speechEndpoint,
        freeTier: profile?.freeTier ?? (typeof value.free_tier === 'boolean' ? value.free_tier : undefined),
        defaultVoice: profile?.defaultVoice, voices: profile?.voices, languages: profile?.languages,
        tools: value.tool_call === true, reasoning: value.reasoning === true, openWeights: value.open_weights === true,
        knowledge: text(value.knowledge), released: text(value.release_date), updated: text(value.last_updated), status: text(value.status),
    };
}

/** models.dev reduced to the providers the Engine supports, with the fields the App shows; this is what is saved. */
export function keepProviders(value: unknown): CloudProvider[] {
    if (!object(value)) throw new Error('Invalid provider catalogue');
    const catalogueRead = new Date().toISOString().slice(0, 10);
    return Object.keys(SUPPORTED).flatMap(id => {
        const provider = value[id];
        if (!object(provider) || !object(provider.models)) return [];
        const api = baseUrl(id, provider);
        const config = SUPPORTED[id];
        const references = config.realtimeModels ?? [];
        const models = Object.entries(provider.models).filter(([key]) => !references.some(reference => reference.id === key))
            .map(([key, item]) => model(key, item, config, text(provider.doc), catalogueRead))
            .filter((item): item is CloudModel => !!item);
        models.push(...references.map(reference => ({ ...reference, kind: 'realtime' as const, catalogueRead,
            realtimeDocs: config.realtimeDocs, realtimeRelease: config.realtimeRelease })));
        return api && models.length ? [{ id, name: text(provider.name) || id, api, env: strings(provider.env), doc: text(provider.doc),
            tested: SUPPORTED[id].tested === true, models }] : [];
    });
}

export function parseProviders(value: unknown): CloudProvider[] {
    if (!Array.isArray(value) || value.length > Object.keys(SUPPORTED).length) throw new Error('Invalid provider catalogue');
    if (!value.every(item => object(item) && isSupported(text(item.id)) && text(item.api) && Array.isArray(item.models)
        && item.models.every(model => object(model) && Array.isArray(model.outputs) && typeof model.catalogueRead === 'string'))) {
        throw new Error('Invalid provider entry');
    }
    return value as CloudProvider[];
}

/** Only supported providers' logos are asked for, so the names of custom providers never leave this device. */
export const providerLogo = (id: string) => isSupported(id) ? `https://models.dev/logos/${encodeURIComponent(id)}.svg` : '';

/** Read when the Cloud list is first opened, then kept on this device and refreshed once a day. */
export const providerCatalogue = {
    source: SOURCE,
    list: (refresh = false) => readPublicCatalogue(SOURCE, parseProviders, refresh, keepProviders),
};
