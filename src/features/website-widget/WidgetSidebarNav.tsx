import { showPage } from '../../store/ui/useLayoutStore';
import { Inbox, LayoutDashboard, Palette, Settings, Users } from '@cluaiz/ui/icon';
import { ChartLine, FileChartColumn } from '@cluaiz/ui/icon/lucide';
import { SidebarNav, type SidebarSection } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import { WidgetSidebarChat } from './WidgetSidebarChat';
import {
    WIDGET_PAGES,
    useWidgetNavStore,
    type WidgetPageId,
    type WidgetSidebarMode,
} from './widgetNavStore';

const PAGE_ICONS: Record<WidgetPageId, typeof Palette> = {
    overview: LayoutDashboard,
    inbox: Inbox,
    leads: Users,
    analytics: ChartLine,
    reports: FileChartColumn,
    studio: Palette,
    settings: Settings,
};

const SECTIONS: SidebarSection[] = [{ id: 'pages', items: WIDGET_PAGES.map(({ id, label }) => ({ id, label, icon: PAGE_ICONS[id] })) }];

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
                <SidebarNav aria-label="Website Widget" sections={SECTIONS} activeId={page} onSelect={id => select(id as WidgetPageId)} />
            )}
        </div>
    );
}
