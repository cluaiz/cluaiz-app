import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SettingSection, SettingItem } from './SharedComponents';
import { useEngineStore } from '../../store/engine/useEngineStore';
import { Box, Check, Copy, Eye, EyeOff, Key, Loader2, Lock, LockOpen, Shield, Trash2 } from '../../../packages/sdk/src/icons/animated/named';

import { toast } from '@cluaiz/ui/feedback';
import { AuditLogSection } from './EngineMaintenance';
import { Button } from '@cluaiz/ui/button';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';

/** One icon per agent security mode: open lock = full access, box = sandbox, closed lock = strict */
const MODE_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
    full_access: LockOpen,
    sandboxed: Box,
    strict: Lock,
};

interface ModalConfig {
    title: string;
    message: string;
    confirmText: string;
    isDestructive?: boolean;
    onConfirm: () => void;
}

const DESCRIPTIONS = {
    telemetry: {
        true: 'Enabled: Each chat answer ends with context usage and attached-tool details, sent only to the program that asked.',
        false: 'Disabled: Chat answers end with the normal token counts and timings only.'
    } as Record<string, string>,
    modelHeader: {
        true: 'Enabled: Injects model name and type tags directly into the chat stream for client apps to parse.',
        false: 'Disabled: The chat stream will only contain raw generated text without metadata headers.'
    } as Record<string, string>,
};

const NOT_USED = 'The Engine does not use this setting yet, so changing it does nothing.';

const KEYSTORE_OPTIONS = [
    { value: 'system', label: 'System Keychain (Secure)' },
    { value: 'env', label: '.env File (Legacy)' },
    { value: 'memory', label: 'In-Memory (Erased on exit)' }
];


