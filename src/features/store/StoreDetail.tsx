import { Button } from '@cluaiz/ui/button';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { Search } from '@cluaiz/ui/icon';
import { CatalogueTaskStatus } from '../extensions/CatalogueTaskStatus';
import { isModelInstalled } from '../extensions/catalogueView';
import { FamilyPage, ModelPage } from '../extensions/ModelPages';
import { ProviderPanel } from '../extensions/ProviderPanel';
import { ToolPackagePanel } from '../extensions/ToolPackagePanel';
import { packageKind } from './sources/packages';
import { StoreAppPage } from './StoreAppPage';
import { Related } from './StoreCategory';
import { useStore } from './storeContext';
import type { StoreTab } from './storePlace';

const TAB_KIND: Partial<Record<StoreTab, string>> = { Plugins: 'plugin', Skills: 'skill', Connectors: 'mcp', Apps: 'extension' };
const Loading = () => <PageSkeleton variant="document" label="Loading this page" />;

/** The page of the item the address names, or a plain answer when there is none */
export function StoreDetail() {
    const { place, shelf } = useStore();
    const { app, family, model, provider } = place, id = place.package;
    const item = shelf.items.find(entry => entry.kind !== 'provider' && !provider && (app ? entry.kind === 'app' && entry.id === app : id ? entry.place?.package === id && entry.place.store === place.store
        : model ? entry.kind === 'model' && entry.id === model : entry.kind === 'family' && entry.id === family));
    return <div className="store-stack" data-tone={provider ? 'blue' : item?.icon.tone}><Page />{item && <Related to={[item]} />}</div>;
}

function Page() {
    const { place, data, shelf, go } = useStore();
    const missing = <EmptyState icon={<Search />} title="This item is not in the Store" description="It may have been renamed or removed."
        action={<Button size="sm" variant="secondary" onClick={() => go({})}>Go to the front page</Button>} />;
    if (place.provider) {
        const { provider: name } = place, own = name === 'new';
        const preset = own ? undefined : data.cloud.reply?.data.find(item => item.id === name), engine = own ? undefined : data.providers.find(item => item.name === name);
        if (!own && !preset && !engine) return shelf.loading.has('providers') ? <Loading /> : missing;
        return <ProviderPanel name={name} preset={preset} engine={engine} onChanged={() => void data.refreshProviders()}
            onSaved={saved => { void data.refreshProviders(); if (saved.name !== name) go({ store: 'Models', place: 'cloud', provider: saved.name }); }} />;
    }
    if (place.app) {
        const item = shelf.items.find(entry => entry.kind === 'app' && entry.id === place.app);
        return item ? <StoreAppPage key={item.key} item={item} /> : missing;
    }
    if (place.package) {
        const kind = TAB_KIND[place.store], { tools } = data;
        const item = tools.packages.find(entry => entry.id === place.package && (!kind || packageKind(entry) === kind));
        return <>
            {tools.engineError && !data.models.engineError && <p role="alert" className="text-base text-[var(--text-secondary)]">{tools.engineError}</p>}
            {tools.installation.error && <CatalogueTaskStatus {...tools.installation} />}
            {item ? <ToolPackagePanel key={`${packageKind(item)}:${item.id}`} item={item} installing={tools.installing(item)} canInstall={tools.canInstall(item)} onInstall={() => void tools.install(item)} />
                : shelf.loading.has('packages') ? <Loading /> : missing}
        </>;
    }
    /* On the Installed tab only what is installed is shown, also when an address names something else */
    const { models: tasks, hardware, catalogue } = data, only = place.store === 'Installed';
    if (shelf.loading.has('models') || (only && !tasks.inventoryReady && !tasks.engineError)) return <Loading />;
    const models = (catalogue.reply?.data ?? []).filter(model => !only || isModelInstalled(tasks.installed, model));
    const page = { tasks, hardware, refresh: () => void catalogue.refresh() };
    const model = place.model && models.find(item => item.id.toLowerCase() === place.model!.toLowerCase());
    if (model) return <ModelPage key={model.id} model={model} {...page} />;
    const members = models.filter(item => item.family === place.family);
    return members.length ? <FamilyPage key={place.family} family={place.family!} models={members} {...page} /> : missing;
}
