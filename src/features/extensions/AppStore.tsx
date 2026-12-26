import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Layers, Search as SearchIcon } from '@cluaiz/ui/icon';
import { workspaceExtensions } from '../../extensions/bundled';
import { openExtensionWorkspace } from '../../extensions/navigation';
import { showPage } from '../../store/ui/useLayoutStore';
import { InstalledExtensions } from './InstalledExtensions';
import { setToolkitParams } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';
import './store.css';

const STORE_DETAIL_KEYS = ['family', 'model', 'pick', 'package'] as const;
// Capture deep-link detail params before App.tsx mount effect runs core/router.ts pushViewRoute('app-store', true),
// which strips TOOLKIT_QUERY_PARAMS outside /models-and-tools.
const initialStoreDetailParams: Record<string, string> = (() => {
    if (typeof window === 'undefined') return {};
    const path = window.location.pathname.toLowerCase();
    if (path !== '/app-store' && path !== '/app-store/') return {};
    const sp = new URLSearchParams(window.location.search);
    const saved: Record<string, string> = {};
    for (const key of STORE_DETAIL_KEYS) {
        const val = sp.get(key);
        if (val) saved[key] = val;
    }
    return saved;
})();
let initialStoreDetailRestored = false;

const Models = lazy(() => import('./ModelCatalogue').then(m => ({ default: m.ModelCatalogue })));
const Tools = lazy(() => import('./ToolCatalogue').then(m => ({ default: m.ToolCatalogue })));
const categories = ['Models', 'Plugins', 'Skills', 'Connectors'];
const tabs = ['Discover', 'Apps', ...categories, 'Installed'];
const artwork = new Map([
    ['cluaiz.notebook', { icon: Layers, label: 'Project' }],
    ['cluaiz.library', { icon: Layers, label: 'Reference' }],
]);

function launch(extensionId: string, viewId: string) {
    openExtensionWorkspace({ extensionId, viewId });
    showPage();
}

