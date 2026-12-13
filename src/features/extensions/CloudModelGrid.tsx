import { useEffect, useMemo, useState } from 'react';

import { documentedProviderModel, type CloudModel, type CloudModelKind, type CloudProvider } from '../../api/catalogue/providers';
import { providersApi, type ModelProvider, type ProviderModelRecord } from '../../api/engine/providers';
import { errorMessage } from '../../api/client/errors';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { toast } from '@cluaiz/ui/feedback';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../core/router';
import { useProvidersStore } from '../../store/cloud/useProvidersStore';
import { CatalogueChips, CatalogueToolbar, SpecList } from './CatalogueUI';
import { Dropdown, filterEntries } from '@cluaiz/ui/select';
import { ModelCardTrack } from './FamilyModelSliderRow';
import { ModelCardFrame } from './ModelSliderCard';
import { onToolkitHistory, setToolkitParams, toolkitParam } from './toolkitNavigation';
import { ProviderLogo } from './ProviderLogo';
import { KIND_LABELS, SORTS, bareModel, capabilities, compareModels, dollars, tokens, useCloudFilter, type CloudSort } from './cloudModelView';
import { CheckCircle2, Loader2, MessageSquare, Plug, Plus, SlidersHorizontal } from '../../../packages/sdk/src/icons/animated/named';

export function modelRecord({ id: _id, context, kind, ...metadata }: CloudModel): ProviderModelRecord {
    return { context, kind: kind === 'unknown' || kind === 'realtime' ? undefined : kind, metadata };
}

/** A provider's model in the catalogue's model card. */
export function CloudModelCard({ providerId, providerName, model, fill, active, listed = false, onSelect, onToggle }: {
    providerId: string; providerName: string; model: CloudModel; fill: boolean; active: boolean; listed?: boolean; onSelect: () => void;
    /** Adds the model to, or removes it from, the model picker (connected providers) */
    onToggle?: () => void;
}) {
    return <ModelCardFrame logo={<ProviderLogo id={providerId} large />} badge={model.context ? `${tokens(model.context)} ctx` : model.id}
        provider={providerName} title={model.name} tags={[...(model.status ? [model.status] : []), ...capabilities(model).slice(0, 2)]}
        description={model.description} footerStart={model.price?.input === undefined ? 'Price not listed' : `${dollars(model.price.input)} in / ${model.price.unit}`}
        footerEnd={KIND_LABELS[model.kind]} className={fill ? 'w-full' : undefined} isActive={active} mark={listed ? 'In model picker' : undefined}
        onToggleMark={onToggle} toggleLabel="Add to model picker" onSelect={onSelect} />;
}

const yesNo = (value: boolean) => value ? 'Yes' : 'No';