export function SecuritySettings() {
    const permissions = useEngineStore((s) => s.permissions);
    const fetchStatus = useEngineStore((s) => s.fetchStatus);
    const toggleApiAuth = useEngineStore((s) => s.toggleApiAuth);
    const generateApiKey = useEngineStore((s) => s.generateApiKey);
    const revokeApiKey = useEngineStore((s) => s.revokeApiKey);
    const updateAgentSecurityMode = useEngineStore((s) => s.updateAgentSecurityMode);
    const updateTelemetry = useEngineStore((s) => s.updateTelemetry);
    const updateModelHeaderInfo = useEngineStore((s) => s.updateModelHeaderInfo);
    const updatePermission = useEngineStore((s) => s.updatePermission);
    const pendingKeys = useEngineStore((s) => s.pendingKeys || {});

    const [copiedToken, setCopiedToken] = useState<string | null>(null);
    const [visibleTokens, setVisibleTokens] = useState<Record<string, boolean>>({});
    const [modalConfig, setModalConfig] = useState<ModalConfig | null>(null);
    const [pendingMode, setPendingMode] = useState<string | null>(null);

    const isEngineOnline = permissions !== null && fetchStatus === 'success';
    // The modes and their rules are the Engine's: the App shows its list, not its own text
    const modes = permissions?.security_modes ?? [];
    // A switch this Engine does not have, or keeps without acting on, is not offered as working
    const gate = (key: string) => {
        const offered = permissions?.engine_fields?.includes(key) ?? false;
        const unused = permissions?.unused_fields?.includes(key) ?? false;
        return offered && !unused ? {} : { disabled: true, dynamicDescription: NOT_USED };
    };

    const handleSelectSecurityMode = async (modeId: 'full_access' | 'sandboxed' | 'strict') => {
        if (permissions?.agent_security_mode === modeId) return;
        setPendingMode(modeId);
        try {
            await updateAgentSecurityMode(modeId);
        } finally {
            setPendingMode(null);
        }
    };

    const toggleTokenVisibility = (token: string) => {
        setVisibleTokens((prev) => ({
            ...prev,
            [token]: !prev[token]
        }));
    };

    const handleCopyToken = (token: string) => {
        navigator.clipboard.writeText(token);
        setCopiedToken(token);
        toast.info('API token copied to clipboard');
        setTimeout(() => setCopiedToken(null), 2000);
    };

    const handleToggleApiAuth = () => {
        const isCurrentlyActive = permissions?.api_auth?.required === true;
        const action = isCurrentlyActive ? 'Disable' : 'Enable';
        const message = isCurrentlyActive
            ? 'Are you sure you want to disable API Authentication? The engine will accept requests without a Bearer token.'
            : 'Are you sure you want to enable API Authentication? All HTTP REST requests will require a valid Bearer token.';

        setModalConfig({
            title: `${action} API Authentication`,
            message,
            confirmText: action,
            isDestructive: isCurrentlyActive,
            onConfirm: async () => {
                try {
                    await toggleApiAuth();
                } catch (err: any) {
                    // Handled by toast.promise in useEngineStore
                } finally {
                    setModalConfig(null);
                }
            }
        });
    };

    const tokens = permissions?.api_auth?.tokens || [];
    const hasTokens = tokens.length > 0;
    const MAX_API_KEYS = 5;
    const isMaxKeysReached = tokens.length >= MAX_API_KEYS;

    const handleGenerateKey = async () => {
        if (isMaxKeysReached) {
            toast.error(`Maximum limit of ${MAX_API_KEYS} API keys reached. Revoke an existing key first.`);
            return;
        }
        try {
            await generateApiKey();
        } catch {
            // Handled by toast.promise in useEngineStore
        }
    };

    const handleRevokeKey = (token: string) => {
        const isLastToken = (permissions?.api_auth?.tokens || []).length <= 1;
        setModalConfig({
            title: isLastToken ? 'Revoke Last API Key' : 'Revoke Key',
            message: isLastToken
                ? `Are you sure you want to revoke key ...${token.slice(-6)}? As this is the last active key, revoking it will automatically disable "Require API Authentication" so you do not get locked out of the engine.`
                : `Are you sure you want to revoke key ...${token.slice(-6)}? This will immediately break any external script or integration using this key.`,
            confirmText: isLastToken ? 'Revoke & Disable Auth' : 'Revoke',
            isDestructive: true,
            onConfirm: async () => {
                try {
                    await revokeApiKey(token);
                } catch {
                    // Handled by toast.promise in useEngineStore
                } finally {
                    setModalConfig(null);
                }
            }
        });
    };

    return (
        <div className="space-y-2xl select-none">
            {!isEngineOnline && (
                <p className="text-sm text-[var(--text-secondary)]"><strong className="font-semibold text-[var(--text-primary)]">Engine is offline or unreachable.</strong> Please ensure the Cluaiz Engine is running to sync and persist settings to disk. Changes cannot be saved while offline.</p>
            )}

            {/* 0. Agent Security Mode (HITL) */}
            <div className="bg-[var(--bg-secondary)]/60 border border-[var(--border-color)] rounded-xl p-xl space-y-lg">
                <div className="flex items-center gap-md">
                    <div className="w-10 h-10 rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)] flex items-center justify-center font-bold">
                        <Shield size={20} />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-[var(--text-primary)]">Agent Execution Security Mode</h3>
                        <p className="text-sm text-[var(--text-secondary)]">Controls how the AI Agent executes system tools, scripts, and file modifications.</p>
                    </div>
                </div>

                {modes.length === 0 && isEngineOnline && (
                    <p className="text-xs text-[var(--text-muted)]">
                        This Engine does not describe its modes. Update the Engine to choose one here.
                    </p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-md pt-sm">
                    {modes.map((item) => {
                        const isSelected = permissions?.agent_security_mode === item.id;
                        const isCardPending = pendingMode === item.id || (isSelected && Boolean(pendingKeys['agent_security_mode']));
                        const isAnyModePending = pendingMode !== null || Boolean(pendingKeys['agent_security_mode']);
                        const ModeIcon = MODE_ICONS[item.id] ?? Shield;
                        return (
                            <Button variant="bare"
                                key={item.id}
                                type="button"
                                disabled={isAnyModePending || !isEngineOnline}
                                onClick={() => handleSelectSecurityMode(item.id)}
                                className={`p-lg rounded-lg border text-left flex flex-col justify-start gap-sm min-w-0 transition-all cursor-pointer disabled:opacity-disabled ${
                                    isSelected
                                        ? 'bg-[var(--accent-color)]/10 border-[var(--accent-color)] shadow-[var(--shadow-sm)]'
                                        : 'bg-[var(--bg-primary)]/40 border-[var(--border-color)] hover:border-[var(--accent-color)]/40'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-sm w-full min-w-0">
                                    <span className={`text-sm font-bold flex items-center gap-sm min-w-0 ${isSelected ? 'text-[var(--accent-color)]' : 'text-[var(--text-primary)]'}`}>
                                        <span className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center ${isSelected ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)]' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'}`}>
                                            <ModeIcon size={15} />
                                        </span>
                                        <span className="truncate">{item.title}</span>
                                        {isCardPending && (
                                            <Loader2 size={12} className="animate-spin text-[var(--accent-color)]" />
                                        )}
                                    </span>
                                    {item.default && (
                                        <span className="shrink-0 text-px-9 font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                                            Default
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-3" title={item.summary}>
                                    {item.summary}
                                </p>
                            </Button>
                        );
                    })}
                </div>
            </div>

            {/* 1. Security & SSO */}
            <SettingSection title="Security & SSO">
                <SettingItem
                    label="Require Login on Boot"
                    description="Ask for biometric or master password when opening the developer hub."
                    toggle
                    active={permissions?.require_login_on_boot === true}
                    onToggle={() => updatePermission('require_login_on_boot', !permissions?.require_login_on_boot)}
                    loading={Boolean(pendingKeys['require_login_on_boot'])}
                    disabled={Boolean(pendingKeys['require_login_on_boot']) || !isEngineOnline}
                    {...gate('require_login_on_boot')}
                />
                <SettingItem
                    label="API Key Storage"
                    description="Where third-party API keys are stored locally."
                    select={KEYSTORE_OPTIONS}
                    value={permissions?.api_key_storage || 'system'}
                    onChange={(val) => updatePermission('api_key_storage', val)}
                    loading={Boolean(pendingKeys['api_key_storage'])}
                    disabled={Boolean(pendingKeys['api_key_storage']) || !isEngineOnline}
                    {...gate('api_key_storage')}
                />
            </SettingSection>

            {/* 2. API Keys (Bearer Tokens) */}
            <SettingSection title="API Keys (Bearer Tokens)">
                <SettingItem
                    label="Require API Authentication"
                    description="Enforce Bearer Token authorization for all HTTP REST requests to the engine."
                    toggle
                    active={permissions?.api_auth?.required === true}
                    onToggle={handleToggleApiAuth}
                    loading={Boolean(pendingKeys['api_auth'])}
                    disabled={Boolean(pendingKeys['api_auth']) || !isEngineOnline}
                />

                <AnimatePresence>
                    {isEngineOnline && (
                        <motion.div
                            key="api-keys-manager-panel"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                            className="overflow-hidden border-t border-[var(--border-color)]"
                        >
                            <SettingItem
                                label={`Manage Engine API Keys (${tokens.length}/${MAX_API_KEYS})`}
                                description={
                                    isMaxKeysReached
                                        ? `Maximum limit of ${MAX_API_KEYS} keys reached. Revoke an existing key to generate a new one.`
                                        : 'Generate a Bearer Token to securely access the engine via HTTP REST.'
                                }
                            >
                                <Button variant="bare"
                                    onClick={handleGenerateKey}
                                    disabled={isMaxKeysReached || Boolean(pendingKeys['generate_token']) || !isEngineOnline}
                                    className="px-md py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--text-primary)]/10 text-sm font-semibold text-[var(--text-primary)] flex items-center gap-sm transition-all cursor-pointer shadow-[var(--shadow-sm)] active:scale-95 disabled:opacity-disabled disabled:cursor-not-allowed"
                                    title={isMaxKeysReached ? `Maximum limit of ${MAX_API_KEYS} keys reached` : undefined}
                                >
                                    {Boolean(pendingKeys['generate_token']) ? (
                                        <Loader2 size={14} className="animate-spin text-[var(--accent-color)]" />
                                    ) : (
                                        <Key size={14} className="text-[var(--accent-color)]" />
                                    )}
                                    <span>{isMaxKeysReached ? `Max Keys Reached (${MAX_API_KEYS})` : 'Generate New Key'}</span>
                                </Button>
                            </SettingItem>

                            {/* Token List / Empty State */}
                            <div className="border-t border-[var(--border-color)]">
                                {tokens.length === 0 ? (
                                    <div className="px-xl py-lg text-sm text-[var(--text-muted)] italic">
                                        No API keys generated yet.
                                    </div>
                                ) : (
                                    <div className="p-lg max-h-[240px] overflow-y-auto space-y-sm custom-scrollbar pr-sm">
                                        {tokens.map((token) => {
                                            const isVisible = visibleTokens[token] === true;
                                            const masked = token.length > 16
                                                ? `${token.slice(0, 10)}${'•'.repeat(16)}${token.slice(-6)}`
                                                : '••••••••••••••••';
                                            return (
                                                <div
                                                    key={token}
                                                    className="flex items-center justify-between px-lg py-md bg-[var(--bg-primary)]/70 border border-[var(--border-color)] rounded-lg transition-all hover:border-[var(--accent-color)]/30 group"
                                                >
                                                    <span className="font-mono text-sm text-[var(--text-primary)] tracking-wide select-all">
                                                        {isVisible ? token : masked}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <Button variant="bare"
                                                            onClick={() => toggleTokenVisibility(token)}
                                                            className="p-1.5 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                                                            title={isVisible ? "Hide Token" : "Show Token"}
                                                        >
                                                            {isVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                                                        </Button>
                                                        <Button variant="bare"
                                                            onClick={() => handleCopyToken(token)}
                                                            className="p-1.5 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                                                            title="Copy Token"
                                                        >
                                                            {copiedToken === token ? (
                                                                <Check size={14} className="text-[var(--status-success)]" />
                                                            ) : (
                                                                <Copy size={14} />
                                                            )}
                                                        </Button>
                                                        <Button variant="bare"
                                                            onClick={() => handleRevokeKey(token)}
                                                            disabled={Boolean(pendingKeys[`revoke_token_${token}`]) || !isEngineOnline}
                                                            className="p-1.5 rounded-lg hover:bg-[var(--status-error)]/10 text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors cursor-pointer disabled:opacity-disabled"
                                                            title="Revoke Token"
                                                        >
                                                            {Boolean(pendingKeys[`revoke_token_${token}`]) ? (
                                                                <Loader2 size={14} className="animate-spin text-[var(--status-error)]" />
                                                            ) : (
                                                                <Trash2 size={14} />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </SettingSection>

            {/* 3. Agent Permissions */}
            <SettingSection title="Agent Permissions">
                <SettingItem
                    label="Auto-execute Shell Commands"
                    description="Allow autonomous agents to run commands without prompting. (DANGEROUS)"
                    toggle
                    active={permissions?.auto_execute_shell === true}
                    onToggle={() => updatePermission('auto_execute_shell', !permissions?.auto_execute_shell)}
                    loading={Boolean(pendingKeys['auto_execute_shell'])}
                    disabled={Boolean(pendingKeys['auto_execute_shell']) || !isEngineOnline}
                    {...gate('auto_execute_shell')}
                />
                <SettingItem
                    label="Workspace Read Access"
                    description="Allow agents to read files in the entire active workspace."
                    toggle
                    active={permissions?.workspace_read_access === true}
                    onToggle={() => updatePermission('workspace_read_access', !permissions?.workspace_read_access)}
                    loading={Boolean(pendingKeys['workspace_read_access'])}
                    disabled={Boolean(pendingKeys['workspace_read_access']) || !isEngineOnline}
                    {...gate('workspace_read_access')}
                />
            </SettingSection>

            {/* 4. Engine Security & Privacy */}
            <SettingSection title="Engine Security & Privacy">
                <SettingItem
                    label="Stream Telemetry"
                    description="Add context usage details to the end of each chat answer. Nothing is sent anywhere else."
                    dynamicDescription={DESCRIPTIONS.telemetry[String(permissions?.stream_telemetry === true)]}
                    toggle
                    active={permissions?.stream_telemetry === true}
                    onToggle={() => updateTelemetry(!permissions?.stream_telemetry)}
                    loading={Boolean(pendingKeys['stream_telemetry'])}
                    disabled={Boolean(pendingKeys['stream_telemetry']) || !isEngineOnline}
                    {...gate('stream_telemetry')}
                />
                <SettingItem
                    label="Model Header"
                    description="Inject model identity metadata headers into chat SSE streams."
                    dynamicDescription={DESCRIPTIONS.modelHeader[String(permissions?.model_header_info === true)]}
                    toggle
                    active={permissions?.model_header_info === true}
                    onToggle={() => updateModelHeaderInfo(!permissions?.model_header_info)}
                    loading={Boolean(pendingKeys['model_header_info'])}
                    disabled={Boolean(pendingKeys['model_header_info']) || !isEngineOnline}
                    {...gate('model_header_info')}
                />
            </SettingSection>

            <AuditLogSection />

            {/* Confirmation / Alert Modal */}
            <AnimatePresence>
                {modalConfig && (
                    <div className="fixed inset-0 z-dropdown flex items-center justify-center p-lg bg-black/60 backdrop-blur-sm animate-fade">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-[var(--bg-secondary)] border border-[var(--border-color)] p-xl rounded-xl max-w-md w-full shadow-[var(--shadow-overlay)] space-y-lg"
                        >
                            <h3 className="text-base font-bold text-[var(--text-primary)]">
                                {modalConfig.title}
                            </h3>
                            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                                {modalConfig.message}
                            </p>
                            <div className="flex justify-end gap-md pt-sm">
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setModalConfig(null)}
                                    className="px-lg py-sm rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5 transition-colors cursor-pointer"
                                >
                                    Cancel
                                </Button>
                                <Button variant="bare"
                                    type="button"
                                    onClick={modalConfig.onConfirm}
                                    className={`px-lg py-sm rounded-lg text-sm font-semibold shadow-[var(--shadow-sm)] transition-all cursor-pointer ${
                                        modalConfig.isDestructive
                                            ? 'bg-[var(--status-error)] hover:brightness-90 text-white'
                                            : 'ui-btn-primary'
                                    }`}
                                >
                                    {modalConfig.confirmText}
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
