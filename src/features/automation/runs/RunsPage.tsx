import { Tabs } from '@cluaiz/ui/navigation';
import type { FlowRun } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';
import { ActivityPage } from '../home/ActivityPage';
import { RunList } from '../RunList';

/** Runs of the automations, and Activity: everything the Engine did */
export function RunsPage({ runs, busy, filters, onFilter, onRerun, onMore, loadingMore }: {
    runs: FlowRun[]; busy: string | null; filters: Filters; onFilter: (change: Filters) => void;
    onRerun: (record: FlowRun, step: string) => void; onMore?: () => void; loadingMore?: boolean;
}) {
    const tab = filters.tab === 'activity' ? 'activity' : 'runs';
    return <div className="space-y-lg">
        <Tabs variant="underline" size="sm" aria-label="Show" value={tab} onChange={next => onFilter({ tab: next === 'activity' ? next : undefined })}
            items={[{ id: 'runs', label: 'Runs' }, { id: 'activity', label: 'Activity' }]} />
        {tab === 'activity' ? <ActivityPage runs={runs} /> : <RunList runs={runs} busy={busy} onRerun={onRerun} onMore={onMore} loadingMore={loadingMore} />}
    </div>;
}
