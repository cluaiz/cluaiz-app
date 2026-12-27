import { FolderOpen, Layers, User } from '@cluaiz/ui/icon';
import { Dropdown, type DropdownEntry } from '@cluaiz/ui/select';
import type { Home } from '../../../api/engine/automation';
import type { Place, Scope } from './places';

const ALL = 'all', PERSONAL = 'personal';
const valueOf = (home: Home) => home ?? PERSONAL;

/** Which places the page shows: all, Personal, or one project. `withAll` false: the page works in one place at a time. */
export function PlaceChooser({ scope, places, onChange, withAll = true, className = '' }: {
    scope: Scope; places: Place[]; onChange: (scope: Scope) => void; withAll?: boolean; className?: string;
}) {
    const projects = places.filter(place => place.home !== null);
    const missing = scope.home !== null && !scope.all && !projects.some(place => place.home === scope.home);
    const options: DropdownEntry[] = [
        ...(withAll ? [{ value: ALL, label: 'All places', icon: Layers, description: 'Personal and every project' }] : []),
        { value: PERSONAL, label: 'Personal', icon: User, description: 'Yours, in no project' },
        ...(projects.length || missing ? [{ type: 'section' as const, label: 'Projects' }] : []),
        ...projects.map(place => ({ value: place.home!, label: place.name, icon: FolderOpen })),
        ...(missing ? [{ value: scope.home!, label: scope.home!, icon: FolderOpen }] : []),
    ];
    return <Dropdown size="sm" select="single" aria-label="Place" className={`min-w-0 max-w-52 ${className}`} searchable={projects.length > 8}
        icon={scope.all && withAll ? Layers : scope.home === null ? User : FolderOpen} value={scope.all && withAll ? ALL : valueOf(scope.home)} options={options}
        onChange={value => onChange(value === ALL ? { all: true, home: null } : { all: false, home: value === PERSONAL ? null : value })} />;
}

/** Where an item lives, on its row or card */
export function PlaceLabel({ name, personal, className = '' }: { name: string; personal: boolean; className?: string }) {
    const Icon = personal ? User : FolderOpen;
    return <span className={`inline-flex min-w-0 items-center gap-xs text-sm text-[var(--text-secondary)] ${className}`} title={personal ? 'Personal' : `Project ${name}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{name}</span>
    </span>;
}
