import type { CloudModel } from '../../catalogue/providers';

export type ProviderModelMetadata = Partial<Omit<CloudModel, 'id' | 'context' | 'kind'>>;
export interface ProviderModelRecord { context?: number; kind?: string | null; metadata?: ProviderModelMetadata }

/** A model of a provider; `model` is its full name `<provider>/<id>`, used in chat and settings. */
export interface ProviderModel extends ProviderModelRecord {
    id: string;
    model: string;
    api?: { format: string; endpoint: string } | null;
}

/** A model provider saved in the Engine's providers.json; its key is never returned. */
export interface ModelProvider {
    name: string;
    base_url: string;
    /** Where the key comes from, e.g. `env GROQ_API_KEY`, `in providers.json`, `none` */
    key: string;
    type: string;
    models: ProviderModel[];
}

export interface ProviderSave {
    name: string;
    base_url: string;
    /** The key itself; leave out (with `api_key_env`) to keep the current one */
    api_key?: string;
    api_key_env?: string;
    models?: Record<string, ProviderModelRecord>;
    model_updates?: Record<string, ProviderModelRecord | null>;
}

export interface ProviderTest { answer: string; model: string; ms: number }
