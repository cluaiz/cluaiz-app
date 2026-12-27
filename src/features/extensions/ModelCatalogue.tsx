import { useEffect, useRef, useState } from 'react';
import { modelCatalogue, modelInstallReference, type PublicModel, type PublicVariant } from '../../api/catalogue/models';
import { catalogueErrorText } from '../../api/catalogue/public';
import { modelsApi } from '../../api/engine/models/models.api';
import type { ModelRegistryEntry } from '../../api/engine/models/models.types';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { Button } from '@cluaiz/ui/button';
import { PageBar } from '@cluaiz/ui/layout';
import { Badge, Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { useCatalogue } from './useCatalogue';
import { Dropdown, filterEntries, type DropdownFilterCategory } from '@cluaiz/ui/select';
import { CatalogueChips, CatalogueHero, CatalogueImageFilters, CatalogueHeroImage, CatalogueTags, CatalogueToolbar } from './CatalogueUI';
import {
  catalogueImage, isModelInstalled, filterModels, cleanModelDescription,
  extractFamilyCapabilities
} from './catalogueView';
import { resumeModelDownload } from '../../api/engine/models/actions';
import { useCatalogueTask } from './useCatalogueTask';
import { FamilyModelSliderRow } from './FamilyModelSliderRow';
import { ModelPackagePanel } from './ModelPackagePanel';
import { useFamilyFilter } from './familyFilter';
import { downloadPercent, useModelDownloadStore } from './modelDownloadStore';
import { useModelCatalogueStore } from './modelCatalogueStore';
import { onToolkitHistory, setToolkitParams, toolkitParam } from './toolkitNavigation';
import { getSystemHardwareProfile, calculateModelHardwareScore, type CachedHardwareProfile } from './hardwareRecommendation';
import { SlidersHorizontal } from '@cluaiz/ui/icon';

const resumeDownload: Parameters<typeof useCatalogueTask<Awaited<ReturnType<typeof resumeModelDownload>>>>[1] =
  (_target, id, signal, observer) => resumeModelDownload(id, signal, observer);

function parseModelParams(paramStr?: string): number {
  if (!paramStr) return 0;
  const clean = paramStr.replace(/,/g, '').trim();
  const match = clean.match(/([0-9]+(?:\.[0-9]+)?)\s*([BMKTP]?)/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  const unit = (match[2] || 'B').toUpperCase();
  if (unit === 'T') return val * 1e12;
  if (unit === 'B') return val * 1e9;
  if (unit === 'M') return val * 1e6;
  if (unit === 'K') return val * 1e3;
  return val;
}

const EMPTY_MODELS: PublicModel[] = [];
export function ModelCatalogue({ store }: { store?: { search: string; installed: boolean } } = {}) {
  const catalogue = useCatalogue(modelCatalogue.list);
  const download = useCatalogueTask('models.download', resumeDownload);

  const {
    family,
    setFamily,
    selectedModel,
    setSelectedModel,
    query,
    setQuery,
    providers,
    setProviders,
    task,
    setTask,
    format,
    setFormat,
    sort,
    setSort,
    view,
    setView,
    clearFilters,
  } = useModelCatalogueStore();

  const [familyModelQuery, setFamilyModelQuery] = useState('');
  const [familySort, setFamilySort] = useState<'recommended' | 'latest' | 'popular' | 'random' | 'oldest' | 'big' | 'small'>('recommended');
  /** The card picked on a family page (its packages show below); kept in the URL as pick=<model id> */
  const [activeModelId, setActiveModelState] = useState<string>(() => toolkitParam('pick'));
  const setActiveModelId = (id: string) => { setToolkitParams({ pick: id }); setActiveModelState(id); };
  useEffect(() => onToolkitHistory(() => setActiveModelState(toolkitParam('pick'))), []);
  const [selectedVariantByModel, setSelectedVariantByModel] = useState<Record<string, string>>({});
  const [hardwareProfile, setHardwareProfile] = useState<CachedHardwareProfile | null>(null);

  useEffect(() => {
    void getSystemHardwareProfile().then(setHardwareProfile);
  }, []);

  const [installed, setInstalled] = useState<ModelRegistryEntry[]>([]);
  const [engineError, setEngineError] = useState('');
  const [installError, setInstallError] = useState('');
  const [inventoryReady, setInventoryReady] = useState(false);
  const busy = download.busy || download.cancelling;
  const [limit, setLimit] = useState(24);
  const scope = useRef(0);
  const [connection, setConnection] = useState(0);

  useEffect(() => {
    const unsubscribe = useConnectionStore.subscribe((next, previous) => {
      if (next.host !== previous.host || next.port !== previous.port || next.protocol !== previous.protocol) {
        ++scope.current;
        setInstalled([]); setInventoryReady(false); setEngineError(''); setConnection(value => value + 1);
      }
    });
    return () => { ++scope.current; unsubscribe(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController(), version = scope.current;
    setInventoryReady(false);
    void modelsApi.getInstalled(controller.signal).then(value => {
      if (scope.current === version && !controller.signal.aborted) { setInstalled(value.installed); setInventoryReady(true); setEngineError(''); }
    }).catch(error => { if (!controller.signal.aborted && scope.current === version) setEngineError(String(error)); });
    return () => controller.abort();
  }, [connection]);

  /* The running download, for the sidebar, the model cards and the Download button */
  const downloading = download.busy && !download.result && download.receipt ? download.receipt.target : '';
  /* A resumed download shows the percent it was paused at until the Engine's first report, never 0 */
  const [resumedAt, setResumedAt] = useState<Record<string, number>>({});
  const percent = downloadPercent(download.task) ?? (downloading ? resumedAt[downloading] : undefined);
  useEffect(() => { useModelDownloadStore.getState().setDownload(downloading ? { target: downloading, percent } : null); }, [downloading, percent]);
  const installedChanged = () => { setConnection(value => value + 1); useModelDownloadStore.getState().installedChanged(); };
  /* Paused downloads of the connected Engine; downloading the same reference continues from its `.part` */
  const engineScope = useConnectionStore(state => state.getBaseUrl());
  const setPaused = useModelDownloadStore(state => state.setPaused);
  useEffect(() => { useModelDownloadStore.getState().loadPaused(engineScope); }, [engineScope]);
  useEffect(() => { if (download.result && download.receipt) setPaused(download.receipt.target, undefined); }, [download.result, download.receipt, setPaused]);
  /** Stops the running download and keeps what arrived */
  const pause = async () => {
    if (!downloading) return;
    const target = downloading, at = percent ?? null;
    await download.cancel();
    setPaused(target, at);
  };
  /** Deletes what a stopped download of `target` left */
  const discard = async (target: string) => {
    try { await modelsApi.discardDownload(target); setPaused(target, undefined); }
    catch (error) { setInstallError(`The partial download could not be deleted: ${error instanceof Error ? error.message : String(error)}`); }
  };
  /** Stops the running download and deletes what arrived */
  const cancelDownload = async () => {
    if (!downloading) return;
    const target = downloading;
    await download.cancel();
    await discard(target);
  };
  /* Read the installed models again whenever a download stops being tracked: with a result, and also without one
     (the Engine restarted or dropped the task, or it failed), since the model may be on disk anyway. Only a
     result used to count, so a download that ended any other way left "Installed N" at the old number. */
  const tracked = useRef(downloading);
  useEffect(() => {
    if (tracked.current && !downloading) installedChanged();
    tracked.current = downloading;
  }, [downloading]);
  /* The Download button is the only progress shown: an ended download is forgotten, a failed one says why */
  useEffect(() => {
    if (download.busy || download.cancelling) return;
    const failed = download.error || (download.task?.status === 'failed' ? download.task.status_message || 'the Engine stopped it' : '');
    if (failed) setInstallError(`Download failed: ${failed}`);
    if (download.receipt || download.error) download.forget();
  }, [download.busy, download.cancelling, download.error, download.receipt, download.task?.status]);


  const models = catalogue.reply?.data ?? EMPTY_MODELS;
  const tasks = [...new Set(models.flatMap(model => model.tasks))].sort();
  const filtered = store
    ? filterModels(
        store.installed ? models.filter(m => isModelInstalled(installed, m)) : models,
        { query: store.search, providers, capabilities: task ? [task] : [], format, sort, family },
      )
    : filterModels(models, { query, providers, capabilities: task ? [task] : [], format, sort, family });

  const familyFilter = useFamilyFilter(filtered.filter(model => model.family === family), installed);
  const inFamily = (model: PublicModel) => model.family === family && familyFilter.matches(model);

  async function install(model: PublicModel, variant: PublicVariant) {
    setInstallError('');
    if (!inventoryReady) { setInstallError('Connect to your Engine before downloading a package.'); return; }
    try {
      const reference = modelInstallReference(model, variant);
      const at = useModelDownloadStore.getState().paused[reference];
      if (typeof at === 'number') setResumedAt(previous => ({ ...previous, [reference]: at }));
      setPaused(reference, undefined);
      await download.start(reference, (signal, observer) => modelsApi.downloadModel({ model_id: reference }, signal, observer));
    } catch (error) {
      setInstallError(error instanceof Error ? error.message : String(error));
    }
  }

  async function uninstall(entry: ModelRegistryEntry) {
    setInstallError('');
    try { await modelsApi.deleteModel(entry.id); installedChanged(); }
    catch (error) { setInstallError(error instanceof Error ? error.message : String(error)); }
  }

  // Synchronize URL search params with family and model selection
  const updateUrl = (newFamily: string, newModelId: string) => setToolkitParams({ family: newFamily, model: newModelId });

  // Sync state from URL on initial load and on Toolkit URL changes (back/forward/push)
  useEffect(() => {
    const syncFromUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlFamily = params.get('family');
        const urlModel = params.get('model');

        if (urlModel && models.length > 0) {
          const found = models.find(m => m.id.toLowerCase() === urlModel.toLowerCase());
          const allowed = !store?.installed || (inventoryReady && Boolean(found) && isModelInstalled(installed, found!));
          if (found && allowed) {
            // Set family and selectedModel atomically (setFamily() resets selectedModel to null).
            useModelCatalogueStore.setState({
              family: found.family || urlFamily || '',
              selectedModel: found,
              view: 'models',
            });
            return;
          }
          if (store?.installed) {
            // Never fall through to a stale or uninstalled model/family on a direct Installed link.
            const hasInstalledInFamily = Boolean(
              urlFamily && inventoryReady && models.some(m => m.family === urlFamily && isModelInstalled(installed, m)),
            );
            useModelCatalogueStore.setState({
              family: hasInstalledInFamily ? (urlFamily ?? '') : '',
              selectedModel: null,
              view: hasInstalledInFamily ? 'models' : 'families',
            });
            return;
          }
        }

        if (urlFamily) {
          const hasInstalledInFamily =
            !store?.installed || (inventoryReady && models.some(m => m.family === urlFamily && isModelInstalled(installed, m)));
          if (hasInstalledInFamily || !store?.installed) {
            setFamily(urlFamily);
            setView('models');
            setSelectedModel(null);
            return;
          }
        }
        setFamily('');
        setView('families');
        setSelectedModel(null);
      } catch { /* ignore */ }
    };

    syncFromUrl();
    return onToolkitHistory(syncFromUrl);
  }, [models, store?.installed, installed, inventoryReady]);

  const storeFilters: DropdownFilterCategory[] = [
    { id: 'provider', label: 'Provider', icon: SlidersHorizontal, selectedValue: providers[0] ?? '', onSelect: (value: string) => setProviders(value ? [value] : []), options: [{ value: '', label: 'All providers' }, ...[...new Set(models.map(m => m.provider))].sort().map(value => ({ value, label: value }))] },
    { id: 'task', label: 'Capability', icon: SlidersHorizontal, selectedValue: task, onSelect: setTask, options: [{ value: '', label: 'All capabilities' }, ...tasks.map(value => ({ value, label: value }))] },
    { id: 'format', label: 'Format', icon: SlidersHorizontal, selectedValue: format, onSelect: setFormat, options: [{ value: '', label: 'All formats' }, ...[...new Set(models.flatMap(m => m.variants.map(v => v.format)))].sort().map(value => ({ value, label: value }))] },
  ];
  const activeChips = [
    ...providers.map(provider => ({
      key: `provider:${provider}`,
      label: provider,
      remove: () => setProviders(values => values.filter(value => value !== provider)),
    })),
    ...(task ? [{ key: 'task', label: task, remove: () => setTask('') }] : []),
    ...(format ? [{ key: 'format', label: format.toUpperCase(), remove: () => setFormat('') }] : []),
  ];

  const cleanEngineError = engineError
    ? engineError.replace(/\s*\([^)]*https?:\/\/[^)]*\)/gi, '').replace(/^ApiError:\s*/i, '')
    : '';

  const visibleSelectedModel =
    selectedModel && (!store?.installed || (inventoryReady && isModelInstalled(installed, selectedModel)))
      ? selectedModel
      : null;

  const inventoryNote = !inventoryReady && <div className="flex flex-wrap items-center gap-md text-base text-[var(--text-secondary)]">
    <p role={engineError ? 'alert' : 'status'}>{cleanEngineError || 'Checking installed models…'}</p>
    {engineError && <Button variant="secondary" size="sm" onClick={() => setConnection(value => value + 1)}>Retry Engine connection</Button>}
  </div>;
  const installNote = installError && <p role="alert" className="text-base text-[var(--status-error)]">{installError}</p>;

  if (store && !family && !visibleSelectedModel) {
    /* Installed models the public list does not have, such as a file of your own. They wait for that list to be read. */
    const others = store.installed && !catalogue.busy ? installed.filter(entry => !models.some(m => m.repo === entry.huggingface_repo)
      && [entry.name, entry.id].some(text => text?.toLowerCase().includes(store.search))) : [];
    const families = [...new Set(filtered.map(model => model.family))];
    const featured = families[0], model = filtered.find(item => item.family === featured);
    return <div className="w-full min-h-full space-y-xl p-xl">
      <div className="flex flex-wrap items-center gap-sm"><Dropdown trigger="chip" label="Filters" size="sm" icon={SlidersHorizontal} title="Filter models" badge={providers.length + Number(Boolean(task)) + Number(Boolean(format))} options={filterEntries(storeFilters, { activeCount: providers.length + Number(Boolean(task)) + Number(Boolean(format)), onClearAll: clearFilters })} />{store.installed && <Badge>Installed</Badge>}</div>
      {catalogue.busy && !models.length && <PageSkeleton variant="cards" count={4} label="Loading model families" />}
      {catalogue.error && !models.length && <p role="alert">The model family list could not be loaded.</p>}
      {featured && <Card className="store-hero store-model-hero" padding="lg"><span className="store-kicker font-bold uppercase">Featured model family</span><h2 className="store-feature-title font-bold">{featured}</h2>
        <p>{cleanModelDescription(model?.familyDescription || '')}</p><Button size="lg" className="store-feature-open" onClick={() => { setFamily(featured); setView('models'); updateUrl(featured, ''); }}>Explore family</Button>
        {model?.logo && <img className="store-family-art" src={catalogueImage(model.logo)} alt="" />}
      </Card>}
      <section className="space-y-md"><div className="flex items-end justify-between"><div><h2>Model families</h2><p className="text-sm text-[var(--text-secondary)]">Choose a family to compare its available models.</p></div><span className="text-sm text-[var(--text-secondary)]">{families.length} {families.length === 1 ? 'family' : 'families'}</span></div>
        <div className="store-family-grid">{families.map(name => { const members = filtered.filter(item => item.family === name), first = members[0]; return <Card key={name} className="store-family-card" onClick={() => { setFamily(name); setView('models'); updateUrl(name, ''); }}>
          {first.logo && <img src={catalogueImage(first.logo)} alt="" />}<div><h3>{name}</h3><p>{members.length} {members.length === 1 ? 'model' : 'models'}</p><p>{extractFamilyCapabilities(members).slice(0, 3).join(' · ')}</p></div><Button variant="outline" size="sm" aria-label={`Browse family ${name}`}>Browse family</Button>
        </Card>; })}</div>
      </section>
      {store.installed && inventoryNote}
      {installNote}
      {others.length > 0 && <section aria-label="Other installed models" className="space-y-sm"><h2>Other installed models</h2>
        {others.map(entry => <p key={entry.id}>{entry.name || entry.id}</p>)}</section>}
      {!catalogue.busy && !families.length && !others.length && (!store.installed || inventoryReady) && <p>No model families match these filters.</p>}
    </div>;
  }
  return (
    <div className="w-full flex flex-col min-h-full">
      {/* A model page: back to its family. A family page: back to all families. The page bar rule (PageBar). */}
      {visibleSelectedModel && <PageBar backLabel={`Back to ${family || 'All Families'}`} onBack={() => {
          setSelectedModel(null);
          updateUrl(family, '');
        }} title={<><span className="text-[var(--text-muted)]">{family || 'All Families'} › </span>{visibleSelectedModel.name || visibleSelectedModel.id}</>} />}
      {!visibleSelectedModel && family && <PageBar backLabel="Back to All Families" onBack={() => {
          setFamily('');
          setView('families');
          updateUrl('', '');
        }} title={<><span className="text-[var(--text-muted)]">All Families › </span>{family}</>} />}
      <div className="mx-auto w-full max-w-7xl p-xl space-y-5">

        {/* Active Filter Chips (if any are selected in the sidebar) */}
        {!store && activeChips.length > 0 && (
          <CatalogueChips clear={clearFilters} values={activeChips} />
        )}

        {store && !visibleSelectedModel && <Dropdown trigger="chip" label="Model filters" size="sm" icon={SlidersHorizontal} title="Filter models" badge={providers.length + Number(Boolean(task)) + Number(Boolean(format))} options={filterEntries(storeFilters, { activeCount: providers.length + Number(Boolean(task)) + Number(Boolean(format)), onClearAll: clearFilters })} />}
        {store && activeChips.length > 0 && <CatalogueChips clear={clearFilters} values={activeChips} />}
        {catalogue.busy && <PageSkeleton variant="cards" count={8} label="Loading catalogue" />}
        {catalogue.error && !catalogue.reply && !catalogue.busy && <div role="alert" className="flex flex-wrap items-center gap-md text-base text-[var(--status-error)]">
          <span>The model list could not be loaded. {catalogueErrorText(catalogue.error)}</span>
          <Button variant="secondary" size="sm" onClick={() => void catalogue.refresh()}>Try again</Button>
        </div>}

        {inventoryNote}
        {installNote}
        <CatalogueImageFilters />

        {/* ------------------------------------------------------------------ */}
        {/* LEVEL 3: Dedicated Model Detail & Quantization Download Page      */}
        {/* ------------------------------------------------------------------ */}
        {!catalogue.reply ? null : visibleSelectedModel ? (
          <div className="space-y-xl">

            {/* Model Hero Info Card */}
            {(() => {
              const modelLogoUrl = catalogueImage(visibleSelectedModel.logo || '');
              const transparentModelLogoUrl = modelLogoUrl;
              const cleanDesc = cleanModelDescription(visibleSelectedModel.description || visibleSelectedModel.familyDescription);

              return (
                <div className="relative pt-0 pb-xl min-h-[220px] sm:min-h-[280px] flex items-center text-left">
                  {/* Right Side: Seamless Logo (White Background Removed, Uniformly Dimmed) */}
                  {transparentModelLogoUrl && (
                    <div className="absolute inset-y-0 right-0 w-[40%] pointer-events-none select-none z-base flex items-center justify-end overflow-hidden" aria-hidden="true">
                      <CatalogueHeroImage src={transparentModelLogoUrl} />
                    </div>
                  )}

                  {/* Left Side: Model Title, Publisher, Specs, Tags, Description */}
                  <div className="relative z-sticky space-y-md max-w-2xl text-left">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-2xl sm:text-3xl font-bold font-mono uppercase text-[var(--text-primary)] tracking-tight">
                        {visibleSelectedModel.name || visibleSelectedModel.id}
                      </h2>
                      {visibleSelectedModel.parameters && (
                        <Badge variant="outline" className="text-sm font-mono font-bold uppercase tracking-wider">
                          {visibleSelectedModel.parameters}
                        </Badge>
                      )}
                    </div>

                    <p className="text-sm sm:text-base text-[var(--text-muted)] font-mono">
                      Published by <span className="text-[var(--text-secondary)] font-bold">{visibleSelectedModel.provider}</span>
                      {visibleSelectedModel.architecture ? ` · Architecture: ${visibleSelectedModel.architecture}` : ''}
                      {visibleSelectedModel.context ? ` · ${visibleSelectedModel.context} context window` : ''}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <CatalogueTags values={visibleSelectedModel.tasks} />
                    </div>

                    {cleanDesc && (
                      <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] pt-xs max-w-xl">
                        {cleanDesc}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}


            <ModelPackagePanel key={visibleSelectedModel.id} model={visibleSelectedModel} installed={installed}
              selectedVariantId={selectedVariantByModel[visibleSelectedModel.id]}
              onSelectVariant={id => setSelectedVariantByModel(previous => ({ ...previous, [visibleSelectedModel.id]: id }))}
              onInstall={install} onUninstall={uninstall} onPause={() => void pause()} onCancel={() => void cancelDownload()} onDiscard={target => void discard(target)} canStart={download.canStart} inventoryReady={inventoryReady} onRetry={() => void catalogue.refresh()}
              hardware={hardwareProfile} />

            {/* Technical Metadata Section */}
            <div className="p-lg rounded-[var(--radius-lg)] border border-[var(--border-color)]/60 bg-[var(--bg-tertiary)]/30 space-y-1.5 text-sm text-[var(--text-muted)]">
              <p><span className="text-[var(--text-secondary)] font-semibold">Upstream Repository:</span> {visibleSelectedModel.repo}</p>
              <p><span className="text-[var(--text-secondary)] font-semibold">Model ID:</span> {visibleSelectedModel.id}</p>
              {visibleSelectedModel.note && <p><span className="text-[var(--text-secondary)] font-semibold">Notes:</span> {visibleSelectedModel.note}</p>}
            </div>
          </div>
        ) : family ? (
          /* ------------------------------------------------------------------ */
          /* LEVEL 2: Family Overview & Models Explorer                         */
          /* ------------------------------------------------------------------ */
          <div className="space-y-xl">
            {/* Family Hero Header - Seamless, No Outer Card / Border */}
            {(() => {
              const familyModels = filtered.filter(m => m.family === family);
              const first = familyModels[0];
              const heroLogoUrl = catalogueImage(first?.logo || '');
              return <CatalogueHero title={family} by={first?.provider || 'Open Source'} count={familyModels.length}
                description={cleanModelDescription(first?.familyDescription || first?.description)}
                tags={extractFamilyCapabilities(familyModels)} logo={heroLogoUrl && <CatalogueHeroImage src={heroLogoUrl} />} />;
            })()}

            {/* Models in Family - Search, Sort & Slider Row */}
            {(() => {
              const baseFamilyModels = filtered.filter(inFamily);

              // 1. Search filter
              const searchedModels = familyModelQuery.trim()
                ? baseFamilyModels.filter(m => {
                    const q = familyModelQuery.toLowerCase().trim();
                    return (
                      m.name?.toLowerCase().includes(q) ||
                      m.id?.toLowerCase().includes(q) ||
                      m.parameters?.toLowerCase().includes(q) ||
                      m.tasks?.some(t => t.toLowerCase().includes(q)) ||
                      m.description?.toLowerCase().includes(q)
                    );
                  })
                : baseFamilyModels;

              // 2. Sort
              const sortedModels = [...searchedModels].sort((a, b) => {
                if (familySort === 'recommended' && hardwareProfile) {
                  const scoreA = calculateModelHardwareScore(a, hardwareProfile).score;
                  const scoreB = calculateModelHardwareScore(b, hardwareProfile).score;
                  if (scoreB !== scoreA) return scoreB - scoreA;
                  return (b.downloads || 0) - (a.downloads || 0);
                }
                if (familySort === 'popular') {
                  return (b.downloads || 0) - (a.downloads || 0);
                }
                if (familySort === 'oldest') {
                  return new Date(a.created || 0).getTime() - new Date(b.created || 0).getTime();
                }
                if (familySort === 'big') {
                  return parseModelParams(b.parameters) - parseModelParams(a.parameters);
                }
                if (familySort === 'small') {
                  return parseModelParams(a.parameters) - parseModelParams(b.parameters);
                }
                if (familySort === 'random') {
                  return a.id.localeCompare(b.id) * -1;
                }
                // 'latest' default
                return new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime();
              });

              // The picked card, or the first card the row shows, so the package bar below always belongs to a card in view
              const activeId = activeModelId && sortedModels.some(model => model.id === activeModelId) ? activeModelId : sortedModels[0]?.id ?? '';

              const sortLabels: Record<typeof familySort, string> = {
                recommended: 'Recommended',
                latest: 'Latest / New',
                popular: 'Popular',
                random: 'Random',
                oldest: 'Old Model',
                big: 'Big Model',
                small: 'Small Model',
              };

              return (
                <div className="space-y-lg">
                  <CatalogueToolbar query={familyModelQuery} onQuery={setFamilyModelQuery} placeholder={`Search ${family} models...`}
                    sort={familySort} sorts={sortLabels} onSort={setFamilySort}
                    filter={<Dropdown trigger="icon" aria-label="Filters" size="sm" icon={SlidersHorizontal} title="Filter options" badge={familyFilter.chips.length} align="end" options={filterEntries(familyFilter.categories, { activeCount: familyFilter.chips.length, onClearAll: familyFilter.clear })} />} />
                  <CatalogueChips clear={familyFilter.clear} values={familyFilter.chips} />

                  {/* Empty Search State */}
                  {sortedModels.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-[var(--border-color)] rounded-[var(--radius-lg)] bg-[var(--bg-tertiary)]/20">
                      <p className="text-sm font-mono text-[var(--text-muted)]">{familyModelQuery ? <>No models matched &ldquo;{familyModelQuery}&rdquo;</> : 'No models match the selected filters.'}</p>
                      <Button variant="bare"
                        type="button"
                        onClick={() => { setFamilyModelQuery(''); familyFilter.clear(); }}
                        className="mt-sm text-sm font-mono text-[var(--accent-color)] hover:underline cursor-pointer"
                      >
                        Clear search and filters
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-xl">
                      <FamilyModelSliderRow
                        family={family}
                        models={sortedModels}
                        installed={installed}
                        isBusy={busy}
                        downloadingTarget={download.receipt?.target}
                        borderless={true}
                        hideHeader={true}
                        activeModelId={activeId}
                        onDownload={(model, variant) => void install(model, variant)}
                        onViewAll={() => {}}
                        onSelectModel={(model) => {
                          if (activeId === model.id) {
                            setSelectedModel(model);
                            setFamily(model.family);
                            updateUrl(model.family, model.id);
                          } else {
                            setActiveModelId(model.id);
                          }
                        }}
                      />

                      {(() => {
                        const model = sortedModels.find(item => item.id === activeId);
                        return model ? <ModelPackagePanel key={model.id} model={model} installed={installed}
                          selectedVariantId={selectedVariantByModel[model.id]}
                          onSelectVariant={id => setSelectedVariantByModel(previous => ({ ...previous, [model.id]: id }))}
                          onInstall={install} onUninstall={uninstall} onPause={() => void pause()} onCancel={() => void cancelDownload()} onDiscard={target => void discard(target)} canStart={download.canStart} inventoryReady={inventoryReady} onRetry={() => void catalogue.refresh()}
                          hardware={hardwareProfile} /> : null;
                      })()}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : (
          /* ------------------------------------------------------------------ */
          /* LEVEL 1: Family Master Rows with Models Slider & Wave Scrubber     */
          /* ------------------------------------------------------------------ */
          <div className="space-y-xl">
            {[...new Set(filtered.map(model => model.family))].map((name) => {
              const members = filtered.filter(model => model.family === name);

              return (
                <FamilyModelSliderRow
                  key={name}
                  family={name}
                  models={members}
                  installed={installed}
                  isBusy={busy}
                  downloadingTarget={download.receipt?.target}
                  onDownload={(model, variant) => void install(model, variant)}
                  onViewAll={(fam) => {
                    setFamily(fam);
                    setLimit(24);
                    updateUrl(fam, '');
                  }}
                  onSelectModel={(model) => {
                    setFamily(model.family);
                    setLimit(24);
                    updateUrl(model.family, '');
                  }}
                />
              );
            })}
          </div>
        )}

        {!catalogue.busy && catalogue.reply && !filtered.length && (
          <p className="text-base text-[var(--text-secondary)] p-xl text-center border border-dashed border-[var(--border-color)] rounded-[var(--radius-lg)]">
            No models match the selected filters.
          </p>
        )}
      </div>
    </div>
  );
}
