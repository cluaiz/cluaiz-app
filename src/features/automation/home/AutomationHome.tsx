import { useMemo, useState } from 'react';
import { Bot, Plus, Upload, Workflow } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card, CardStat } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Tabs } from '@cluaiz/ui/navigation';
import type { FlowRun, FlowSummary } from '../../../api/engine/automation';
import { flowKey } from '../useFlows';
import { FlowCard } from './FlowCard';
import { summary } from './homeText';
import { isAgent } from './WorkflowRow';

/** The pages of the Automation section. Agent files (Personal and each project) are in Work, not here. */
export type Section = 'chat' | 'home' | 'activity' | 'workflows' | 'agents' | 'runs' | 'approvals' | 'connections';
type Show = 'all' | 'automations' | 'tools';

/**
 * Overview of one home (Personal or a project): four counts, then every automation as a card with its steps
 * drawn on it. A filter splits plain automations from the ones chats call as tools. Runs and Approvals have
 * their own pages; the counts open them.
 */
export function AutomationHome({ flows, runs, busy, onGo, onOpen, onToggle, onNew, onNewAgent, onImport }: {
    flows: FlowSummary[]; runs: FlowRun[]; busy: string | null; onGo: (section: Section) => void; onOpen: (flow: FlowSummary) => void;
    onToggle: (flow: FlowSummary, on: boolean) => void; onNew: () => void; onNewAgent: () => void; onImport: () => void;
}) {
    const [show, setShow] = useState<Show>('all');
    const counts = useMemo(() => summary(flows, runs), [flows, runs]);
    const shown = flows.filter(flow => show === 'all' || (show === 'tools') === isAgent(flow));
    const stats: { label: string; value: number; go: Section }[] = [
        { label: 'Running now', value: counts.running, go: 'runs' },
        { label: 'Failed today', value: counts.failedToday, go: 'runs' },
        { label: 'Waiting for you', value: counts.waiting, go: 'approvals' },
        { label: 'Turned on', value: counts.on, go: 'workflows' },
    ];

    return <div className="space-y-5">
        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
            {stats.map(stat => <Card key={stat.label} interactive onClick={() => onGo(stat.go)} aria-label={`${stat.label}: ${stat.value}`}>
                <CardStat label={stat.label} value={stat.value} />
            </Card>)}
        </div>

        <div className="flex flex-wrap items-center gap-sm">
            <Tabs<Show> variant="pill" size="sm" aria-label="Show" value={show} onChange={setShow} overflow={false}
                items={[{ id: 'all', label: 'All' }, { id: 'automations', label: 'Automations' }, { id: 'tools', label: 'Chat tools' }]} />
            <span className="flex-1" />
            <Button variant="ghost" size="sm" onClick={onImport}><Upload className="h-4 w-4" />Import</Button>
            <Button variant="outline" size="sm" onClick={onNewAgent}><Bot className="h-4 w-4" />New chat tool</Button>
            <Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New automation</Button>
        </div>

        {shown.length === 0
            ? <EmptyState icon={<Workflow className="h-8 w-8" />} title={flows.length ? 'Nothing here with this filter' : 'No automations here yet'}
                description={flows.length ? 'Pick All to see every automation.' : 'Make one, or ask the chat to make one for you.'}
                action={flows.length ? undefined : <Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New automation</Button>} />
            : <div className="grid grid-cols-1 gap-md md:grid-cols-2 xl:grid-cols-3">
                {shown.map(flow => <FlowCard key={flowKey(flow)} flow={flow} busy={busy} onOpen={onOpen} onToggle={onToggle} />)}
            </div>}
    </div>;
}
