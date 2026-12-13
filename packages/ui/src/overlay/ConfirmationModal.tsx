import React from 'react';
import { Dialog, DialogContent } from './Dialog';
import { Button } from '../button/Button';
import { Icons as AnimatedIcons } from '../../../sdk/src/icons/animated';
const { AlertTriangle, Info } = AnimatedIcons;

export interface ConfirmationModalProps {
    open: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    open,
    title,
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDestructive = false,
    onConfirm,
    onCancel,
}) => {
    return (
        <Dialog open={open} onOpenChange={(val) => !val && onCancel()}>
            <DialogContent className="p-xl max-w-md bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-[var(--shadow-overlay)] overflow-hidden">
                <div className="flex items-start gap-lg">
                    <div className={`w-11 h-11 rounded-md flex items-center justify-center shrink-0 ${
                        isDestructive 
                            ? 'bg-[var(--status-error)]/15 border border-[var(--status-error)]/30 text-[var(--status-error)]' 
                            : 'bg-[var(--accent-color)]/15 border border-[var(--accent-color)]/30 text-[var(--accent-color)]'
                    }`}>
                        {isDestructive ? <AlertTriangle size={20} /> : <Info size={20} />}
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                        <h3 className="text-base font-bold text-[var(--text-primary)] leading-tight">
                            {title}
                        </h3>
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed mt-sm font-medium">
                            {message}
                        </p>
                    </div>
                </div>

                <div className="mt-xl flex items-center justify-end gap-md pt-lg border-t border-[var(--border-color)]/60">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={onCancel}
                    >
                        {cancelText}
                    </Button>
                    <Button
                        type="button"
                        variant={isDestructive ? 'destructive' : 'default'}
                        size="sm"
                        onClick={onConfirm}
                    >
                        {confirmText}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};
