import { lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { ExtensionPackageImport } from './ExtensionPackageImport';
import { AppStudioAppTab } from './AppStudioAppTab';
import { AppStudioCepTab } from './AppStudioCepTab';
import { setToolkitParams, toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

const DeveloperPreview = lazy(() => import('./DeveloperExtensionWorkspace'));
const Showcase = lazy(() => import('../../components/ComponentShowcase').then((m) => ({ default: m.ComponentShowcase })));
const panels = [
    { id: 'build', label: 'Build' },
    { id: 'sdk', label: 'UI SDK' },
    { id: 'app', label: 'App API' },
    { id: 'cep', label: 'CEP & Engine' },
    ...(import.meta.env.DEV ? [{ id: 'preview', label: 'Preview' }] : []),
];

export function AppStudio() {
    useToolkitUrl();
    const panel = panels.find(item => item.id === toolkitParam('panel'))?.id ?? 'build';

    return (
        <section className="flex h-full min-h-0 flex-col">
            <header className="shrink-0 border-b border-[var(--border-color)] px-xl pt-5">
                <h1 className="mb-md text-xl font-bold">App Studio</h1>
                <Tabs variant="underline" aria-label="App Studio" items={panels} value={panel} onChange={value => setToolkitParams({ panel: value === 'build' ? null : value, component: null })} />
            </header>
            <div className="min-h-0 flex-1 overflow-auto">
                {panel === 'sdk' && <Suspense fallback={<p role="status" className="p-xl">Opening UI SDK…</p>}><Showcase /></Suspense>}
                {panel === 'app' && <AppStudioAppTab />}
                {panel === 'cep' && <AppStudioCepTab />}
                {panel === 'preview' && <Suspense fallback={<p role="status" className="p-xl">Opening preview…</p>}><DeveloperPreview /></Suspense>}
                {panel === 'build' && <div className="mx-auto w-full max-w-4xl space-y-5 p-xl">
                    <Card>
                        <CardHeader><CardTitle>Build an extension</CardTitle></CardHeader>
                        <CardContent className="space-y-md text-base text-[var(--text-secondary)]">
                            <p>Create a project with the Cluaiz extension devkit. Run these commands from the generated project, then choose the resulting package below.</p>
                            <pre className="overflow-x-auto rounded-[var(--radius-lg)] bg-[var(--bg-tertiary)] p-md font-mono"><code>{'npm install\nnpm run check\nnpm run build\nnpm run pack'}</code></pre>
                        </CardContent>
                    </Card>
                    <ExtensionPackageImport />
                </div>}
            </div>
        </section>
    );
}
