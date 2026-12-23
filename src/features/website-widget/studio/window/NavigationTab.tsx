import { ArrowDown, ArrowUp, FileText, HelpCircle, Home, Info, LayoutGrid, MessageSquare } from 'lucide-react';
import { IconButton } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetStudioConfig, WindowStartView } from '../types';
import type { WindowMenuPageId, WindowNavMode } from './windowTypes';

const PAGE_ICONS: Record<WindowMenuPageId, typeof Home> = {
    home: Home,
    chat: MessageSquare,
    faq: HelpCircle,
    form: FileText,
    about: Info,
};

export function NavigationTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const rich = config.window.rich;
    const isChatOnly = rich.navMode === 'chat-only';
    const homeEnabled = !isChatOnly && (rich.menuItems.find(m => m.id === 'home')?.enabled ?? false);
    const effectiveStart: WindowStartView = homeEnabled ? config.window.startView : 'chat';

    const moveItem = (idx: number, delta: -1 | 1) => {
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= rich.menuItems.length) return;
        onPatch(c => {
            const list = [...c.window.rich.menuItems];
            const [item] = list.splice(idx, 1);
            list.splice(nextIdx, 0, item);
            c.window.rich.menuItems = list;
            return c;
        });
    };

    const togglePage = (id: WindowMenuPageId) => {
        if (id === 'chat') return;
        onPatch(c => {
            const list = c.window.rich.menuItems.map(item =>
                item.id === id ? { ...item, enabled: !item.enabled } : item,
            );
            c.window.rich.menuItems = list;
            if (id === 'home') {
                const on = list.find(i => i.id === 'home')?.enabled ?? false;
                c.window.showHomePage = on;
                if (!on) c.window.startView = 'chat';
            }
            if (id === 'faq') c.window.showFaqPage = list.find(i => i.id === 'faq')?.enabled ?? false;
            if (id === 'form') c.window.showFormPage = list.find(i => i.id === 'form')?.enabled ?? false;
            return c;
        });
    };

    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <LayoutGrid style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Navigation mode</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Open directly into Chat only (no tabs), or enable a customizable multi-page menu.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Widget structure</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={rich.navMode}
                            onChange={val => onPatch(c => {
                                c.window.rich.navMode = val as WindowNavMode;
                                if (val === 'chat-only') c.window.startView = 'chat';
                                return c;
                            })}
                            items={[
                                { id: 'chat-only', label: 'Chat only' },
                                { id: 'multi-page', label: 'Multi-page' },
                            ]}
                        />
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Start screen</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={effectiveStart}
                            onChange={val => onPatch(c => { c.window.startView = val as WindowStartView; return c; })}
                            items={
                                homeEnabled
                                    ? [
                                        { id: 'home', label: 'Home' },
                                        { id: 'chat', label: 'Chat' },
                                    ]
                                    : [{ id: 'chat', label: 'Chat' }]
                            }
                        />
                    </div>
                </div>
            </Card>

            {!isChatOnly && (
                <Card variant="plain" padding="lg" className="gap-lg">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Menu pages & order</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Toggle pages on or off, rename labels, and set their exact order in the bottom bar.
                        </p>
                    </div>

                    <div className="flex flex-col gap-sm">
                        {rich.menuItems.map((item, idx) => {
                            const Icon = PAGE_ICONS[item.id] ?? Home;
                            const isChat = item.id === 'chat';
                            return (
                                <div key={item.id} className="flex flex-wrap items-center gap-sm rounded-md bg-[var(--bg-tertiary)] p-sm">
                                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-primary)] text-[var(--text-secondary)]">
                                        <Icon style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                                    </span>
                                    <div className="min-w-36 flex-1">
                                        <Input
                                            aria-label={`${item.id} menu label`}
                                            value={item.label}
                                            disabled={!canEdit}
                                            onChange={e => onPatch(c => {
                                                c.window.rich.menuItems = c.window.rich.menuItems.map(m =>
                                                    m.id === item.id ? { ...m, label: e.target.value } : m,
                                                );
                                                return c;
                                            })}
                                        />
                                    </div>
                                    <div className="flex items-center gap-xs">
                                        <IconButton
                                            size="md"
                                            disabled={!canEdit || idx === 0}
                                            aria-label={`Move ${item.label} up`}
                                            onClick={() => moveItem(idx, -1)}
                                        >
                                            <ArrowUp style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                                        </IconButton>
                                        <IconButton
                                            size="md"
                                            disabled={!canEdit || idx === rich.menuItems.length - 1}
                                            aria-label={`Move ${item.label} down`}
                                            onClick={() => moveItem(idx, 1)}
                                        >
                                            <ArrowDown style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                                        </IconButton>
                                        {isChat ? (
                                            <Badge tone="accent" size="sm">Required</Badge>
                                        ) : (
                                            <ToggleSwitch
                                                size="sm"
                                                active={item.enabled}
                                                disabled={!canEdit}
                                                aria-label={`Toggle ${item.label} page`}
                                                onToggle={() => togglePage(item.id)}
                                            />
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Card>
            )}
        </div>
    );
}
