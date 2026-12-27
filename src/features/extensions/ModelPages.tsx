import { useEffect, useState } from 'react';
import type { PublicModel } from '../../api/catalogue/models';
import { Button } from '@cluaiz/ui/button';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { Dropdown, filterEntries } from '@cluaiz/ui/select';
import { Boxes, Search, SlidersHorizontal } from '@cluaiz/ui/icon';
import { StoreIcon } from '../store/StoreIcon';
import { CatalogueChips, CatalogueHero, CatalogueToolbar, DetailRows } from './CatalogueUI';
import { catalogueImage, cleanModelDescription, extractFamilyCapabilities } from './catalogueView';
import { FamilyModelSliderRow } from './FamilyModelSliderRow';
import { useFamilyFilter } from './familyFilter';
import { calculateModelHardwareScore, modelFit, type CachedHardwareProfile } from './hardwareRecommendation';
import { ModelPackagePanel } from './ModelPackagePanel';
import { setToolkitParams, toolkitParam } from './toolkitNavigation';
import type { ModelTasks } from './useModelTasks';
import { useToolkitUrl } from './useToolkitUrl';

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

type FamilySort = 'recommended' | 'latest' | 'popular' | 'random' | 'oldest' | 'big' | 'small';
const SORT_LABELS: Record<FamilySort, string> = {
  recommended: 'Recommended', latest: 'Latest / New', popular: 'Popular', random: 'Random', oldest: 'Old Model', big: 'Big Model', small: 'Small Model',
};

export interface ModelPageProps { tasks: ModelTasks; hardware: CachedHardwareProfile | null; refresh: () => void }

/** Why the installed models are unknown, and the last download's failure */
export function ModelNotes({ tasks }: { tasks: ModelTasks }) {
  return <>
    {!tasks.inventoryReady && <div className="flex flex-wrap items-center gap-md text-base text-[var(--text-secondary)]">
      <p role={tasks.engineError ? 'alert' : 'status'}>{tasks.engineError || 'Checking installed models…'}</p>
      {tasks.engineError && <Button variant="secondary" size="sm" onClick={tasks.retry}>Retry Engine connection</Button>}
    </div>}
    {tasks.installError && <p role="alert" className="text-base text-[var(--status-error)]">{tasks.installError}</p>}
  </>;
}

/** The package bar of one model: choose a size, download, pause, continue, cancel, uninstall */
function Packages({ model, tasks, hardware, refresh }: ModelPageProps & { model: PublicModel }) {
  const [chosen, setChosen] = useState<string>();
  return <ModelPackagePanel model={model} installed={tasks.installed} selectedVariantId={chosen} onSelectVariant={setChosen}
    onInstall={tasks.install} onUninstall={tasks.uninstall} onPause={() => void tasks.pause()} onCancel={() => void tasks.cancel()}
    onDiscard={target => void tasks.discard(target)} canStart={tasks.canStart} inventoryReady={tasks.inventoryReady} onRetry={refresh} hardware={hardware} />;
}

/** One model: what it is, its packages, its facts and its README */
export function ModelPage({ model, ...page }: ModelPageProps & { model: PublicModel }) {
  return <div className="space-y-xl">
    <CatalogueHero title={model.name || model.id} by={model.provider} tags={model.tasks} logo={<StoreIcon size="lg" icon={{ url: catalogueImage(model.logo), glyph: Boxes }} />}
      description={cleanModelDescription(model.description || model.familyDescription)} />
    <ModelNotes tasks={page.tasks} />
    <Packages key={model.id} model={model} {...page} />
    <section aria-label="About this model"><h2 className="text-lg font-semibold">About this model</h2>
      <DetailRows rows={[['Architecture', model.architecture], ['On this computer', modelFit(model, page.hardware)?.label], ['Upstream repository', model.repo], ['Model ID', model.id], ['Notes', model.note]]} />
    </section>
  </div>;
}

/** A family: search, sort and filter its models; the picked card's packages are below the row */
export function FamilyPage({ family, models, ...page }: ModelPageProps & { family: string; models: PublicModel[] }) {
  const { tasks, hardware: hardwareProfile } = page;
  const [familyModelQuery, setFamilyModelQuery] = useState('');
  const [familySort, setFamilySort] = useState<FamilySort>('recommended');
  /** The card picked on the page (its packages show below); kept in the URL as pick=<model id> */
  useToolkitUrl();
  const picked = toolkitParam('pick');
  const familyFilter = useFamilyFilter(models, tasks.installed);
  const q = familyModelQuery.toLowerCase().trim();
  const searchedModels = models.filter(familyFilter.matches).filter(m => !q
    || [m.name, m.id, m.parameters, m.description, ...m.tasks].some(value => value?.toLowerCase().includes(q)));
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
  const active = sortedModels.find(model => model.id === picked) ?? sortedModels[0];
  const first = models[0];
  useEffect(() => setFamilyModelQuery(''), [family]);
  return <div className="space-y-xl">
    <CatalogueHero title={family} by={first?.provider || 'Open Source'} count={models.length} description={cleanModelDescription(first?.familyDescription || first?.description || '')}
      tags={extractFamilyCapabilities(models)} logo={<StoreIcon size="lg" icon={{ url: catalogueImage(first?.logo || ''), glyph: Boxes }} />} />
    <ModelNotes tasks={tasks} />
    <div className="space-y-lg">
      <CatalogueToolbar query={familyModelQuery} onQuery={setFamilyModelQuery} placeholder={`Search ${family} models...`}
        sort={familySort} sorts={SORT_LABELS} onSort={setFamilySort}
        filter={<Dropdown trigger="icon" aria-label="Filters" size="sm" icon={SlidersHorizontal} title="Filter options" badge={familyFilter.chips.length} align="end" options={filterEntries(familyFilter.categories, { activeCount: familyFilter.chips.length, onClearAll: familyFilter.clear })} />} />
      <CatalogueChips clear={familyFilter.clear} values={familyFilter.chips} />
      {!active ? <EmptyState icon={<Search />} title={familyModelQuery ? `No models matched "${familyModelQuery}"` : 'No models match the selected filters.'}
        action={<Button variant="secondary" size="sm" onClick={() => { setFamilyModelQuery(''); familyFilter.clear(); }}>Clear search and filters</Button>} /> : <>
        <FamilyModelSliderRow family={family} models={sortedModels} installed={tasks.installed} isBusy={tasks.busy} downloadingTarget={tasks.target}
          borderless hideHeader activeModelId={active.id} onDownload={(model, variant) => void tasks.install(model, variant)} onViewAll={() => {}}
          /* A first click picks the card, a second one opens the model's page */
          onSelectModel={model => setToolkitParams(active.id === model.id ? { family: model.family, model: model.id, pick: null } : { pick: model.id })} />
        <Packages key={active.id} model={active} {...page} />
      </>}
    </div>
  </div>;
}

export const ModelPageLoading = () => <PageSkeleton variant="document" label="Loading model" />;
