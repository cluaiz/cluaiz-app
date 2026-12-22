import { useEffect, useMemo, useState } from 'react';
import { buildSections, filterDocs } from '../../../packages/sdk-showcase/src/Showcase';
import { COMPONENT_DOCS } from '../../../packages/sdk-showcase/src/registry';
import type { ComponentDoc } from '../../../packages/sdk-showcase/src/types';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { AccordionGroup, AccordionItem } from '@cluaiz/ui/display';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Boxes, Code2, Cpu, Layers, Package, Search } from '@cluaiz/ui/icon';
import { Lock } from '@cluaiz/ui/icon/lucide';
import { useApiStore } from '../../store/api/useApiStore';
import { catalogPillars } from '../api/utils/catalogGroups';
import type { ApiEndpoint } from '../api/types';
import { APP_API_ITEMS, type AppApiItem } from './AppStudioAppTab';
import { getCepExtensionAccess } from './cepExtensionAccess';
import { setToolkitParams, toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

type SdkCategoryId = 'all' | 'theme' | 'ui' | 'icon' | 'emoji' | 'picker' | 'code' | 'preview' | 'chat' | 'app' | 'cep' | 'build';
type CepAccessFilter = 'all' | 'allowed' | 'blocked';

const SDK_CATEGORIES: { id: SdkCategoryId; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'theme', label: 'Theme' },
    { id: 'ui', label: 'UI' },
    { id: 'icon', label: 'Icon' },
    { id: 'emoji', label: 'Emoji' },
    { id: 'picker', label: 'Picker' },
    { id: 'code', label: 'Code' },
    { id: 'preview', label: 'Preview' },
    { id: 'chat', label: 'Chat' },
    { id: 'app', label: 'App' },
    { id: 'cep', label: 'CEP' },
    { id: 'build', label: 'Build' },
];

const BUILD_ITEMS: { id: string; label: string }[] = [
    { id: 'build', label: 'Build & Import' },
    ...(import.meta.env.DEV ? [{ id: 'preview', label: 'Preview' }] : []),
];

const IMPORT_CATEGORY: Record<string, Exclude<SdkCategoryId, 'all' | 'app' | 'cep' | 'build'>> = {
    theme: 'theme',
    button: 'ui',
    input: 'ui',
    choice: 'ui',
    select: 'ui',
    form: 'ui',
    display: 'ui',
    feedback: 'ui',
    overlay: 'ui',
    menu: 'ui',
    hooks: 'ui',
    layout: 'ui',
    navigation: 'ui',
    icon: 'icon',
    emoji: 'emoji',
    picker: 'picker',
    code: 'code',
    markdown: 'code',
    chat: 'chat',
};

const PACKAGE_CATEGORY: Record<string, Exclude<SdkCategoryId, 'all' | 'app' | 'cep' | 'build'>> = {
    icon: 'icon',
    emoji: 'emoji',
    picker: 'picker',
    editor: 'code',
    content: 'code',
    preview: 'preview',
    chat: 'chat',
};

