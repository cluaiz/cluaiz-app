import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { workspaceExtensions } from '../../extensions/bundled';
import { openExtensionWorkspace } from '../../extensions/navigation';
import { showPage } from '../../store/ui/useLayoutStore';
import { CatalogueStickyHeader } from './CatalogueStickyHeader';
import { InstalledExtensions } from './InstalledExtensions';

export function AppStore() {
    const [query, setQuery] = useState('');
    const search = query.trim().toLowerCase();
    const bundled = workspaceExtensions.list().filter(entry =>
        entry.name.toLowerCase().includes(search) || entry.id.toLowerCase().includes(search)
    );

    return (
        <section className="h-full min-h-0 overflow-auto">
            <CatalogueStickyHeader
                title="App Store"
                subtitle="Open apps included with Cluaiz and install extension packages."
                searchQuery={query}
                onSearchChange={setQuery}
                searchPlaceholder="Search bundled apps…"
            />
            <div className="mx-auto w-full max-w-7xl space-y-6 p-6">
                <section className="space-y-3" aria-label="Bundled apps">
                    <h2 className="text-sm font-semibold">Bundled apps</h2>
                    {bundled.length === 0 && <p className="text-sm text-[var(--text-secondary)]">No bundled apps match your search.</p>}
                    <div className="grid gap-3 md:grid-cols-2">
                        {bundled.map(entry => (
                            <Card key={entry.id}>
                                <CardHeader><CardTitle>{entry.name}</CardTitle></CardHeader>
                                <CardContent className="flex flex-wrap gap-2">
                                    {entry.contributes.views.map(view => (
                                        <Button key={view.id} variant="outline" size="sm" onClick={() => {
                                            openExtensionWorkspace({ extensionId: entry.id, viewId: view.id });
                                            showPage();
                                        }}>Open {view.title}</Button>
                                    ))}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </section>
                <InstalledExtensions />
            </div>
        </section>
    );
}
