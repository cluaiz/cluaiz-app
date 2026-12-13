import { Box, Maximize2, Palette, Type, X } from '@cluaiz/ui/icon';
import { Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { COMPONENT_GROUPS } from '../catalog';
import { filterGroups, useShowcaseSelection } from '../selection';


/** Clean, logo-free showcase sidebar built strictly with Cluaiz UI components. */
export function ShowcaseSidebar({ className = '' }: { className?: string }) {
    const { selectedId, setSelectedId, searchQuery, setSearchQuery } = useShowcaseSelection();
    const filteredGroups = filterGroups(searchQuery);

    return (
        <aside className={`flex h-full min-h-0 flex-col select-none ${className}`}>
            <div className="space-y-md border-b border-[var(--border-color)] p-lg">
                <div className="flex items-center justify-between gap-sm">
                    <div>
                        <span className="block text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">
                            @cluaiz/ui
                        </span>
                        <span className="font-mono text-2xs text-[var(--text-muted)]">UI Components</span>
                    </div>
                    <Badge variant="outline">{COMPONENT_GROUPS.flatMap(g => g.items).length}</Badge>
                </div>

                <div className="flex items-center gap-1.5">
                    <Input
                        sizeVariant="sm"
                        placeholder="Search components..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Clear search"
                            onClick={() => setSearchQuery('')}
                            className="h-8 w-8 shrink-0"
                        >
                            <X className="h-3.5 w-3.5" />
                        </Button>
                    )}
                </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-md scrollbar-thin">
                {filteredGroups.map((group) => (
                    <div key={group.group} className="space-y-xs">
                        <div className="flex items-center justify-between px-2.5 pb-xs text-2xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            <span>{group.group}</span>
                            <span className="font-mono text-[10px]">{group.items.length}</span>
                        </div>
                        {group.items.map((item) => {
                            const isActive = selectedId === item.id;
                            return (
                                <Button
                                    key={item.id}
                                    type="button"
                                    variant={isActive ? 'secondary' : 'ghost'}
                                    size="sm"
                                    onClick={() => setSelectedId(item.id)}
                                    className={`w-full justify-between px-2.5 py-sm text-sm ${
                                        isActive
                                            ? 'border border-[var(--accent-color)]/30 bg-[var(--accent-color)]/15 font-bold text-[var(--accent-color)]'
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    <span className="flex items-center gap-sm truncate">
                                        {item.id === 'typography' ? <Type className="h-3.5 w-3.5 shrink-0" /> :
                                         item.id === 'colors' ? <Palette className="h-3.5 w-3.5 shrink-0" /> :
                                         item.id === 'radius' ? <Maximize2 className="h-3.5 w-3.5 shrink-0" /> :
                                         <Box className="h-3.5 w-3.5 shrink-0" />}
                                        <span className="truncate">{item.label}</span>
                                    </span>
                                    {item.tag && (
                                        <Badge tone={isActive ? 'accent' : 'neutral'} variant={isActive ? 'solid' : 'outline'} className="ml-sm text-[10px]">
                                            {item.tag}
                                        </Badge>
                                    )}
                                </Button>
                            );
                        })}
                    </div>
                ))}
            </div>
        </aside>
    );
}
