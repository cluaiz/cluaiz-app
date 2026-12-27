import { Cloud } from '@cluaiz/ui/icon';
import { providerLogo } from '../../../api/catalogue/providers';
import { providerCapabilities } from '../../extensions/cloudModelView';
import type { StoreItem, StoreSource } from '../storeTypes';

const host = (url: string) => { try { return new URL(url).hostname; } catch { return url; } };
const count = (models: unknown[]) => `${models.length} ${models.length === 1 ? 'model' : 'models'}`;

/** Cloud providers: the supported ones, and the endpoints saved in the connected Engine */
export const providerSource: StoreSource = {
    id: 'providers',
    read: ({ cloud, providers, providersError, refreshProviders }) => {
        const known = cloud.reply?.data ?? [];
        const listed = known.map((item): StoreItem => {
            const abilities = providerCapabilities(item.models), saved = providers.some(entry => entry.name === item.id);
            return {
                key: `provider:${item.id}`, kind: 'provider', id: item.id, name: item.name, maker: host(item.api),
                summary: abilities.length ? `Use its models with your own API key: ${abilities.slice(0, 4).join(', ')}.` : 'Use its models with your own API key.',
                tags: abilities, icon: { url: providerLogo(item.id), glyph: Cloud }, state: saved ? 'installed' : 'available',
                stateLabel: saved ? 'Connected' : undefined, fact: count(item.models), popularity: Number(item.tested) * 1000 + item.models.length,
                facets: { capability: abilities, checked: item.tested ? ['Chat format tested'] : [] }, place: { store: 'Cloud', provider: item.id },
            };
        });
        const own = providers.filter(entry => !known.some(item => item.id === entry.name)).map((entry): StoreItem => ({
            key: `provider:${entry.name}`, kind: 'provider', id: entry.name, name: entry.name, maker: host(entry.base_url), summary: 'An endpoint you added.',
            tags: [], icon: { glyph: Cloud }, state: 'installed', stateLabel: 'Connected', fact: count(entry.models), popularity: 2000,
            place: { store: 'Cloud', provider: entry.name },
        }));
        const failed = cloud.error && !cloud.reply;
        return {
            items: [...own, ...listed], loading: cloud.busy && !cloud.reply,
            error: failed ? 'The provider list could not be loaded.' : providersError ? 'Connected providers could not be read from the Engine.' : undefined,
            retry: () => { if (failed) void cloud.refresh(); void refreshProviders(); },
        };
    },
};
