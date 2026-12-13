import React, { useState } from 'react';
import { Check, Loader2, Network, Server, X } from '../../../../packages/sdk/src/icons/animated/named';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { systemApi } from '../../../api';
import { toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { SelectableCard } from '@cluaiz/ui/choice';
import { Dialog } from '@cluaiz/ui/overlay';

interface ConfigurePortModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

export const ConfigurePortModal: React.FC<ConfigurePortModalProps> = ({
    isOpen,
    onClose,
    onSuccess
}) => {
    const currentPort = useConnectionStore((s) => s.port);
    const host = useConnectionStore((s) => s.host);
    const setPort = useConnectionStore((s) => s.setPort);
    const initEngineSettings = useEngineStore((s) => s.initEngineSettings);

    const [selectedPort, setSelectedPort] = useState<number>(currentPort || 8000);
    const [customPortInput, setCustomPortInput] = useState<string>(String(currentPort || 8000));
    const [isTesting, setIsTesting] = useState(false);
    const [testStatus, setTestStatus] = useState<'idle' | 'success' | 'failed'>('idle');
    const [statusMessage, setStatusMessage] = useState<string | null>(null);

    if (!isOpen) return null;

    const presets = [
        { port: 8000, label: 'Port 8000', desc: 'Cluaiz CLI & Engine Default' },
        { port: 8080, label: 'Port 8080', desc: 'Standard API Gateway' },
    ];

    const handleSelectPreset = (p: number) => {
        setSelectedPort(p);
        setCustomPortInput(String(p));
        setTestStatus('idle');
        setStatusMessage(null);
    };

    const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value.replace(/\D/g, '');
        setCustomPortInput(val);
        const parsed = Number(val);
        if (parsed >= 1024 && parsed <= 65535) {
            setSelectedPort(parsed);
        }
        setTestStatus('idle');
        setStatusMessage(null);
    };

    const handleTestAndConnect = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const targetPort = Number(customPortInput);
        if (!targetPort || targetPort < 1024 || targetPort > 65535) {
            setTestStatus('failed');
            setStatusMessage('Please enter a valid port between 1024 and 65535.');
            return;
        }

        setIsTesting(true);
        setTestStatus('idle');
        setStatusMessage(`Probing Cluaiz Engine on port ${targetPort}...`);

        const previousPort = currentPort;
        try {
            // Dynamically set port on connection store for the centralized client
            setPort(targetPort);

            // Zero-hardcoding: centralized systemApi.getHealth() probe
            const health = await systemApi.getHealth();

            setTestStatus('success');
            setStatusMessage(`Connected! Engine: ${health?.engine || 'Cluaiz Engine'} (${health?.status || 'alive'})`);

            toast.success(`Port updated to ${targetPort}. Reconnecting...`);

            // Trigger engine settings re-sync
            await initEngineSettings();

            setTimeout(() => {
                if (onSuccess) onSuccess();
                onClose();
            }, 600);
        } catch {
            // Revert back to previous port if probe fails
            setPort(previousPort);
            setTestStatus('failed');
            setStatusMessage(`No active engine found listening on port ${targetPort}.`);
        } finally {
            setIsTesting(false);
        }
    };

    const handleSaveAnyway = async () => {
        const targetPort = Number(customPortInput);
        if (targetPort >= 1024 && targetPort <= 65535) {
            setPort(targetPort);
            toast.info(`Port set to ${targetPort}. Attempting connection...`);
            await initEngineSettings();
            if (onSuccess) onSuccess();
            onClose();
        }
    };

    return (
        <Dialog open onClose={onClose} size="md" icon={<Network />}
            title="Configure Engine port"
            description="Set the local port for Cluaiz Engine communication"
            onSubmit={() => void handleTestAndConnect()}
            actions={[
                ...(testStatus === 'failed' ? [{ label: 'Save anyway', variant: 'secondary' as const, onClick: () => void handleSaveAnyway() }] : []),
                { label: 'Cancel', variant: 'ghost', onClick: onClose },
                { label: 'Connect & Save', type: 'submit', loading: isTesting },
            ]}>
            <div className="space-y-lg">
                {/* Presets */}
                <div>
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-sm">
                        Quick Presets
                    </label>
                    <div className="grid grid-cols-2 gap-sm">
                        {presets.map((preset) => {
                            const isSelected = selectedPort === preset.port;
                            return (
                                <SelectableCard
                                    key={preset.port}
                                    selected={isSelected}
                                    onClick={() => handleSelectPreset(preset.port)}
                                    title={preset.label}
                                    description={preset.desc}
                                    monoTitle
                                />
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                        Target Port (1024 - 65535)
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        value={customPortInput}
                        onChange={handleCustomChange}
                        placeholder="8000"
                        className="font-mono"
                        rightElement={
                            <div className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)] pointer-events-none">
                                <Server className="w-3.5 h-3.5" />
                                <span>{`http://${host === '0.0.0.0' || !host ? '127.0.0.1' : host}:${customPortInput || '...'}`}</span>
                            </div>
                        }
                    />

                    {/* Status message */}
                    {statusMessage && (
                        <div
                            className={`mt-md p-2.5 rounded-[var(--radius-lg)] text-sm flex items-center gap-sm ${
                                testStatus === 'success'
                                    ? 'bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 text-[var(--status-success)]'
                                    : testStatus === 'failed'
                                    ? 'bg-[var(--status-error)]/10 border border-[var(--status-error)]/20 text-[var(--status-error)]'
                                    : 'bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 text-[var(--status-warning)]'
                            }`}
                        >
                            {isTesting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
                            ) : testStatus === 'success' ? (
                                <Check className="w-3.5 h-3.5 flex-shrink-0" />
                            ) : (
                                <X className="w-3.5 h-3.5 flex-shrink-0" />
                            )}
                            <span className="leading-tight">{statusMessage}</span>
                        </div>
                    )}
                </div>
            </div>
        </Dialog>
    );
};
