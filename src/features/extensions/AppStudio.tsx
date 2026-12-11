import { lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { ExtensionPackageImport } from './ExtensionPackageImport';
import { AppStudioAppTab } from './AppStudioAppTab';
import { AppStudioCepTab } from './AppStudioCepTab';
import { setToolkitParams, toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

const DeveloperPreview = lazy(() => import('./DeveloperExtensionWorkspace'));
const Showcase = lazy(async () => {
    const [stage, directory] = await Promise.all([
        import('../../components/ComponentShowcase'),
        import('../../components/showcase/ShowcaseDirectory'),
    ]);
    return { default: function StudioShowcase() {
        return <div className="flex h-full min-h-0 flex-col lg:flex-row">
            <details className="shrink-0 border-b border-[var(--border-color)] lg:hidden">
                <summary className="cursor-pointer px-4 py-2 text-sm">Components</summary>
                <div className="h-64"><directory.ShowcaseDirectory /></div>
            </details>
            <div className="hidden w-64 shrink-0 border-r border-[var(--border-color)] lg:block">
                <directory.ShowcaseDirectory />
            </div>
            <div className="min-w-0 flex-1"><stage.ComponentShowcase /></div>
        </div>;
    } };
});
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
            <header className="shrink-0 border-b border-[var(--border-color)] px-6 pt-5">
                <h1 className="mb-3 text-lg font-bold">App Studio</h1>
                <Tabs variant="underline" items={panels} value={panel} onChange={value => setToolkitParams({ panel: value === 'build' ? null : value })} />
            </header>
            <div className="min-h-0 flex-1 overflow-auto">
                {panel === 'sdk' && <Suspense fallback={<p role="status" className="p-6">Opening UI SDK…</p>}><Showcase /></Suspense>}
                {panel === 'app' && <AppStudioAppTab />}
                {panel === 'cep' && <AppStudioCepTab />}
                {panel === 'preview' && <Suspense fallback={<p role="status" className="p-6">Opening preview…</p>}><DeveloperPreview /></Suspense>}
                {panel === 'build' && <div className="mx-auto w-full max-w-4xl space-y-5 p-6">
                    <Card>
                        <CardHeader><CardTitle>Build an extension</CardTitle></CardHeader>
                        <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
                            <p>Create a project with the Cluaiz extension devkit. Run these commands from the generated project, then choose the resulting package below.</p>
                            <pre className="overflow-x-auto rounded-lg bg-[var(--bg-tertiary)] p-3 font-mono"><code>{'npm install\nnpm run check\nnpm run build\nnpm run pack'}</code></pre>
                        </CardContent>
                    </Card>
                    <ExtensionPackageImport />
                </div>}
            </div>
        </section>
    );
}
