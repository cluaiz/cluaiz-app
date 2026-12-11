import { Icons } from '../animate-ui/icons';

export function SidebarToggleIcon({ side, open, size }: {
    side: 'left' | 'right';
    open: boolean;
    size: number;
}) {
    const Icon = open ? Icons.PanelLeftClose : Icons.PanelLeftOpen;
    return (
        <span aria-hidden="true" className="inline-flex" style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}>
            <Icon size={size} />
        </span>
    );
}
