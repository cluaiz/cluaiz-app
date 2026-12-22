import { lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { ExtensionPackageImport } from './ExtensionPackageImport';
import { AppStudioAppTab } from './AppStudioAppTab';
import { CepSdkPanel } from './CepSdkPanel';
import { SdkHomePage } from './SdkHomePage';
import { toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

const DeveloperPreview = lazy(() => import('./DeveloperExtensionWorkspace'));
const Showcase = lazy(() => import('../../components/ComponentShowcase').then((m) => ({ default: m.ComponentShowcase })));
const VALID_PANELS = new Set(['overview', 'sdk', 'build', 'app', 'cep', ...(import.meta.env.DEV ? ['preview'] : [])]);

export function AppStudio() {
    useToolkitUrl();
    const raw = toolkitParam('panel');
    const component = toolkitParam('component');
    const panel = VALID_PANELS.has(raw) ? raw : (component ? 'sdk' : 'overview');

    return (
        <section className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1 overflow-auto">
                {panel === 'overview' && <SdkHomePage />}
                {panel === 'sdk' && <Suspense fallback={<PageSkeleton variant="docs" label="Opening App SDK" />}><Showcase /></Suspense>}
                {panel === 'app' && <AppStudioAppTab />}
                {panel === 'cep' && <CepSdkPanel />}
                {panel === 'preview' && <Suspense fallback={<PageSkeleton variant="workspace" label="Opening preview" />}><DeveloperPreview /></Suspense>}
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
