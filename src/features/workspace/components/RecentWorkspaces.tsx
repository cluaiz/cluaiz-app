import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';

const { Loader2 } = AnimatedIcons;

interface RecentWorkspacesProps {
    workspaces: { id: string; path: string; name: string }[];
    openingPath: string | null;
    onOpen: (id: string, path: string) => void;
}

export function RecentWorkspaces({ workspaces, openingPath, onOpen }: RecentWorkspacesProps) {
    return (
        <div className="w-full mt-8 text-left">
            <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-[var(--text-muted)]">Workspaces</h4>
                <span className="text-px-10 text-[var(--text-muted)] font-mono">Recent</span>
            </div>

            {workspaces.length > 0 ? (
                <div className="space-y-1.5">
                    {workspaces.map((rw) => {
                        const isThisOpening = openingPath === rw.path;
                        return (
                            <div
                                key={rw.path}
                                onClick={() => onOpen(rw.id, rw.path)}
                                className={`group p-2.5 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] border border-[var(--border-color)]/60 hover:border-[var(--border-color)] cursor-pointer transition-all flex items-center justify-between ${
                                    isThisOpening ? 'opacity-80 border-[var(--accent-color)]/60 bg-[var(--accent-color)]/5' : ''
                                }`}
                            >
                                <div className="min-w-0 pr-2">
                                    <div className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate flex items-center gap-2">
                                        <span>{rw.name}</span>
                                        {isThisOpening && (
                                            <span className="text-px-10 text-[var(--accent-color)] font-mono flex items-center gap-1">
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                Loading...
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-px-11 text-[var(--text-muted)] truncate mt-0.5 font-mono">
                                        {rw.path}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                    {isThisOpening ? (
                                        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-color)]" />
                                    ) : null}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="p-3.5 rounded-lg border border-dashed border-[var(--border-color)]/60 text-[var(--text-muted)] text-px-11 text-center font-mono">
                    No recent workspaces. Click Open Folder to start.
                </div>
            )}
        </div>
    );
}
