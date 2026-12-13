import React, { useState, useEffect } from 'react';
import { Key, Loader2, Network, Play, RefreshCw, ServerOff } from '../../../packages/sdk/src/icons/animated/named';
import { useEngineStore } from '../../store/engine/useEngineStore';
import { usePermissionStore } from '../../api';
import { cluaizEngine } from '../../core/engine';
import { toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { ConfigurePortModal } from './components/ConfigurePortModal';

interface EngineOfflineGuardProps {
    children: React.ReactNode;
}

export const EngineOfflineGuard: React.FC<EngineOfflineGuardProps> = ({ children }) => {
    const permissions = useEngineStore((state) => state.permissions);
    const fetchStatus = useEngineStore((state) => state.fetchStatus);
    const initEngineSettings = useEngineStore((state) => state.initEngineSettings);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [isPortModalOpen, setIsPortModalOpen] = useState(false);

    // Auto-probe on initial mount if state is idle
    useEffect(() => {
        if (fetchStatus === 'idle') {
            initEngineSettings();
        }
    }, [fetchStatus, initEngineSettings]);

    const isOnline = Boolean(permissions);

    const handleStartEngine = async () => {
        setIsActionLoading(true);
        try {
            await toast.promise(
                async () => {
                    await cluaizEngine.boot();
                    // Wait briefly for server socket/port to bind
                    await new Promise((r) => setTimeout(r, 1200));
                    await initEngineSettings();
                    const latestPermissions = useEngineStore.getState().permissions;
                    if (!latestPermissions) {
                        throw new Error('Engine process spawned, but communication could not be established. Please check system permissions or port availability.');
                    }
                },
                {
                    loading: 'Starting Cluaiz Engine daemon...',
                    success: 'Cluaiz Engine started successfully',
                    error: (err: any) => err?.message || 'Could not start engine daemon. Please verify system permissions or restart the application.'
                }
            );
        } catch (err: any) {
            console.error('Failed to start engine:', err);
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleRetry = async () => {
        setIsActionLoading(true);
        try {
            await toast.promise(
                async () => {
                    await initEngineSettings();
                    const latestPermissions = useEngineStore.getState().permissions;
                    if (!latestPermissions) {
                        throw new Error('Engine daemon is unreachable. Please verify the background service is running or click Start Engine.');
                    }
                },
                {
                    loading: 'Connecting to Cluaiz Engine...',
                    success: 'Connected to Cluaiz Engine',
                    error: (err: any) => err?.message || 'Failed to connect to Cluaiz Engine'
                }
            );
        } catch {
            // Handled by toast.promise
        } finally {
            setIsActionLoading(false);
        }
    };

    if (fetchStatus === 'loading' && !permissions) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[420px] p-2xl text-center">
                <Loader2 className="w-8 h-8 text-[var(--accent-color)] animate-spin mb-lg" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">Connecting to Cluaiz Engine...</h3>
                <p className="text-sm text-[var(--text-secondary)] mt-xs">Establishing secure RPC & synchronizing configuration.</p>
            </div>
        );
    }

    if (!isOnline) {
        const isAuthRequired = fetchStatus === 'auth_required';

        if (isAuthRequired) {
            return (
                <div className="flex flex-col items-center justify-center min-h-[420px] p-2xl text-center max-w-lg mx-auto select-none">
                    <div className="w-16 h-16 rounded-[var(--radius-lg)] bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 text-[var(--status-warning)] flex items-center justify-center mb-5 shadow-[var(--shadow-lg)] shadow-[color:var(--status-warning)]/5">
                        <Key className="w-8 h-8" />
                    </div>

                    <h2 className="text-lg font-bold text-[var(--text-primary)] mb-sm">
                        Authentication Required
                    </h2>

                    <p className="text-sm leading-relaxed text-[var(--text-secondary)] mb-xl">
                        Cluaiz Engine is active and reachable, but requests require an authorized API Bearer token. Enter your token to unlock settings and configure the engine.
                    </p>

                    <div className="flex items-center justify-center gap-md">
                        <Button variant="bare"
                            type="button"
                            onClick={() => usePermissionStore.getState().setAuthModalOpen(true)}
                            className="flex items-center gap-sm px-lg py-sm rounded-[var(--radius-md)] text-sm font-semibold ui-btn-primary shadow-[var(--shadow-md)] cursor-pointer"
                        >
                            <Key className="w-4 h-4" />
                            Enter Token
                        </Button>

                        <Button variant="bare"
                            type="button"
                            onClick={() => setIsPortModalOpen(true)}
                            className="flex items-center gap-sm px-lg py-sm rounded-[var(--radius-md)] text-sm font-semibold ui-btn-secondary cursor-pointer"
                        >
                            <Network className="w-4 h-4" />
                            Change Port
                        </Button>

                        <Button variant="bare"
                            type="button"
                            onClick={handleRetry}
                            disabled={isActionLoading}
                            className="flex items-center gap-sm px-lg py-sm rounded-[var(--radius-md)] text-sm font-semibold ui-btn-secondary cursor-pointer"
                        >
                            <RefreshCw className={`w-4 h-4 ${isActionLoading ? 'animate-spin' : ''}`} />
                            Retry Connection
                        </Button>
                    </div>

                    <ConfigurePortModal
                        isOpen={isPortModalOpen}
                        onClose={() => setIsPortModalOpen(false)}
                    />
                </div>
            );
        }

        return (
            <div className="flex flex-col items-center justify-center min-h-[420px] p-2xl text-center max-w-lg mx-auto select-none">
                <div className="w-16 h-16 rounded-[var(--radius-lg)] bg-[var(--status-warning)]/10 border border-[var(--status-warning)]/20 text-[var(--status-warning)] flex items-center justify-center mb-5 shadow-[var(--shadow-lg)] shadow-[color:var(--status-warning)]/5">
                    <ServerOff className="w-8 h-8" />
                </div>

                <h2 className="text-lg font-bold text-[var(--text-primary)] mb-sm">
                    Cluaiz Engine is Offline
                </h2>

                <p className="text-sm leading-relaxed text-[var(--text-secondary)] mb-xl">
                    Settings cannot be loaded or configured because the local Cluaiz Engine is not running. All configuration is strictly synchronized directly with the Engine backend.
                </p>

                <div className="grid grid-cols-2 gap-md w-full max-w-sm mx-auto">
                    <Button variant="bare"
                        type="button"
                        onClick={handleStartEngine}
                        disabled={isActionLoading}
                        className="flex items-center justify-center gap-sm px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm font-semibold ui-btn-primary shadow-[var(--shadow-md)] cursor-pointer"
                    >
                        {isActionLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Play className="w-4 h-4 fill-current" />
                        )}
                        Start Engine
                    </Button>

                    <Button variant="bare"
                        type="button"
                        onClick={() => setIsPortModalOpen(true)}
                        disabled={isActionLoading}
                        className="flex items-center justify-center gap-sm px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm font-semibold ui-btn-secondary cursor-pointer"
                    >
                        <Network className="w-4 h-4" />
                        Change Port
                    </Button>

                    <Button variant="bare"
                        type="button"
                        onClick={handleRetry}
                        disabled={isActionLoading}
                        className="flex items-center justify-center gap-sm px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm font-semibold ui-btn-secondary cursor-pointer"
                    >
                        <RefreshCw className={`w-4 h-4 ${isActionLoading ? 'animate-spin' : ''}`} />
                        Retry Connection
                    </Button>

                    <Button variant="bare"
                        type="button"
                        onClick={() => usePermissionStore.getState().setAuthModalOpen(true)}
                        className="flex items-center justify-center gap-sm px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm font-semibold ui-btn-secondary cursor-pointer"
                        title="Enter API Bearer Token"
                    >
                        <Key className="w-4 h-4" />
                        Enter Token
                    </Button>
                </div>

                <ConfigurePortModal
                    isOpen={isPortModalOpen}
                    onClose={() => setIsPortModalOpen(false)}
                />
            </div>
        );
    }

    return <>{children}</>;
};
