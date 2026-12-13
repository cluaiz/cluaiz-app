import React from 'react';
import { Icons as AnimatedIcons } from '../icon/animated';
const { AlertCircle, ChevronUp, ChevronDown, X, CheckCircle2 } = AnimatedIcons;

export interface ErrorMarker {
    message: string;
    startLineNumber: number;
    startColumn: number;
    endLineNumber?: number;
    endColumn?: number;
    severity: number;
}

interface ErrorDiagnosticsPopoverProps {
    markers: ErrorMarker[];
    isOpen: boolean;
    onClose: () => void;
    onJumpToMarker: (marker: ErrorMarker) => void;
    onNextError: () => void;
    onPrevError: () => void;
}

export const ErrorDiagnosticsPopover: React.FC<ErrorDiagnosticsPopoverProps> = ({
    markers,
    isOpen,
    onClose,
    onJumpToMarker,
    onNextError,
    onPrevError
}) => {
    if (!isOpen) return null;

    return (
        <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <div className="ui-surface absolute left-0 mt-1.5 w-80 max-w-[calc(100vw-1rem)] max-h-72 border-[var(--status-error)]/30 z-dropdown flex flex-col font-mono text-sm">
                {/* Header */}
                <div className="flex items-center justify-between px-md py-sm bg-[var(--status-error)]/10 border-b border-[var(--status-error)]/20 text-[var(--status-error)]">
                    <div className="flex items-center gap-1.5 font-bold">
                        <AlertCircle className="w-4 h-4 text-[var(--status-error)]" />
                        <span>Diagnostics ({markers.length} {markers.length === 1 ? 'Problem' : 'Problems'})</span>
                    </div>
                    <div className="flex items-center gap-xs">
                        <button
                            type="button"
                            onClick={onPrevError}
                            title="Previous Error (Shift+F8)"
                            className="p-xs rounded-[var(--radius-surface-inner)] hover:bg-[var(--state-hover)] text-[var(--status-error)] transition-colors cursor-pointer"
                        >
                            <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={onNextError}
                            title="Next Error (F8)"
                            className="p-xs rounded-[var(--radius-surface-inner)] hover:bg-[var(--state-hover)] text-[var(--status-error)] transition-colors cursor-pointer"
                        >
                            <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            title="Close"
                            className="p-xs rounded-[var(--radius-surface-inner)] hover:bg-[var(--state-hover)] text-[var(--status-error)] transition-colors cursor-pointer ml-xs"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>

                {/* Markers List */}
                <div className="overflow-y-auto max-h-56 custom-scrollbar p-xs divide-y divide-[var(--border-color)]">
                    {markers.length > 0 ? (
                        markers.map((marker, index) => (
                            <button
                                key={index}
                                type="button"
                                onClick={() => {
                                    onJumpToMarker(marker);
                                    onClose();
                                }}
                                className="w-full text-left p-sm rounded-[var(--radius-surface-inner)] hover:bg-[var(--status-error)]/[0.08] transition-colors cursor-pointer flex flex-col gap-xs group"
                            >
                                <div className="flex items-center justify-between text-2xs text-[var(--status-error)]">
                                    <span className="font-semibold bg-[var(--status-error)]/10 px-1.5 py-0.5 rounded-sm border border-[var(--status-error)]/20">
                                        Ln {marker.startLineNumber}, Col {marker.startColumn}
                                    </span>
                                    <span className="text-[var(--text-muted)] group-hover:text-[var(--status-error)]">Jump →</span>
                                </div>
                                <p className="text-xs text-[var(--text-primary)] leading-relaxed break-words font-sans">
                                    {marker.message}
                                </p>
                            </button>
                        ))
                    ) : (
                        <div className="flex items-center justify-center gap-sm p-xl text-[var(--status-success)]">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="text-xs font-sans">No problems detected. Code is valid!</span>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};