/** The selected model, laid out as a local model's package panel: name and actions on top, then its specifications. */
function ModelSpecs({ model, fullName, baseUrl, engine, busy, listed, incomplete, inChat, onUse, onTest, onToggle, onSaveDetails }: {
    model: CloudModel; fullName: string; baseUrl: string; engine?: ModelProvider; busy: string | null;
    listed: boolean; incomplete: boolean; inChat: boolean; onUse: () => void; onTest: () => void; onToggle: () => void;
    onSaveDetails: (kind: CloudModelKind) => void;
}) {
    const [selectedKind, setSelectedKind] = useState<CloudModelKind>(model.kind);
    const kindToSave = model.kind === 'unknown' ? selectedKind : model.kind;
    return <section className="space-y-lg border-t border-[var(--border-color)] pt-5" aria-label="Selected model">
        <Card><CardContent className="p-lg sm:p-5 space-y-md">
            <div className="flex flex-wrap items-center justify-between gap-md">
                <div className="min-w-0">
                    <p className="text-base font-semibold text-[var(--text-primary)] truncate">{model.name || model.id}</p>
                    <p className="text-sm font-mono text-[var(--text-secondary)] truncate">{fullName}</p>
                </div>
                {model.kind === 'realtime' ? <span className="text-sm text-[var(--text-secondary)]">Realtime session reference</span>
                    : engine ? <div className="flex flex-wrap items-center gap-sm">
                    <Button variant={listed ? 'secondary' : 'default'} size="sm" disabled={Boolean(busy)} onClick={onToggle} aria-pressed={listed}
                        title={listed ? 'Click to remove from the model picker' : undefined}>
                        {listed ? <><CheckCircle2 size={14} className="text-[var(--status-success)]" /> In model picker</> : <><Plus size={14} /> Add to model picker</>}
                    </Button>
                    <Button variant="secondary" size="sm" disabled={Boolean(busy)} onClick={onTest}>
                        {busy === model.id ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />} Test
                    </Button>
                    {incomplete && model.kind === 'unknown' && <select aria-label="Model type" value={selectedKind}
                        onChange={event => setSelectedKind(event.target.value as CloudModelKind)}>
                        {Object.entries(KIND_LABELS).filter(([kind]) => kind !== 'realtime')
                            .map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
                    </select>}
                    {incomplete && <Button variant="secondary" size="sm" disabled={Boolean(busy) || kindToSave === 'unknown'}
                        onClick={() => onSaveDetails(kindToSave)}>Save model details</Button>}
                    {model.kind === 'chat' && (inChat ? <Badge variant="outline"><CheckCircle2 size={14} className="text-[var(--status-success)]" /> In chat</Badge>
                        : <Button variant="secondary" size="sm" disabled={Boolean(busy)} onClick={onUse}><MessageSquare size={14} /> Use in chat</Button>)}
                </div> : <span className="text-sm text-[var(--text-secondary)]">Add your API key above to use this model</span>}
            </div>
            {model.description && <p className="text-sm text-[var(--text-secondary)]">{model.description}</p>}
        </CardContent></Card>

        <Card><CardHeader><CardTitle>Specifications</CardTitle></CardHeader>
            <CardContent>
                <SpecList specs={[
                    ['Model name', fullName],
                    ['Type', KIND_LABELS[model.kind]],
                    ['Model endpoint', model.endpoint || 'Not listed'],
                    ['Model API format', model.apiFormat || 'Not listed'],
                    ['Provider base URL', baseUrl || 'Not listed'],
                    ['Provider API format', engine?.type || 'Not connected'],
                    ['API key source', engine?.key || 'Not connected'],
                    ['Context window', tokens(model.context)],
                    ['Max input', tokens(model.inputLimit)],
                    ['Max output', tokens(model.output)],
                    ['Billing unit', model.price?.unit || 'Not listed'],
                    ['Input price', dollars(model.price?.input)],
                    ['Output price', dollars(model.price?.output)],
                    ['Cached input price', dollars(model.price?.cacheRead)],
                    ...([
                        ['Cache write price', model.price?.cacheWrite], ['Audio input price', model.price?.audioInput],
                        ['Audio output price', model.price?.audioOutput], ['Cached audio input price', model.price?.audioCacheRead],
                        ['Image input price', model.price?.imageInput], ['Cached image input price', model.price?.imageCacheRead],
                    ] as const).flatMap(([label, rate]): [string, string][] => rate === undefined ? [] : [[label, dollars(rate)]]),
                    ['Free tier', model.freeTier === undefined ? 'Not listed' : yesNo(model.freeTier)],
                    ['Catalogue read', model.catalogueRead || 'Not listed'],
                    ['Default voice', model.defaultVoice || 'Not listed'],
                    ['Inputs', model.inputs.join(', ') || 'Not listed'],
                    ['Outputs', Array.isArray(model.outputs) ? model.outputs.join(', ') || 'Not listed' : 'Not listed'],
                    ...(model.pdfLimitBytes ? [['Provider PDF limit', `${model.pdfLimitBytes / 1_000_000} MB`] as [string, string]] : []),
                    ['Tools', yesNo(model.tools)],
                    ['Reasoning', yesNo(model.reasoning)],
                    ['Open weights', yesNo(model.openWeights)],
                    ['Knowledge cutoff', model.knowledge || 'Not listed'],
                    ['Released', model.released || 'Not listed'],
                    ['Updated', model.updated || 'Not listed'],
                    ['Status', model.status || 'Not listed'],
                ]} />
                <div className="mt-md flex flex-wrap gap-md text-sm">
                    {([
                        ['Model catalogue', model.source], ['Model documentation', model.docs], ['File limits', model.fileInputDocs], ['Pricing', model.pricingDocs],
                        ['OpenAI Realtime guide', model.realtimeDocs], ['OpenAI Realtime release notes', model.realtimeRelease],
                    ] as const).map(([label, url]) => typeof url === 'string' && /^https:\/\//i.test(url)
                        ? <a key={label} href={url} target="_blank" rel="noreferrer noopener" className="underline">{label}</a> : null)}
                </div>
            </CardContent>
        </Card>
    </section>;
}

/**
 * A provider's models as the catalogue shows a family's: search and sort, the card track, and the selected
 * model's pricing and specifications. Models come from the catalogue and the Engine's providers.json.
 */
export function CloudModelGrid({ providerId, preset, engine, onSaved }: {
    providerId: string; preset?: CloudProvider; engine?: ModelProvider; onSaved: (provider: ModelProvider) => void;
}) {
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<CloudSort>('newest');
    /** The model shown below the cards; kept in the URL as model=<id> */
    const [activeId, setActiveState] = useState(() => toolkitParam('model'));
    const setActiveId = (id: string) => { setToolkitParams({ model: id }); setActiveState(id); };
    const [busy, setBusy] = useState<string | null>(null);
    const chatModel = useProvidersStore(state => state.chatModel);
    useEffect(() => { setActiveState(toolkitParam('model')); setQuery(''); }, [providerId]);
    useEffect(() => onToolkitHistory(() => setActiveState(toolkitParam('model'))), []);

    const listedIds = useMemo(() => new Set(engine?.models.map(model => model.id)), [engine]);
    const models = useMemo(() => {
        const catalogue = new Map((preset?.models ?? []).map(model => [model.id, model]));
        for (const model of engine?.models ?? []) {
            const known = catalogue.get(model.id);
            const official = documentedProviderModel(providerId, engine!.base_url, model.id);
            const fallback = bareModel(model.id, model.context, model.kind ?? official?.kind);
            catalogue.set(model.id, { ...(known ?? fallback), ...official, ...model.metadata, id: model.id,
                ...(model.api && { apiFormat: model.api.format, endpoint: model.api.endpoint }),
                context: model.context ?? known?.context, kind: known?.kind === 'realtime' ? 'realtime' : model.kind || official?.kind ? fallback.kind : known?.kind ?? fallback.kind });
        }
        return [...catalogue.values()];
    }, [preset, engine, providerId]);
    const text = query.trim().toLowerCase();
    const filter = useCloudFilter(engine ? listedIds : undefined, models);
    const shown = models.filter(model => filter.matches(model)
        && (!text || [model.id, model.name, model.family, ...capabilities(model)].some(value => value.toLowerCase().includes(text))))
        .sort(compareModels(sort));
    const active = shown.find(model => model.id === activeId) ?? shown[0];
    const fullName = (model: CloudModel) => `${providerId}/${model.id}`;

    const run = async (key: string, action: () => Promise<void>) => {
        setBusy(key);
        try { await action(); } catch (reason) { toast.error(errorMessage(reason)); }
        finally { setBusy(null); }
    };
    const saveModel = async (model: CloudModel, record: ProviderModelRecord | null) => {
        if (engine) onSaved(await providersApi.save({ name: engine.name, base_url: engine.base_url, model_updates: { [model.id]: record } }));
    };
    const toggle = (model: CloudModel) => run('save', () => saveModel(model, listedIds.has(model.id) ? null : modelRecord(model)));
    const use = (model: CloudModel) => run('save', async () => {
        if (!engine?.models.find(entry => entry.id === model.id)?.kind) await saveModel(model, modelRecord(model));
        await useProvidersStore.getState().refresh();
        useProvidersStore.getState().setChatModel(fullName(model));
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    });
    const test = (model: CloudModel) => run(model.id, async () => {
        if (!engine) return;
        const result = await providersApi.test(engine.name, model.id, undefined, {
            kind: model.kind === 'unknown' ? undefined : model.kind, voice: model.defaultVoice,
        });
        toast.success(`${result.model} answered in ${result.ms} ms: ${result.answer}`);
    });

    return <div className="space-y-lg">
        <CatalogueToolbar query={query} onQuery={setQuery} placeholder={`Search ${preset?.name ?? providerId} models...`}
            sort={sort} sorts={SORTS} onSort={setSort}
            filter={<Dropdown trigger="icon" aria-label="Filters" size="sm" icon={SlidersHorizontal} title="Filter options" badge={filter.chips.length} align="end" options={filterEntries(filter.categories, { activeCount: filter.chips.length, onClearAll: filter.clear })} />} />
        <CatalogueChips values={filter.chips} clear={filter.clear} />

        {shown.length === 0 ? <div className="py-12 text-center border border-dashed border-[var(--border-color)] rounded-[var(--radius-lg)] bg-[var(--bg-tertiary)]/20">
            <p className="text-sm font-mono text-[var(--text-muted)]">{query ? <>No models matched &ldquo;{query}&rdquo;</> : models.length ? 'No models match the selected filters.' : 'No models listed yet.'}</p>
        </div> : <ModelCardTrack items={shown} keyOf={model => model.id} borderless activeKey={active?.id}
            markOf={model => listedIds.has(model.id) ? 'In model picker' : undefined} renderCard={(model, fill) => (
            <CloudModelCard providerId={providerId} providerName={preset?.name ?? providerId} model={model} fill={fill}
                active={active?.id === model.id} listed={listedIds.has(model.id)} onSelect={() => setActiveId(model.id)}
                onToggle={engine && model.kind !== 'realtime' ? () => void toggle(model) : undefined} />
        )} />}

        {active && <ModelSpecs key={active.id} model={active} fullName={fullName(active)}
            baseUrl={engine?.base_url ?? preset?.api ?? ''} engine={engine} busy={busy}
            listed={listedIds.has(active.id)} inChat={chatModel === fullName(active)}
            incomplete={Boolean(engine?.models.some(entry => entry.id === active.id && (!entry.kind || (!entry.metadata?.source && active.source))))}
            onSaveDetails={kind => void run('save', () => saveModel(active, modelRecord({ ...active, kind })))}
            onUse={() => void use(active)} onTest={() => void test(active)} onToggle={() => void toggle(active)} />}
    </div>;
}
