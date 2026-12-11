import { create } from 'zustand';
import { listenToEngineStream, isTauri } from '../../core/tauri-api';
import { UnlistenFn } from '@tauri-apps/api/event';
import { useConnectionStore, saveFallbackConnection, effectiveEngineHost } from './useConnectionStore';
import { http, systemApi, optimizationApi, modelsApi, nativeApi, type PermissionSchema, type OptimizationControl, client, usePermissionStore } from '../../api';
import { toast } from '../../components/ui/toast';
export type { PermissionSchema, OptimizationControl } from '../../api';
export type BoosterControl = OptimizationControl;

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
}

export interface InstalledModelFile {
    name: string;
    size_bytes: number;
    is_primary: boolean;
}

export interface InstalledModelMetadata {
    architecture?: string;
    parameters?: string;
    context_window?: string;
    quantization?: string | null;
    bit_depth?: string | null;
    backend_type?: string;
    chat_template?: string | null;
}

export interface InstalledModelDetail {
    id: string;
    category: 'chat' | 'embedding' | 'ingest' | 'tts' | 'stt' | string;
    format_type: 'gguf' | 'onnx' | string;
    local_dir: string;
    huggingface_repo?: string;
    files: InstalledModelFile[];
    extra_files?: string[];
    supported_tasks: string[];
    requires_gpu: boolean;
    metadata: InstalledModelMetadata;
}

export interface HardwareInfo {
    vram_gb: number;
    ram_gb: number;
    gpu_name: string;
    cpu_cores: number;
    has_gpu: boolean;
}

export type SettingHealth = 'green' | 'yellow' | 'red';
export interface SettingAlert {
    level: SettingHealth;
    message: string;
}

interface EngineState {
    status: 'booting' | 'idle' | 'processing' | 'error';
    fetchStatus: 'idle' | 'loading' | 'success' | 'error' | 'auth_required';
    messages: ChatMessage[];
    activeStreamId: string | null;

    // Core Engine Settings from SSOT
    permissions: PermissionSchema | null;
    booster: BoosterControl | null;
    brainMode: boolean; // From system_control.json
    hardware: HardwareInfo | null;
    activeChatModel: any | null; // The loaded Chat ModelManifest
    activeVectorModel: any | null; // The loaded Vector ModelManifest
    installedModelsMap: Record<string, InstalledModelDetail>;

    // UI-only setting
    launchOnStartup: boolean;
    pendingKeys: Record<string, boolean>;

    // Actions
    setStatus: (status: 'booting' | 'idle' | 'processing' | 'error') => void;
    setLaunchOnStartup: (value: boolean) => void;

    initEngineSettings: () => Promise<void>;
    updatePermission: (key: keyof PermissionSchema, value: any) => Promise<void>;
    toggleApiAuth: () => Promise<void>;
    generateApiKey: () => Promise<string>;
    revokeApiKey: (token: string) => Promise<void>;
    updateAgentSecurityMode: (mode: 'full_access' | 'sandboxed' | 'strict') => Promise<void>;
    updateFirewall: (mode: 'auto' | 'strict' | 'off') => Promise<void>;
    updateTelemetry: (enabled: boolean) => Promise<void>;
    updateVectorizeUserInput: (enabled: boolean) => Promise<void>;
    updateVectorizeAiResponse: (enabled: boolean) => Promise<void>;
    updateKvCache: (enabled: boolean) => Promise<void>;
    updateModelHeaderInfo: (enabled: boolean) => Promise<void>;
    updateBooster: (key: keyof BoosterControl, value: any) => Promise<void>;
    updateBoosterBuffer: (type: 'vram' | 'ram', value: number | null) => Promise<void>;
    updateModelSlot: (slotKey: 'chat' | 'vector' | 'cloud_vector' | 'ingest' | 'tts' | 'stt', modelId: string) => Promise<void>;
    setBrainMode: (value: boolean) => Promise<void>;
    resetBooster: () => Promise<void>;

    sendMessage: (text: string) => Promise<void>;
    appendStreamToken: (token: string) => void;
    initStreamListener: () => Promise<void>;
    unlistenFn: UnlistenFn | null;
}

