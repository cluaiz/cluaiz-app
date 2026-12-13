import React from 'react';
import { Dialog } from '@cluaiz/ui/overlay';
import { AlertTriangle } from '../../../../packages/sdk/src/icons/animated/named';

interface PortConfirmModalProps {
    open: boolean;
    pendingPort: number | null;
    currentPort: string;
    isUpdating: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export const PortConfirmModal: React.FC<PortConfirmModalProps> = ({
    open,
    pendingPort,
    currentPort,
    isUpdating,
    onConfirm,
    onCancel,
}) => {
    return (
        <Dialog open={open} onClose={onCancel} dismissible={!isUpdating} size="md"
            icon={<AlertTriangle />}
            title="Restart required for port change"
            description="Engine gateway socket update"
            actions={[
                { label: 'Cancel', onClick: onCancel, disabled: isUpdating },
                { label: isUpdating ? 'Saving to Engine...' : 'Confirm & Update Port', onClick: onConfirm, loading: isUpdating },
            ]}>
            <div className="space-y-md">
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                    Changing the gateway port to <span className="font-bold text-[var(--text-primary)]">{pendingPort}</span> will update <code className="px-1.5 py-0.5 rounded-[var(--radius-md)] bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--accent-color)] font-mono text-xs">permission.json</code>.
                </p>
                <div className="text-sm text-[var(--status-warning)] leading-relaxed bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 p-md rounded-[var(--radius-md)] font-medium">
                    The running engine daemon will continue on port <span className="font-mono font-bold">{currentPort}</span> until you restart it (`cargo run -- serve`).
                </div>
            </div>
        </Dialog>
    );
};
