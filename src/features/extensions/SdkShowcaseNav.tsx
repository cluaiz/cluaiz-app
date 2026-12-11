import { useMemo, useState } from 'react';
import { buildSections, filterDocs } from '../../../packages/sdk-showcase/src/Showcase';
import { COMPONENT_DOCS } from '../../../packages/sdk-showcase/src/registry';
import { Input } from '../../components/ui/Input';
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
    return <nav aria-label="SDK components" className="flex min-h-0 flex-1 flex-col gap-2 px-2">
        <div className="shrink-0 px-1">
            <Input sizeVariant="sm" placeholder="Search components" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto pb-2">
        {sections.length === 0 && <p className="px-3 text-xs text-[var(--text-muted)]">No component matches.</p>}
        {sections.map(section => <div key={section.id} className="space-y-1">
            <p className="px-3 pt-2 pb-1 text-xs text-[var(--text-muted)]">{section.title}</p>
            {section.items.map(item => <button key={item.id} type="button"
                aria-current={activeId === item.id ? 'page' : undefined}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--bg-tertiary)] aria-[current=page]:bg-[var(--bg-tertiary)]"
                onClick={() => { setToolkitParams({ component: item.id }); onNavigate?.(); }}>
                <span className="min-w-0 truncate">{item.label}</span>
            </button>)}
        </div>)}
        </div>
    </nav>;
}