function docCategories(doc: ComponentDoc): Set<SdkCategoryId> {
    const out = new Set<SdkCategoryId>();
    for (const match of doc.importLine.matchAll(/@cluaiz\/ui\/([a-z-]+)/g)) {
        const mapped = IMPORT_CATEGORY[match[1]];
        if (mapped) out.add(mapped);
    }
    for (const match of doc.importLine.matchAll(/@cluaiz\/([a-z-]+)(?:[/'"]|$)/g)) {
        const mapped = PACKAGE_CATEGORY[match[1]];
        if (mapped) out.add(mapped);
    }
    if (out.size === 0) out.add('ui');
    return out;
}

/** The open UI SDK page: the `component` URL parameter, or empty when on the Overview landing page. */
export function useSdkComponentId(): string {
    useToolkitUrl();
    const id = toolkitParam('component');
    return COMPONENT_DOCS.some(doc => doc.id === id) ? id : '';
}

function initialCategoryFromPanel(panel: string): SdkCategoryId {
    if (panel === 'app') return 'app';
    if (panel === 'cep') return 'cep';
    if (panel === 'build' || panel === 'preview') return 'build';
    return 'all';
}

/** Single collapsible App SDK sidebar (API Explorer style, all groups collapsed by default). */
export function SdkShowcaseNav({ onNavigate }: { onNavigate?: () => void }) {
    useToolkitUrl();
    const activePanel = toolkitParam('panel') || 'sdk';
    const activeComponentId = useSdkComponentId();
    const activeAppId = toolkitParam('app') || APP_API_ITEMS[0]?.id || '';
    const { apiData, loadApiData, activeEndpoint, selectEndpoint } = useApiStore();

    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<SdkCategoryId>(() => initialCategoryFromPanel(activePanel));
    const [cepFilter, setCepFilter] = useState<CepAccessFilter>('all');
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
    const [openSubgroups, setOpenSubgroups] = useState<Record<string, boolean>>({});

    useEffect(() => {
        if (category === 'cep' || activePanel === 'cep') loadApiData();
    }, [category, activePanel, loadApiData]);

    const toggleGroup = (id: string) => setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));
    const toggleSubgroup = (id: string) => setOpenSubgroups(prev => ({ ...prev, [id]: !prev[id] }));
    const hasQuery = query.trim().length > 0;
    const isGroupOpen = (id: string) => hasQuery || Boolean(openGroups[id]);
    const isSubOpen = (id: string) => hasQuery || Boolean(openSubgroups[id]);

    const sections = useMemo(() => {
        if (category === 'app' || category === 'cep' || category === 'build') return [];
        const matched = filterDocs(query).filter(doc => category === 'all' || docCategories(doc).has(category));
        return buildSections(matched);
    }, [query, category]);

    const appGroups = useMemo(() => {
        if (category !== 'app' && category !== 'all') return [];
        const q = query.trim().toLowerCase();
        const items = q
            ? APP_API_ITEMS.filter(i => i.label.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
            : APP_API_ITEMS;
        const map = new Map<string, AppApiItem[]>();
        for (const item of items) {
            const list = map.get(item.group) ?? [];
            list.push(item);
            map.set(item.group, list);
        }
        return Array.from(map.entries());
    }, [query, category]);

    const cepPillars = useMemo(() => {
        if (category !== 'cep') return [];
        const q = query.trim().toLowerCase();
        return catalogPillars(apiData)
            .map(pillar => {
                const subgroups = pillar.subgroups
                    .map(sub => {
                        const endpoints = sub.endpoints.filter(ep => {
                            const access = getCepExtensionAccess(ep.path);
                            if (cepFilter === 'allowed' && !access.allowed) return false;
                            if (cepFilter === 'blocked' && access.allowed) return false;
                            if (!q) return true;
                            return ep.path.toLowerCase().includes(q)
                                || ep.method.toLowerCase().includes(q)
                                || (ep.desc && ep.desc.toLowerCase().includes(q))
                                || sub.title.toLowerCase().includes(q);
                        });
                        return { ...sub, endpoints };
                    })
                    .filter(sub => sub.endpoints.length > 0);
                const totalEndpoints = subgroups.reduce((sum, s) => sum + s.endpoints.length, 0);
                return { ...pillar, subgroups, totalEndpoints };
            })
            .filter(pillar => pillar.totalEndpoints > 0);
    }, [apiData, category, cepFilter, query]);

    const buildItems = useMemo(() => {
        if (category !== 'build' && category !== 'all') return [];
        const q = query.trim().toLowerCase();
        return q ? BUILD_ITEMS.filter(item => item.label.toLowerCase().includes(q)) : BUILD_ITEMS;
    }, [query, category]);

    const handleCategoryChange = (next: SdkCategoryId) => {
        setCategory(next);
        if (next === 'app') setToolkitParams({ panel: 'app', app: activeAppId || null, component: null, endpoint: null, method: null });
        else if (next === 'cep') setToolkitParams({ panel: 'cep', component: null });
        else if (next === 'build') setToolkitParams({ panel: 'build', component: null, endpoint: null, method: null });
        else if (activePanel !== 'sdk') setToolkitParams({ panel: null, endpoint: null, method: null });
    };

    const handleSelectCep = (ep: ApiEndpoint) => {
        selectEndpoint(ep);
        setToolkitParams({ panel: 'cep', endpoint: ep.path, method: ep.method, component: null });
        onNavigate?.();
    };

    const isEmpty = sections.length === 0 && appGroups.length === 0 && cepPillars.length === 0 && buildItems.length === 0;

    return (
        <nav aria-label="App SDK" className="flex min-h-0 flex-1 flex-col gap-sm px-sm">
            <div className="shrink-0 space-y-sm px-xs">
                <Input
                    sizeVariant="sm"
                    placeholder={category === 'cep' ? 'Search CEP methods…' : 'Search components…'}
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    leftIcon={<Search size={13} />}
                    clearable
                    onClear={() => setQuery('')}
                />
                <div className="custom-scrollbar overflow-x-auto pb-xs">
                    <Tabs
                        variant="pill"
                        size="xs"
                        overflow={false}
                        aria-label="SDK categories"
                        items={SDK_CATEGORIES}
                        value={category}
                        onChange={handleCategoryChange}
                    />
                </div>
                {category === 'cep' && (
                    <Tabs
                        variant="track"
                        size="xs"
                        overflow={false}
                        aria-label="Extension access filter"
                        items={[
                            { id: 'all' as CepAccessFilter, label: 'All' },
                            { id: 'allowed' as CepAccessFilter, label: 'Allowed' },
                            { id: 'blocked' as CepAccessFilter, label: 'Blocked' },
                        ]}
                        value={cepFilter}
                        onChange={setCepFilter}
                    />
                )}
            </div>

            <div className="custom-scrollbar min-h-0 flex-1 space-y-sm overflow-y-auto pb-sm">
                {isEmpty && (
                    <p className="px-md py-sm text-sm text-[var(--text-muted)]">No matching items.</p>
                )}

                {sections.map(section => (
                    <AccordionGroup
                        key={`sdk:${section.id}`}
                        icon={<Layers size={14} className="shrink-0 text-[var(--text-muted)]" />}
                        title={section.title ?? section.id}
                        count={section.items.length}
                        open={isGroupOpen(`sdk:${section.id}`)}
                        onToggle={() => toggleGroup(`sdk:${section.id}`)}
                    >
                        {section.items.map(item => (
                            <AccordionItem
                                key={item.id}
                                selected={activePanel === 'sdk' && activeComponentId === item.id}
                                onClick={() => { setToolkitParams({ panel: null, component: item.id }); onNavigate?.(); }}
                            >
                                <span className="min-w-0 truncate">{item.label}</span>
                            </AccordionItem>
                        ))}
                    </AccordionGroup>
                ))}

                {appGroups.map(([group, items]) => (
                    <AccordionGroup
                        key={`app:${group}`}
                        icon={<Boxes size={14} className="shrink-0 text-[var(--text-muted)]" />}
                        title={group}
                        count={items.length}
                        open={isGroupOpen(`app:${group}`)}
                        onToggle={() => toggleGroup(`app:${group}`)}
                    >
                        {items.map(item => (
                            <AccordionItem
                                key={item.id}
                                selected={activePanel === 'app' && activeAppId === item.id}
                                onClick={() => { setToolkitParams({ panel: 'app', app: item.id, component: null }); onNavigate?.(); }}
                            >
                                <span className="min-w-0 truncate">{item.label}</span>
                            </AccordionItem>
                        ))}
                    </AccordionGroup>
                ))}

                {cepPillars.map(pillar => {
                    const PillarIcon = pillar.icon;
                    return (
                        <AccordionGroup
                            key={`cep:${pillar.id}`}
                            icon={<PillarIcon className={`h-3.5 w-3.5 shrink-0 ${pillar.iconColor}`} />}
                            title={pillar.title}
                            count={pillar.totalEndpoints}
                            open={isGroupOpen(`cep:${pillar.id}`)}
                            onToggle={() => toggleGroup(`cep:${pillar.id}`)}
                        >
                            {pillar.subgroups.map(sub => {
                                const SubIcon = sub.icon;
                                const subKey = `cep:${pillar.id}:${sub.id}`;
                                return (
                                    <AccordionGroup
                                        key={subKey}
                                        level="subgroup"
                                        icon={<SubIcon className={`h-3 w-3 shrink-0 ${sub.iconColor}`} />}
                                        title={sub.title}
                                        count={sub.endpoints.length}
                                        open={isSubOpen(subKey)}
                                        onToggle={() => toggleSubgroup(subKey)}
                                    >
                                        {sub.endpoints.map(ep => {
                                            const access = getCepExtensionAccess(ep.path);
                                            const selected = activePanel === 'cep' && activeEndpoint?.path === ep.path && activeEndpoint?.method === ep.method;
                                            return (
                                                <AccordionItem
                                                    key={`${ep.method}:${ep.path}`}
                                                    selected={selected}
                                                    onClick={() => handleSelectCep(ep)}
                                                    action={!access.allowed ? (
                                                        <Tooltip title={access.reason} position="right">
                                                            <span aria-label={access.reason} className="inline-flex shrink-0 items-center justify-center p-xs text-[var(--text-muted)]">
                                                                <Lock size={12} />
                                                            </span>
                                                        </Tooltip>
                                                    ) : undefined}
                                                >
                                                    <span className={`flex min-w-0 items-center gap-xs ${access.allowed ? '' : 'opacity-60'}`}>
                                                        <Code2 size={11} className="shrink-0 text-[var(--text-muted)]" />
                                                        <span className="truncate font-mono text-xs">{ep.path}</span>
                                                    </span>
                                                </AccordionItem>
                                            );
                                        })}
                                    </AccordionGroup>
                                );
                            })}
                        </AccordionGroup>
                    );
                })}

                {buildItems.length > 0 && (
                    <AccordionGroup
                        icon={<Package size={14} className="shrink-0 text-[var(--text-muted)]" />}
                        title="Build & Package"
                        count={buildItems.length}
                        open={isGroupOpen('build:root')}
                        onToggle={() => toggleGroup('build:root')}
                    >
                        {buildItems.map(item => (
                            <AccordionItem
                                key={item.id}
                                selected={activePanel === item.id}
                                onClick={() => { setToolkitParams({ panel: item.id, component: null }); onNavigate?.(); }}
                            >
                                <span className="min-w-0 truncate">{item.label}</span>
                            </AccordionItem>
                        ))}
                    </AccordionGroup>
                )}

                {category === 'cep' && apiData.length === 0 && (
                    <div className="flex items-center gap-xs px-md py-sm text-xs text-[var(--text-muted)]">
                        <Cpu size={12} />
                        <span>Loading Engine CEP methods…</span>
                    </div>
                )}
            </div>
        </nav>
    );
}
