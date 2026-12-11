import { PanelLeftClose, PanelLeftOpen } from '../../../packages/sdk/src/icons/animated/named';

export function SidebarToggleIcon({ side, open, size }: {
    side: 'left' | 'right';
    open: boolean;
    size: number;
}) {
    const Icon = open ? PanelLeftClose : PanelLeftOpen;
    return (
        <span aria-hidden="true" className="inline-flex" style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}>
            <Icon size={size} />
        </span>
    );
}
