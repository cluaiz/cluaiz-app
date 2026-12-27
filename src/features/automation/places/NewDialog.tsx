import { useState } from 'react';
import { SelectableCard } from '@cluaiz/ui/choice';
import { FolderOpen, MessageSquare, User } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import type { Home } from '../../../api/engine/automation';
import type { Place, Scope } from './places';

/** What to begin with: the empty canvas, the short form of an automation that chats use, or a file */
export type NewWay = 'canvas' | 'chat' | 'file';
type Where = 'personal' | 'project' | 'helper';

const WAYS = [
    { value: 'canvas', label: 'An empty automation', description: 'Put the steps together yourself' },
    { value: 'chat', label: 'An automation for chats', description: 'Say what it does; your chats start it when they need it' },
    { value: 'file', label: 'A file', description: 'Import a .yaml or .json automation' },
];

/** Asks where the new thing lives before anything is made. It starts with the place the person stands in. */
export function NewDialog({ places, scope, way: first = 'canvas', onHelper, onNext, onClose }: {
    places: Place[]; scope: Scope; way?: NewWay;
    /** A helper agent in a chat was chosen */
    onHelper?: () => void;
    onNext: (home: Home, way: NewWay) => void; onClose: () => void;
}) {
    const projects = places.filter(place => place.home !== null);
    const [where, setWhere] = useState<Where>(!scope.all && scope.home !== null ? 'project' : 'personal');
    const [project, setProject] = useState(scope.home ?? projects[0]?.home ?? '');
    const [way, setWay] = useState<NewWay>(first);
    const next = () => where === 'helper' ? onHelper?.() : onNext(where === 'personal' ? null : project, way);
    const card = (id: Where, title: string, description: string, Icon: typeof User, disabled = false) =>
        <SelectableCard role="radio" selected={where === id} disabled={disabled} title={title} description={description} icon={<Icon className="h-4 w-4" aria-hidden="true" />} onClick={() => setWhere(id)} />;

    return <Dialog open size="md" onClose={onClose} title="New: where should it live?" description="You choose the place now. It cannot be moved to another place later."
        onSubmit={next} actions={[{ label: 'Cancel', variant: 'ghost', onClick: onClose }, { label: 'Next', type: 'submit', disabled: where === 'project' && !project }]}>
        <div className="space-y-lg">
            <div role="radiogroup" aria-label="Where it lives" className="grid gap-sm">
                {card('personal', 'Personal', 'For yourself. It belongs to no project.', User)}
                {card('project', 'A project', projects.length ? 'It works in the folder of the project and shows there.' : 'You have no project yet. Make one in Work first.', FolderOpen, !projects.length)}
                {onHelper && card('helper', 'One chat', 'A helper agent that only this chat can ask, for example a reviewer.', MessageSquare)}
            </div>
            {where === 'project' && <div className="space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">Project</span>
                <Dropdown select="single" aria-label="Project" className="w-full" triggerClassName="w-full" value={project} onChange={setProject} options={projects.map(place => ({ value: place.home!, label: place.name }))} /></div>}
            {where !== 'helper' && <div className="space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">Start with</span>
                <Dropdown select="single" aria-label="Start with" className="w-full" triggerClassName="w-full" value={way} onChange={value => setWay(value as NewWay)} options={WAYS} /></div>}
        </div>
    </Dialog>;
}
