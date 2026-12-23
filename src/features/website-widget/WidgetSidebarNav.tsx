import { showPage } from '../../store/ui/useLayoutStore';
import { Inbox, LayoutDashboard, Palette, Users } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { WidgetSidebarChat } from './WidgetSidebarChat';
import {
    WIDGET_PAGES,
    useWidgetNavStore,
    type WidgetPageId,
    type WidgetSidebarMode,
} from './widgetNavStore';

const PAGE_ICONS: Record<WidgetPageId, typeof Palette> = {
    studio: Palette,
    overview: LayoutDashboard,
    inbox: Inbox,
    crm: Users,
};

export function WidgetSidebarNav({ onNavigate }: { onNavigate?: () => void }) {
    const page = useWidgetNavStore(state => state.page);
    const sidebarMode = useWidgetNavStore(state => state.sidebarMode);
    const setPage = useWidgetNavStore(state => state.setPage);
    const setSidebarMode = useWidgetNavStore(state => state.setSidebarMode);

    const select = (id: WidgetPageId) => {
        setPage(id);
        onNavigate?.();
        showPage();
    };

    return (
        <div className="flex h-full min-h-0 flex-col gap-sm">
            <div className="shrink-0 px-sm">
                <Tabs
                    variant="segment"
                    size="sm"
                    fullWidth
                    value={sidebarMode}
                    onChange={val => setSidebarMode(val as WidgetSidebarMode)}
                    aria-label="Website Widget sidebar mode"
                    items={[
                        { id: 'menu', label: 'Menu' },
                        { id: 'chat', label: 'Chat' },
                    ]}
                />
            </div>

            {sidebarMode === 'chat' ? (
                <WidgetSidebarChat />
            ) : (
                <nav aria-label="Website Widget" className="space-y-xs px-sm">
                    {WIDGET_PAGES.map(({ id, label }) => {
                        const Icon = PAGE_ICONS[id];
                        return (
                            <button
                                key={id}
                                type="button"
                                aria-current={page === id ? 'page' : undefined}
                                className="state-layer flex w-full cursor-pointer items-center gap-sm rounded-md px-md py-sm text-left text-base text-[var(--text-secondary)] aria-[current=page]:bg-[var(--state-selected)] aria-[current=page]:text-[var(--text-primary)]"
                                onClick={() => select(id)}
                            >
                                <Icon size={14} aria-hidden="true" />
                                <span className="min-w-0 truncate">{label}</span>
                            </button>
                        );
                    })}
                </nav>
            )}
        </div>
    );
}
