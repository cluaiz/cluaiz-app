import { useMemo, useState } from 'react';
import { buildSections, filterDocs } from '../../../packages/sdk-showcase/src/Showcase';
import { COMPONENT_DOCS } from '../../../packages/sdk-showcase/src/registry';
import { Input } from '@cluaiz/ui/input';
import { setToolkitParams, toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

/** The open UI SDK page: the `component` URL parameter, or the first component. */
export function useSdkComponentId(): string {
    useToolkitUrl();
    const id = toolkitParam('component');
    return COMPONENT_DOCS.some(doc => doc.id === id) ? id : COMPONENT_DOCS[0]?.id ?? '';
}

/** App Studio, UI SDK tab: search and the grouped component list, drawn in the App's main sidebar. */
export function SdkShowcaseNav({ onNavigate }: { onNavigate?: () => void }) {
    const activeId = useSdkComponentId();
    const [query, setQuery] = useState('');
    const sections = useMemo(() => buildSections(filterDocs(query)), [query]);
    return <nav aria-label="SDK components" className="flex min-h-0 flex-1 flex-col gap-sm px-sm">
        <div className="shrink-0 px-xs">
            <Input sizeVariant="sm" placeholder="Search components" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 space-y-md overflow-y-auto pb-sm">
        {sections.length === 0 && <p className="px-md text-sm text-[var(--text-muted)]">No component matches.</p>}
        {sections.map(section => <div key={section.id} className="space-y-xs">
            <p className="px-md pt-sm pb-xs text-sm text-[var(--text-muted)]">{section.title}</p>
            {section.items.map(item => <button key={item.id} type="button"
                aria-current={activeId === item.id ? 'page' : undefined}
                className="flex w-full cursor-pointer items-center gap-sm rounded-[var(--radius-md)] px-md py-sm text-left text-base hover:bg-[var(--state-hover)] aria-[current=page]:bg-[var(--bg-tertiary)]"
                onClick={() => { setToolkitParams({ component: item.id }); onNavigate?.(); }}>
                <span className="min-w-0 truncate">{item.label}</span>
            </button>)}
        </div>)}
        </div>
    </nav>;
}