export function AppStore() {
    const [query, setQuery] = useState('');
    const container = useRef<HTMLElement>(null);
    const params = new URLSearchParams(useToolkitUrl());
    useEffect(() => {
        if (initialStoreDetailRestored || Object.keys(initialStoreDetailParams).length === 0) return;
        const timer = window.setTimeout(() => {
            if (initialStoreDetailRestored) return;
            initialStoreDetailRestored = true;
            const path = window.location.pathname.toLowerCase();
            if (path !== '/app-store' && path !== '/app-store/') return;
            const current = new URLSearchParams(window.location.search);
            const missing: Record<string, string> = {};
            for (const [key, val] of Object.entries(initialStoreDetailParams)) {
                if (!current.has(key)) missing[key] = val;
            }
            if (Object.keys(missing).length > 0) {
                const next = new URL(window.location.href);
                for (const [key, val] of Object.entries(missing)) next.searchParams.set(key, val);
                window.history.replaceState(window.history.state, '', next);
                window.dispatchEvent(new Event('cluaiz:toolkit-url'));
            }
        }, 0);
        return () => window.clearTimeout(timer);
    }, []);
    const tab = tabs.find(name => name === params.get('store')) ?? 'Discover';
    const search = query.trim().toLowerCase();
    const modelDetail = params.has('model') || params.has('family');
    const packageDetail = params.has('package');
    const detail = packageDetail || modelDetail;
    const home = tab === 'Discover' && !search && !detail;
    const installed = tab === 'Installed';
    const all = installed || (tab === 'Discover' && !home && !detail);
    const bundled = workspaceExtensions.list().filter(entry =>
        [entry.name, entry.id, artwork.get(entry.id)?.label].some(value => value?.toLowerCase().includes(search))
    );
    const featured = workspaceExtensions.list().find(entry => entry.id === 'cluaiz.notebook');
    function select(name: string) {
        setToolkitParams({ store: name, package: null, family: null, model: null, pick: null, list: null,
            type: null, traits: null, format: null, status: null, picker: null, show: null });
        container.current?.scrollTo(0, 0);
    }
    function changeSearch(value: string) {
        setQuery(value);
        if (detail) select(tab);
    }
    const showModelSection = all || tab === 'Models' || (tab === 'Discover' && modelDetail);
    const packages = !modelDetail && (all || packageDetail || ['Plugins', 'Skills', 'Connectors', 'Apps'].includes(tab));
    return (
        <section ref={container} className="cl-store h-full min-h-0 overflow-auto">
          <div className="mx-auto w-full max-w-7xl space-y-xl p-md sm:p-xl">
            <header className="flex flex-wrap items-center justify-between gap-md"><h1 className="store-title font-bold">Cluaiz Store</h1>
                <div className="order-last min-w-0 w-full sm:order-none sm:w-1/2">
                <Input type="search" className="store-search" aria-label="Search store" sizeVariant="lg" leftIcon={<SearchIcon className="store-search-icon" />}
                    label={query ? undefined : 'Search apps, models, tools and more'} value={query}
                    onChange={e => changeSearch(e.target.value)} clearable onClear={() => changeSearch('')} clearLabel="Clear search" /></div>
                <Button variant={installed ? 'default' : 'outline'} aria-pressed={installed}
                    onClick={() => select('Installed')}>Installed</Button>
            </header>
            <Tabs aria-label="Store categories" variant="underline" size="lg" items={tabs.slice(0, -1)} value={tab} onChange={select} />
            {home && featured?.contributes.views[0] && <Card className="store-hero" padding="lg">
                <span className="store-kicker font-bold uppercase">Featured app</span><h2 className="store-feature-title font-bold">Project</h2>
                <Button size="lg" className="store-feature-open" aria-label="Open featured Project"
                    onClick={() => launch(featured.id, featured.contributes.views[0].id)}>Open</Button>
            </Card>}
            {(home || all || tab === 'Apps') && <section className="space-y-md" aria-label="Bundled apps">
                <div className="flex justify-between"><h2>Apps</h2>{home && <Button variant="link" onClick={() => select('Apps')}>View all ›</Button>}</div>
                <div className="store-grid">
                    {bundled.map(entry => {
                        const art = artwork.get(entry.id);
                        const Icon = art?.icon ?? Layers;
                        return <Card role="article" key={entry.id} className="store-app">
                            <span className="store-icon" data-app={entry.id}><Icon className="w-8 h-8" /></span><div className="min-w-0 flex-1"><strong>{entry.id === 'cluaiz.notebook' ? 'Project' : entry.name}</strong><p>{art?.label}</p></div>
                            {entry.contributes.views.map(view => <Button key={view.id} variant="outline" size="sm"
                                aria-label={`Open ${entry.id === 'cluaiz.notebook' ? 'Project' : view.title}`} onClick={() => launch(entry.id, view.id)}>
                                {entry.contributes.views.length === 1 ? (entry.id === 'cluaiz.notebook' ? 'Project' : 'Open') : view.title}</Button>)}
                        </Card>;
                    })}
                    {bundled.length === 0 && <p className="text-sm text-[var(--text-secondary)]">No bundled apps match your search.</p>}
                </div>
            </section>}
            {home && <section className="space-y-md"><h2>Explore the store</h2>
                <div className="store-categories grid gap-md">
                    {categories.map((name, i) => <Button variant="bare" className="store-tile" key={name}
                        style={{ backgroundPosition: `${i * 100 / 3}% bottom` }} onClick={() => select(name)}>{name}</Button>)}
                </div>
            </section>}
            {(home || all || tab === 'Apps') && <InstalledExtensions search={search} />}
            <Suspense fallback={<p role="status">Loading…</p>}>
                {packages && <section><h2>{all ? 'Plugins, skills and connectors' : tab}</h2>
                    {params.has('package') && <Button variant="outline" onClick={() => select(tab)}>Back</Button>}
                    <Tools key={tab} initialKind={tab === 'Skills' ? 'skill' : tab === 'Connectors' ? 'mcp' : tab === 'Plugins' ? 'plugin' : tab === 'Apps' ? 'extension' : undefined}
                        store={{ search, installed, toolsOnly: tab === 'Plugins' }} /></section>}
                {showModelSection && <section><h2>Models</h2>
                    <Models store={{ search, installed }} /></section>}
            </Suspense>
          </div>
        </section>
    );
}
