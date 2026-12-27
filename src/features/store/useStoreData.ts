import { useCallback, useEffect, useState } from 'react';
import { modelCatalogue } from '../../api/catalogue/models';
import { providerCatalogue } from '../../api/catalogue/providers';
import { installedExtensions, type InstalledExtensionRecord } from '../../extensions/packages/store';
import { useProvidersStore } from '../../store/cloud/useProvidersStore';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { getSystemHardwareProfile, type CachedHardwareProfile } from '../extensions/hardwareRecommendation';
import { useModelDownloadStore } from '../extensions/modelDownloadStore';
import { useToolInventory } from '../extensions/toolPackages';
import { useCatalogue } from '../extensions/useCatalogue';
import { useModelTasks } from '../extensions/useModelTasks';
import { useToolTasks } from '../extensions/useToolTasks';
import type { StoreKind } from './storeTypes';

/** Extension packages imported on this computer */
function useImportedApps() {
    const [records, setRecords] = useState<InstalledExtensionRecord[]>([]);
    const [error, setError] = useState(''), [ready, setReady] = useState(false);
    const read = useCallback(() => void installedExtensions.list().then(list => { setRecords(list); setError(''); setReady(true); })
        .catch(reason => setError(String(reason))), []);
    useEffect(() => { read(); return installedExtensions.subscribe(read); }, [read]);
    return { records, error, read, ready };
}

/**
 * Everything the Store shows, read once by the page: the public lists, what is installed, and the running
 * download and install. It lives as long as the page, so progress stays when another item is opened.
 */
export function useStoreData() {
    const catalogue = useCatalogue(modelCatalogue.list);
    const cloud = useCatalogue(providerCatalogue.list);
    const models = useModelTasks(), tools = useToolTasks(), imported = useImportedApps();
    const providers = useProvidersStore(state => state.providers), providersError = useProvidersStore(state => state.error);
    const refreshProviders = useProvidersStore(state => state.refresh);
    const engine = useConnectionStore(state => state.getBaseUrl());
    const [providersRead, setProvidersRead] = useState(false), [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let current = true;
        setProvidersRead(false);
        void refreshProviders().then(() => { if (current) setProvidersRead(true); });
        return () => { current = false; };
    }, [engine, refreshProviders, attempt]);
    /** Reads everything the Engine holds again: installed models, installed tools and providers */
    const retryEngine = () => { models.retry(); useToolInventory.getState().changed(); setAttempt(value => value + 1); };
    const [hardware, setHardware] = useState<CachedHardwareProfile | null>(null);
    useEffect(() => { void getSystemHardwareProfile().then(setHardware); }, []);
    return {
        catalogue, cloud, models, tools, imported, providers, providersError, refreshProviders, retryEngine, hardware,
        download: useModelDownloadStore(state => state.download), paused: useModelDownloadStore(state => state.paused),
        install: useToolInventory(state => state.install),
        /** Whose installed items are read: a number is shown for a kind only then */
        known: { model: models.inventoryReady, tool: tools.inventoryReady, provider: providersRead && !providersError, app: imported.ready },
    };
}
export type StoreData = ReturnType<typeof useStoreData>;
/** What a person has of this kind (of every kind without one) is counted */
export const isKnown = ({ known }: Pick<StoreData, 'known'>, kind?: StoreKind) => !kind ? Object.values(known).every(Boolean)
    : kind === 'family' ? known.model : kind === 'model' || kind === 'provider' || kind === 'app' ? known[kind] : known.tool;
