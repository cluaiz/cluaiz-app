import type { PublicModel } from '../../../api/catalogue/models';
import { Boxes } from '@cluaiz/ui/icon';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';
import { catalogueImage, catalogueModelFor, cleanModelDescription, extractFamilyCapabilities, isModelInstalled } from '../../extensions/catalogueView';
import { modelTypes, TYPE_LABELS } from '../../extensions/familyFilter';
import { modelFit, TOO_LARGE } from '../../extensions/hardwareRecommendation';
import { downloadRepo } from '../../extensions/modelDownloadStore';
import type { StoreData } from '../useStoreData';
import type { StoreItem, StoreSource } from '../storeTypes';

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];
const types = (models: PublicModel[]) => unique(models.flatMap(modelTypes)).map(type => TYPE_LABELS[type] ?? type);
const smallest = (model: PublicModel) => Math.min(...model.variants.map(item => item.bytes).filter(bytes => bytes > 0));
const size = (bytes: number) => Number.isFinite(bytes) ? bytes >= 1024 ** 3 ? `from ${(bytes / 1024 ** 3).toFixed(1)} GiB` : `from ${Math.round(bytes / 1024 ** 2)} MiB` : '';

/** The running or paused download of one of these models, in words */
function activity(models: PublicModel[], { download, paused }: Pick<StoreData, 'download' | 'paused'>): string | undefined {
    const ours = (target: string) => models.some(model => model.repo === downloadRepo(target));
    if (download && ours(download.target)) return `Downloading${download.percent === undefined ? '' : ` ${download.percent}%`}`;
    const stopped = Object.keys(paused).find(ours);
    return stopped ? `Paused${paused[stopped] === null ? '' : ` ${paused[stopped]}%`}` : undefined;
}
const facets = (models: PublicModel[]) => ({
    maker: unique(models.map(model => model.provider)), capability: types(models),
    format: unique(models.flatMap(model => model.variants.map(item => item.format.toUpperCase()))),
});

const fitFacet = (fits: StoreItem['fit'][]) => unique(fits.map(fit => !fit ? '' : fit.label === TOO_LARGE ? TOO_LARGE : 'Fits this computer'));

export function modelItem(model: PublicModel, data: StoreData): StoreItem {
    const entries = data.models.installed.filter(entry => entry.huggingface_repo === model.repo);
    return {
        key: `model:${model.id}`, kind: 'model', id: model.id, name: model.name || model.id, maker: model.provider,
        summary: cleanModelDescription(model.description || model.familyDescription), tags: [...model.tasks, ...types([model]), model.family],
        icon: { url: catalogueImage(model.logo), glyph: Boxes, tone: 'blue' }, state: entries.length ? 'installed' : 'available', entries,
        activity: activity([model], data), fact: [model.parameters, size(smallest(model))].filter(Boolean).join(' · '),
        abilities: types([model]), fit: modelFit(model, data.hardware), popularity: model.downloads ?? 0, created: model.created,
        facets: { ...facets([model]), fit: fitFacet([modelFit(model, data.hardware)]) }, place: { store: 'Models', family: model.family, model: model.id },
    };
}

/** The best fit of its models, and how many of them fit */
function familyFit(members: StoreItem[]): StoreItem['fit'] {
    const known = members.flatMap(item => item.fit ? [item.fit] : []), fits = known.filter(fit => fit.label !== TOO_LARGE).length;
    if (!known.length) return;
    return { score: Math.max(...known.map(fit => fit.score)), label: !fits ? TOO_LARGE : fits === members.length ? 'Fits this computer' : `${fits} of ${members.length} fit this computer` };
}

function familyItem(models: PublicModel[], data: StoreData): StoreItem {
    const [first] = models, installed = models.filter(model => isModelInstalled(data.models.installed, model)).length;
    const members = models.map(model => modelItem(model, data));
    return {
        key: `family:${first.family}`, kind: 'family', id: first.family, name: first.family, maker: first.provider,
        summary: cleanModelDescription(first.familyDescription || first.description), tags: [...extractFamilyCapabilities(models), ...types(models)],
        icon: { url: catalogueImage(first.logo), glyph: Boxes, tone: 'blue' }, abilities: types(models), entries: members.flatMap(item => item.entries ?? []), state: installed ? 'installed' : 'available',
        stateLabel: installed ? `${installed} installed` : undefined, activity: activity(models, data),
        fact: `${models.length} ${models.length === 1 ? 'model' : 'models'}`,
        fit: familyFit(members),
        popularity: Math.max(0, ...models.map(model => model.downloads ?? 0)), created: models.map(model => model.created).sort().at(-1),
        facets: { ...facets(models), fit: fitFacet(models.map(model => modelFit(model, data.hardware))) }, place: { store: 'Models', family: first.family },
    };
}

/** A model on the Engine that no public list names, such as a file of a person's own */
const ownItem = (entry: ModelRegistryEntry): StoreItem => ({
    key: `model:${entry.id}`, kind: 'model', id: entry.id, name: entry.name || entry.id, maker: 'On this computer', summary: '', tags: entry.supported_tasks ?? [],
    icon: { glyph: Boxes, tone: 'blue' }, state: 'installed', entries: [entry], fact: entry.format?.toUpperCase(), facets: { format: entry.format ? [entry.format.toUpperCase()] : [] },
});

/** Local model families and their models: the public list joined with what the Engine has installed */
export const modelSource: StoreSource = {
    id: 'models',
    read: data => {
        const models = data.catalogue.reply?.data ?? [];
        const families = unique(models.map(model => model.family)).map(name => models.filter(model => model.family === name));
        return {
            items: [...families.map(members => familyItem(members, data)), ...models.map(model => modelItem(model, data)),
                ...(data.catalogue.reply ? data.models.installed.filter(entry => !catalogueModelFor(entry, models)).map(ownItem) : [])],
            loading: data.catalogue.busy && !data.catalogue.reply, retry: () => void data.catalogue.refresh(),
            error: data.catalogue.error && !data.catalogue.reply ? 'The model list could not be loaded.' : undefined,
        };
    },
};