export const useEngineStore = create<EngineState>()((set, get) => ({
    status: 'idle',
    fetchStatus: 'idle',
    messages: [],
    activeStreamId: null,
    unlistenFn: null,

    permissions: null,
    booster: null,
    brainMode: false,
    hardware: null,
    activeChatModel: null,
    activeVectorModel: null,
    installedModelsMap: {},
    launchOnStartup: true,
    pendingKeys: {},

    setStatus: (status) => set({ status }),
    setLaunchOnStartup: (value) => set({ launchOnStartup: value }),

    initEngineSettings: async () => {
        set({ fetchStatus: 'loading' });
        const { protocol } = useConnectionStore.getState();
        const shouldUseFFI = protocol === 'ffi' && isTauri();

        const fetchSettings = async () => {
            try {
                // 1. Seed native session token before making any engine calls (IPC in Tauri, Bridge fallback in Web)
                try {
                    const sessionToken = await nativeApi.getSessionToken();
                    if (sessionToken) {
                        http.setToken(sessionToken);
                    }
                } catch (tokenErr) {
                    console.warn("[useEngineStore] Token discovery warning:", tokenErr);
                }

                // 2. Dynamic Engine Liveness Probe via public /health endpoint (Zero Hardcoded Magic Ports)
                try {
                    await client.get('/health', { skipAuth: true, timeoutMs: 1500 });
                } catch (probeErr) {
                    console.warn("[useEngineStore] Health probe warning (proceeding to sync):", probeErr);
                }

                const [permRes, optRes, hwRes, modelsRes] = await Promise.allSettled([
                    systemApi.getPermission(),
                    optimizationApi.getBoosterStatus(),
                    modelsApi.getHardwareStatus(),
                    modelsApi.getInstalledModels()
                ]);

                let permData: any = null;
                let optData: any = null;
                let hwData: any = null;
                let modelsData: any = null;

                if (permRes.status === 'fulfilled') {
                    permData = permRes.value;
                }
                if (optRes.status === 'fulfilled') {
                    optData = optRes.value;
                }
                if (hwRes.status === 'fulfilled') {
                    hwData = hwRes.value;
                }
                if (modelsRes.status === 'fulfilled') {
                    modelsData = modelsRes.value;
                }

                if (!permData && !optData && !hwData) {
                    // Strict 401 verification from server response — never trigger auth modal on network/offline errors
                    const isStrictAuthError = [permRes, optRes, hwRes, modelsRes].some(
                        (r) => r.status === 'rejected' && (r.reason as any)?.status === 401
                    );
                    if (isStrictAuthError) {
                        set({ fetchStatus: 'auth_required' });
                        usePermissionStore.getState().setAuthModalOpen(true);
                        return;
                    }
                    throw new Error("Unable to reach the selected Engine connection");
                }

                const rawPerm = permData?.permission || {};
                const rawOpt = optData?.optimization || {};
                const rawHw = hwData?.hardware || {};

                const installedModelsMap: Record<string, InstalledModelDetail> = {};
                if (modelsData) {
                    if (modelsData.installed_models && typeof modelsData.installed_models === 'object') {
                        Object.assign(installedModelsMap, modelsData.installed_models);
                    }
                    const rawList = Array.isArray(modelsData.models)
                        ? modelsData.models
                        : (Array.isArray(modelsData.installed) ? modelsData.installed : (Array.isArray(modelsData.data) ? modelsData.data : []));
                    for (const m of rawList) {
                        if (m && m.id) {
                            installedModelsMap[m.id] = m;
                        }
                    }
                }

                // Categorize models directly from registry map (Developer Hub Parity)
                const regChatModels = Object.keys(installedModelsMap).filter(id => {
                    const m = installedModelsMap[id];
                    return m.category === 'chat' || (!m.category && !id.includes('embed') && !id.includes('whisper') && !id.includes('tts') && !id.includes('ocr'));
                });
                const regVectorModels = Object.keys(installedModelsMap).filter(id => {
                    const m = installedModelsMap[id];
                    return m.category === 'embedding' || id.includes('embed') || id.includes('bge') || id.includes('nomic') || id.includes('minilm');
                });
                const regIngestModels = Object.keys(installedModelsMap).filter(id => {
                    const m = installedModelsMap[id];
                    return m.category === 'ingest' || m.category === 'vision' || id.includes('ocr') || id.includes('nougat') || id.includes('florence') || id.includes('table');
                });
                const regTtsModels = Object.keys(installedModelsMap).filter(id => {
                    const m = installedModelsMap[id];
                    return m.category === 'tts' || id.includes('kokoro') || id.includes('piper') || id.includes('melotts') || id.includes('tts');
                });
                const regSttModels = Object.keys(installedModelsMap).filter(id => {
                    const m = installedModelsMap[id];
                    return m.category === 'stt' || m.category === 'audio' || id.includes('whisper') || id.includes('moonshine') || id.includes('sensevoice');
                });

                const hasGpu = rawHw?.has_gpu ?? false;
                const vram_gb = rawHw?.vram_gb ?? 0;
                const ram_gb = rawHw?.ram_gb ?? 0;
                const gpu_name = rawHw?.gpu_name ?? 'Unavailable';
                const cpu_cores = rawHw?.cpu_cores ?? 0;

                const booster: OptimizationControl = {
                    flash_attention: rawOpt.flash_attention || 'auto',
                    kv_cache_quantization: rawOpt.kv_cache_quantization || 'auto',
                    context_shifting: rawOpt.context_shifting || 'auto',
                    n_gpu_layers: rawOpt.n_gpu_layers ?? -1,
                    think_mode: rawOpt.think_mode || 'auto',
                    custom_vram_buffer_gb: rawOpt.custom_vram_buffer_gb ?? null,
                    custom_ram_buffer_gb: rawOpt.custom_ram_buffer_gb ?? null,
                    batch_size: rawOpt.batch_size ?? null,
                    ubatch_size: rawOpt.ubatch_size ?? null,
                    use_mmap: rawOpt.use_mmap ?? null,
                    custom_context_window: rawOpt.custom_context_window ?? null,
                    n_cpu_moe: rawOpt.n_cpu_moe ?? null,
                    offload_kqv: rawOpt.offload_kqv ?? null,
                    n_threads: rawOpt.n_threads ?? null,
                    n_threads_batch: rawOpt.n_threads_batch ?? null,
                    op_offload: rawOpt.op_offload ?? null,
                    reasoning_effort: rawOpt.reasoning_effort ?? 'auto',
                    thinking_presets: rawOpt.thinking_presets || {
                        low: { share: 0.1, max_tokens: 1024 },
                        medium: { share: 0.25, max_tokens: 4096 },
                        high: { share: 0.5, max_tokens: 8192 },
                    },
                    reasoning_budget_message: rawOpt.reasoning_budget_message ?? null,
                };

                const permissions: PermissionSchema = {
                    ...rawPerm,
                    engine_fields: Object.keys(rawPerm),
                    api_auth: rawPerm.api_auth || { required: false, tokens: [] },
                    api_key_storage: rawPerm.api_key_storage || 'in_memory',
                    auto_execute_shell: rawPerm.auto_execute_shell ?? false,
                    workspace_read_access: rawPerm.workspace_read_access ?? true,
                    enable_kvcache: rawPerm.enable_kvcache ?? false,
                    model_header_info: rawPerm.model_header_info ?? false,
                    wasm_firewall: rawPerm.wasm_firewall || 'auto',
                    vectorize_user_input: rawPerm.vectorize_user_input ?? true,
                    vectorize_ai_response: rawPerm.vectorize_ai_response ?? true,
                    stream_telemetry: rawPerm.stream_telemetry ?? false,
                    lazy_load_model: rawPerm.lazy_load_model ?? true,
                    api_port: rawPerm.api_port,
                    api_host: rawPerm.api_host || '0.0.0.0',
                    connection_protocol: rawPerm.connection_protocol || 'http',
                    chat_models: { text: rawPerm.active_slots?.chat_slot?.model_id || rawPerm.chat_models?.text || null },
                    vector_models: { text: rawPerm.active_slots?.embed_slot?.model_id || rawPerm.vector_models?.text || null },
                    ingest_models: { vision: rawPerm.active_slots?.ingest_slot?.model_id || rawPerm.active_slots?.vision_slot?.model_id || rawPerm.ingest_models?.vision || rawPerm.vector_models?.vision || null },
                    tts_models: { audio: rawPerm.active_slots?.tts_slot?.model_id || rawPerm.tts_models?.audio || null },
                    stt_models: { audio: rawPerm.active_slots?.stt_slot?.model_id || rawPerm.active_slots?.audio_slot?.model_id || rawPerm.stt_models?.audio || rawPerm.vector_models?.audio || null },
                    active_slots: rawPerm.active_slots || {},
                    available_models: rawPerm.available_models || Object.keys(installedModelsMap),
                    available_chat_models: Array.from(new Set([...(rawPerm.available_chat_models || []), ...regChatModels])),
                    available_vector_models: Array.from(new Set([...(rawPerm.available_vector_models || []), ...regVectorModels])),
                    available_vision_ingest_models: Array.from(new Set([...(rawPerm.available_vision_ingest_models || []), ...regIngestModels])),
                    available_tts_models: Array.from(new Set([...(rawPerm.available_tts_models || []), ...regTtsModels])),
                    available_stt_models: Array.from(new Set([...(rawPerm.available_stt_models || []), ...regSttModels])),
                    available_devices: rawPerm.available_devices || ['CPU', 'GPU']
                };

                // Transport is this client's choice. Server preferences cannot downgrade native IPC.
                const connection = useConnectionStore.getState();
                if (!connection.launcherPort && rawPerm.api_port && rawPerm.api_port !== connection.port) {
                    connection.setPort(rawPerm.api_port);
                }
                if (!connection.launcherPort && rawPerm.api_host
                    && effectiveEngineHost(rawPerm.api_host) !== effectiveEngineHost(connection.host)) {
                    connection.setHost(rawPerm.api_host);
                }

                saveFallbackConnection({
                    protocol: useConnectionStore.getState().protocol,
                    host: useConnectionStore.getState().host,
                    port: useConnectionStore.getState().port
                });

                set({
                    permissions,
                    booster,
                    hardware: hwData ? { vram_gb, ram_gb, gpu_name, cpu_cores, has_gpu: hasGpu } : null,
                    installedModelsMap,
                    fetchStatus: 'success',
                    status: 'idle'
                });
            } catch (error: any) {
                console.error("[useEngineStore] Failed to fetch engine settings:", error);
                const isAuthError = error?.status === 401;
                if (isAuthError) {
                    set({ fetchStatus: 'auth_required' });
                    usePermissionStore.getState().setAuthModalOpen(true);
                } else {
                    set({ fetchStatus: 'error' });
                }
            }
        };

        if (shouldUseFFI) {
            try {
                const { cluaizEngine } = await import('../../core/engine');

                await cluaizEngine.boot();

                // The existing API adapters select native IPC without a TCP fallback.
                await fetchSettings();
                return;
            } catch (error) {
                console.error("[useEngineStore] Native Engine initialization failed:", error);
                set({ fetchStatus: 'error', status: 'error' });
                return;
            }
        }

        // Web mode or HTTP protocol mode: directly fetch over HTTP
        await fetchSettings();
    },

    updatePermission: async (key, value) => {
        const keyStr = String(key);
        set((state) => ({ pendingKeys: { ...state.pendingKeys, [keyStr]: true } }));

        const label = keyStr.replace(/_/g, ' ');

        try {
            await toast.promise(
                async () => {
                    const saved = (await systemApi.updatePermission({ [key]: value })).permission as Record<string, unknown> | undefined;
                    // The screen shows what the Engine saved, never what was asked for: an Engine
                    // that drops a field (older builds dropped the security mode) must not look saved
                    const savedValue = saved?.[keyStr];
                    if (value === null || typeof value !== 'object') {
                        if (savedValue !== value) {
                            set((state) => ({
                                permissions: state.permissions && saved ? { ...state.permissions, [key]: savedValue } : state.permissions
                            }));
                            throw new Error(`The Engine did not save ${label}: it still has "${String(savedValue)}". Update the Engine.`);
                        }
                    }
                    set((state) => ({
                        permissions: state.permissions ? { ...state.permissions, [key]: savedValue ?? value } : null
                    }));
                },
                {
                    loading: `Updating ${label}...`,
                    success: `${label.charAt(0).toUpperCase() + label.slice(1)} updated`,
                    error: `Failed to update ${label}`
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, [keyStr]: false } }));
        }
    },

    toggleApiAuth: async () => {
        const perms = get().permissions;
        const isCurrent = perms?.api_auth?.required ?? false;
        set((state) => ({ pendingKeys: { ...state.pendingKeys, api_auth: true } }));
        try {
            await toast.promise(
                async () => {
                    const { protocol, host, port } = useConnectionStore.getState();
                    const assertConnection = () => {
                        const current = useConnectionStore.getState();
                        if (current.protocol !== protocol || current.host !== host || current.port !== port) {
                            throw new Error('Engine connection changed. Reload settings before trying again.');
                        }
                    };
                    const required = !isCurrent;
                    const { tokens } = await systemApi.getPermission().then(response => {
                        const auth = response.permission?.api_auth;
                        if (!auth || !Array.isArray(auth.tokens) || !auth.tokens.every(token => typeof token === 'string')) {
                            throw new Error('The Engine did not return a compatible API key inventory.');
                        }
                        return auth;
                    });
                    assertConnection();
                    const { permission } = await systemApi.updatePermission({ api_auth: { required, tokens } });
                    assertConnection();
                    const saved = permission?.api_auth;
                    if (saved?.required !== required || !Array.isArray(saved.tokens)) {
                        throw new Error('The Engine did not save the requested authentication settings.');
                    }
                    await get().initEngineSettings();
                },
                {
                    loading: isCurrent ? 'Disabling API authentication...' : 'Enabling API authentication...',
                    success: isCurrent ? 'API authentication disabled' : 'API authentication enabled',
                    error: 'Failed to update API authentication'
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, api_auth: false } }));
        }
    },

    generateApiKey: async () => {
        set((state) => ({ pendingKeys: { ...state.pendingKeys, generate_token: true } }));
        try {
            return await toast.promise(
                async () => {
                    const token = await usePermissionStore.getState().generateAuthToken();
                    await get().initEngineSettings();
                    return token;
                },
                {
                    loading: 'Generating API key...',
                    success: 'New API key generated',
                    error: 'Failed to generate API key'
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, generate_token: false } }));
        }
    },

    revokeApiKey: async (token: string) => {
        const revokeKey = `revoke_token_${token}`;
        set((state) => ({ pendingKeys: { ...state.pendingKeys, [revokeKey]: true } }));
        try {
            await toast.promise(
                async () => {
                    await usePermissionStore.getState().revokeAuthToken(token);
                    await get().initEngineSettings();
                },
                {
                    loading: 'Revoking API key...',
                    success: 'API key revoked',
                    error: 'Failed to revoke API key'
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, [revokeKey]: false } }));
        }
    },

    updateAgentSecurityMode: async (mode: 'full_access' | 'sandboxed' | 'strict') => {
        await get().updatePermission('agent_security_mode', mode);
    },

    updateFirewall: async (mode: 'auto' | 'strict' | 'off') => {
        await get().updatePermission('wasm_firewall', mode);
    },

    updateTelemetry: async (enabled: boolean) => {
        await get().updatePermission('stream_telemetry', enabled);
    },

    updateVectorizeUserInput: async (enabled: boolean) => {
        await get().updatePermission('vectorize_user_input', enabled);
    },

    updateVectorizeAiResponse: async (enabled: boolean) => {
        await get().updatePermission('vectorize_ai_response', enabled);
    },

    updateKvCache: async (enabled: boolean) => {
        await get().updatePermission('enable_kvcache', enabled);
    },

    updateModelHeaderInfo: async (enabled: boolean) => {
        await get().updatePermission('model_header_info', enabled);
    },

    updateBooster: async (key, value) => {
        const keyStr = String(key);
        set((state) => ({ pendingKeys: { ...state.pendingKeys, [keyStr]: true } }));

        const label = keyStr.replace(/_/g, ' ');

        try {
            await toast.promise(
                async () => {
                    await optimizationApi.updateBooster({ [key]: value });
                    // Only update local state after backend successfully responds
                    set((state) => ({
                        booster: state.booster ? { ...state.booster, [key]: value } : null
                    }));
                },
                {
                    loading: `Updating ${label}...`,
                    success: `${label.charAt(0).toUpperCase() + label.slice(1)} updated`,
                    error: `Failed to update ${label}`
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, [keyStr]: false } }));
        }
    },

    updateBoosterBuffer: async (type: 'vram' | 'ram', value: number | null) => {
        const booster = get().booster;
        if (!booster) return;
        const key = type === 'vram' ? 'custom_vram_buffer_gb' : 'custom_ram_buffer_gb';
        set((state) => ({ pendingKeys: { ...state.pendingKeys, [key]: true } }));

        const label = `${type.toUpperCase()} buffer`;

        try {
            await toast.promise(
                async () => {
                    await optimizationApi.updateBooster({ [key]: value });
                    // Only update local state after backend successfully responds
                    set((state) => ({
                        booster: state.booster ? { ...state.booster, [key]: value } : null
                    }));
                },
                {
                    loading: `Updating ${label}...`,
                    success: `${label} updated`,
                    error: `Failed to update ${label}`
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, [key]: false } }));
        }
    },

    updateModelSlot: async (slotKey, modelId) => {
        const perms = get().permissions;
        if (!perms) return;

        const slotLockKey = 'slot_' + slotKey;
        set((state) => ({ pendingKeys: { ...state.pendingKeys, [slotLockKey]: true } }));

        const effectiveId = modelId && modelId.trim() !== '' ? modelId.trim() : null;
        const updatedSlots: Record<string, any> = { ...(perms.active_slots || {}) };
        const updatedPerms: PermissionSchema = { ...perms };

        if (slotKey === 'chat') {
            updatedSlots.chat_slot = {
                ...(updatedSlots.chat_slot || {}),
                model_id: effectiveId
            };
            updatedPerms.chat_models = { ...updatedPerms.chat_models, text: effectiveId };
        } else if (slotKey === 'vector') {
            updatedSlots.embed_slot = {
                ...(updatedSlots.embed_slot || {}),
                model_id: effectiveId
            };
            updatedPerms.vector_models = { ...updatedPerms.vector_models, text: effectiveId };
        } else if (slotKey === 'cloud_vector') {
            updatedSlots.cloud_embed_slot = { ...(updatedSlots.cloud_embed_slot || {}), model_id: effectiveId };
        } else if (slotKey === 'ingest') {
            updatedSlots.ingest_slot = {
                ...(updatedSlots.ingest_slot || {}),
                model_id: effectiveId
            };
            updatedSlots.vision_slot = {
                ...(updatedSlots.vision_slot || {}),
                model_id: effectiveId
            };
            updatedPerms.ingest_models = { ...(updatedPerms.ingest_models || {}), vision: effectiveId };
        } else if (slotKey === 'tts') {
            updatedSlots.tts_slot = {
                ...(updatedSlots.tts_slot || {}),
                model_id: effectiveId
            };
            updatedPerms.tts_models = { ...(updatedPerms.tts_models || {}), audio: effectiveId };
        } else if (slotKey === 'stt') {
            updatedSlots.stt_slot = {
                ...(updatedSlots.stt_slot || {}),
                model_id: effectiveId
            };
            if (!effectiveId || !perms.available_cloud_stt_models?.includes(effectiveId)) {
                updatedSlots.audio_slot = { ...(updatedSlots.audio_slot || {}), model_id: effectiveId };
            }
            updatedPerms.stt_models = { ...(updatedPerms.stt_models || {}), audio: effectiveId };
        }

        updatedPerms.active_slots = updatedSlots;
        const changedSlots = Object.fromEntries(Object.entries(updatedSlots)
            .filter(([key, slot]) => slot !== perms.active_slots?.[key]));
        const modelFields = { chat: 'chat_models', vector: 'vector_models', ingest: 'ingest_models',
            tts: 'tts_models', stt: 'stt_models', cloud_vector: null } as const;
        const field = modelFields[slotKey];

        try {
            await toast.promise(
                async () => {
                    await systemApi.updatePermission(perms.engine_fields?.includes('available_cloud_tts_models')
                        ? { active_slot_updates: changedSlots } : { active_slots: updatedSlots });
                    set(state => {
                        const current = state.permissions ?? perms;
                        return { permissions: { ...current,
                            active_slots: { ...current.active_slots, ...changedSlots },
                            ...(field && { [field]: updatedPerms[field] }) } };
                    });
                },
                {
                    loading: `Assigning ${slotKey.toUpperCase()} model slot...`,
                    success: `${slotKey.toUpperCase()} model assigned`,
                    error: `Failed to assign ${slotKey.toUpperCase()} model`
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, [slotLockKey]: false } }));
        }
    },

    setBrainMode: async (value) => {
        set((state) => ({ pendingKeys: { ...state.pendingKeys, brain_mode: true } }));

        try {
            await toast.promise(
                async () => {
                    await systemApi.updateSystemControl({ brain_mode: value });
                    // Only update local state after backend successfully responds
                    set({ brainMode: value });
                },
                {
                    loading: value ? 'Enabling brain mode...' : 'Disabling brain mode...',
                    success: value ? 'Brain mode enabled' : 'Brain mode disabled',
                    error: 'Failed to update brain mode'
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, brain_mode: false } }));
        }
    },

    resetBooster: async () => {
        set((state) => ({ pendingKeys: { ...state.pendingKeys, reset_optimization: true } }));

        // The engine's own defaults (n_gpu_layers null = the planner decides)
        const safeDefaults: Record<string, any> = {
            flash_attention: 'auto',
            kv_cache_quantization: 'auto',
            context_shifting: 'auto',
            n_gpu_layers: null,
            think_mode: 'auto',
            custom_vram_buffer_gb: null,
            custom_ram_buffer_gb: null,
            reasoning_effort: 'auto',
            reasoning_budget_message: null,
        };


        try {
            await toast.promise(
                async () => {
                    await optimizationApi.updateBooster(safeDefaults);
                    // Only update local state after backend successfully responds
                    set((state) => ({
                        booster: state.booster ? { ...state.booster, ...safeDefaults } : null
                    }));
                },
                {
                    loading: 'Resetting llama optimizations to defaults...',
                    success: 'Llama optimizations reset to defaults',
                    error: 'Failed to reset llama optimizations'
                }
            );
        } finally {
            set((state) => ({ pendingKeys: { ...state.pendingKeys, reset_optimization: false } }));
        }
    },

    sendMessage: async (text: string) => {
        // Optimistically add user message
        const userMsg: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            content: text,
            timestamp: Date.now()
        };

        const assistantId = (Date.now() + 1).toString();
        const assistantMsg: ChatMessage = {
            id: assistantId,
            role: 'assistant',
            content: '',
            timestamp: Date.now() + 1
        };

        set((state) => ({
            messages: [...state.messages, userMsg, assistantMsg],
            status: 'processing',
            activeStreamId: assistantId
        }));

        try {
            const { cluaizEngine } = await import('../../core/engine');
            await cluaizEngine.send(text, undefined, chunk => {
                if (typeof chunk === 'string') return;
                if (chunk.content) get().appendStreamToken(chunk.content);
                if (chunk.error) throw new Error(chunk.error.message);
            });
            set({ status: 'idle', activeStreamId: null });
        } catch (error) {
            console.error("Engine send error:", error);
            set({ status: 'error' });
        }
    },

    appendStreamToken: (token: string) => {
        set((state) => {
            if (!state.activeStreamId) return state;
            const updatedMessages = state.messages.map(msg => {
                if (msg.id === state.activeStreamId) {
                    return { ...msg, content: msg.content + token };
                }
                return msg;
            });
            return { messages: updatedMessages };
        });
    },

    initStreamListener: async () => {
        const { unlistenFn, appendStreamToken } = get();
        if (unlistenFn) return;
        const unlisten = await listenToEngineStream((token) => {
            appendStreamToken(token);
        });
        set({ unlistenFn: unlisten });
    }
}));
