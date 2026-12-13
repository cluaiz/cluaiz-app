import React from 'react';
import { Dialog, DialogContent } from '@cluaiz/ui/overlay';
import { Button } from '@cluaiz/ui/button';
import { AlertTriangle, Loader2 } from '../../../../packages/sdk/src/icons/animated/named';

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
        <Dialog open={open} onOpenChange={(val) => !val && !isUpdating && onCancel()}>
            <DialogContent className="p-xl max-w-md bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-[var(--shadow-overlay)] overflow-hidden">
                <div className="flex items-start gap-lg">
                    <div className="w-11 h-11 rounded-md bg-[var(--status-warning)]/15 border border-[var(--status-warning)]/30 flex items-center justify-center text-[var(--status-warning)] shrink-0">
                        <AlertTriangle size={20} />
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                        <h3 className="text-base font-bold text-[var(--text-primary)] leading-tight">
                            Restart Required for Port Change
                        </h3>
                        <p className="text-sm text-[var(--text-muted)] mt-xs font-medium">
                            Engine Gateway Socket Update
                        </p>
                    </div>
                </div>

                <div className="space-y-md mt-lg">
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        Changing the gateway port to <span className="font-bold text-[var(--text-primary)]">{pendingPort}</span> will update <code className="px-1.5 py-0.5 rounded-md bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--accent-color)] font-mono text-xs">permission.json</code>.
                    </p>
                    <div className="text-sm text-[var(--status-warning)]/90 leading-relaxed bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 p-md rounded-md font-medium">
                        The running engine daemon will continue on port <span className="font-mono font-bold text-amber-200">{currentPort}</span> until you restart it (`cargo run -- serve`).
                    </div>
                </div>

                <div className="mt-xl flex items-center justify-end gap-md pt-lg border-t border-[var(--border-color)]/60">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onCancel}
                        disabled={isUpdating}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={onConfirm}
                        disabled={isUpdating}
                    >
                        {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {isUpdating ? 'Saving to Engine...' : 'Confirm & Update Port'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};
