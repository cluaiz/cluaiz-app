import { navigateTo } from '../../core/router';
import { showPage } from '../../store/ui/useLayoutStore';
import { ChevronLeft, Inbox, LayoutDashboard, Palette, Users } from '@cluaiz/ui/icon';
import { useWidgetNavStore, type WidgetPageId } from './widgetNavStore';

const ITEMS: Array<{ id: WidgetPageId; label: string; Icon: typeof Palette }> = [
    { id: 'studio', label: 'Widget Studio', Icon: Palette },
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'inbox', label: 'Inbox', Icon: Inbox },
    { id: 'crm', label: 'Leads & replies', Icon: Users },
];

export function WidgetSidebarNav({ onNavigate }: { onNavigate?: () => void }) {
    const page = useWidgetNavStore(state => state.page);
    const setPage = useWidgetNavStore(state => state.setPage);

    const select = (id: WidgetPageId) => {
        setPage(id);
        onNavigate?.();
        showPage();
    };

    return (
        <nav aria-label="Website Widget" className="space-y-xs px-sm">
            <button
                type="button"
                className="mb-sm flex w-full cursor-pointer items-center gap-sm rounded-[var(--radius-md)] px-md py-sm text-left text-sm text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]"
                onClick={() => {
                    navigateTo({ view: 'app-store' });
                    onNavigate?.();
                    showPage();
                }}
            >
                <ChevronLeft size={14} aria-hidden="true" />
                Back to Apps
            </button>
            {ITEMS.map(({ id, label, Icon }) => (
                <button
                    key={id}
                    type="button"
                    aria-current={page === id ? 'page' : undefined}
                    className="flex w-full cursor-pointer items-center gap-sm rounded-[var(--radius-md)] px-md py-sm text-left text-base hover:bg-[var(--state-hover)] aria-[current=page]:bg-[var(--bg-tertiary)]"
                    onClick={() => select(id)}
                >
                    <Icon size={14} aria-hidden="true" />
                    <span className="min-w-0 truncate">{label}</span>
                </button>
            ))}
        </nav>
    );
}
