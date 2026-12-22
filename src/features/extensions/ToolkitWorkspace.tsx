import { lazy, Suspense, useEffect, useState } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { ProviderPanel } from './ProviderPanel';
import { useModelCatalogueStore } from './modelCatalogueStore';
import { isToolSection, SECTION_KIND } from './toolPackages';

const Tools = lazy(() => import('./ToolCatalogue').then(module => ({ default: module.ToolCatalogue })));
const Models = lazy(() => import('./ModelCatalogue').then(module => ({ default: module.ModelCatalogue })));

import { TOOLKIT_SECTIONS, toolkitSection, type ToolkitSectionId } from './toolkitNavigation';
export { TOOLKIT_SECTIONS, toolkitSection, type ToolkitSectionId };

/** Model and tool catalogues share the sidebar section. */
export function ToolkitWorkspace() {
    const [section, setSection] = useState<ToolkitSectionId>(() => toolkitSection(location.search));
    const modelPlace = useModelCatalogueStore(state => state.place);

    useEffect(() => {
        const restore = () => setSection(toolkitSection(location.search));
        window.addEventListener('popstate', restore);
        window.addEventListener('toolkit-section-change', restore);
        return () => {
            window.removeEventListener('popstate', restore);
            window.removeEventListener('toolkit-section-change', restore);
        };
    }, []);

    return (
        <section className="flex flex-col h-full min-h-0 bg-[var(--bg-primary)] text-[var(--text-primary)]">
            {/* Main Content Area — No rigid top header; navigation driven by primary Sidebar */}
            <div className="flex-1 min-h-0 overflow-auto">
                {section === 'models' && modelPlace === 'cloud' && <ProviderPanel />}
                {section === 'models' && modelPlace !== 'cloud' && (
                    <Suspense fallback={<PageSkeleton variant="cards" count={8} label="Opening models catalogue" className="p-xl" />}>
                        <Models />
                    </Suspense>
                )}
                {isToolSection(section) && (
                    <Suspense fallback={<PageSkeleton variant="cards" count={8} label="Opening tools catalogue" className="p-xl" />}>
                        <Tools key={section} initialKind={SECTION_KIND[section]} />
                    </Suspense>
                )}
            </div>
        </section>
    );
}
