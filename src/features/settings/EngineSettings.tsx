import { useState, useEffect, useMemo } from 'react';
import { useEngineStore, InstalledModelDetail } from '../../store/engine/useEngineStore';
import { SettingSection, SettingItem, SelectOption } from './SharedComponents';
import { validateSettings, getOverallHealth } from './SettingsHealthValidator';
import { ModelInfoCard } from './ModelInfoCard';
import { ModelInspectorModal } from './ModelInspectorModal';
import { TtsVoiceSelector } from './TtsVoiceSelector';
import { SttLanguageSelector } from './SttLanguageSelector';
import { CustomDropdown, DropdownOption } from '@cluaiz/ui/select';
import { Loader2 } from '../../../packages/sdk/src/icons/animated/named';

import { LoadHistorySection, TasksSection, UpdateCheckSection } from './EngineMaintenance';
import { EngineContractSettings } from './EngineContractSettings';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider } from '@cluaiz/ui/choice';

const DESC_CONTEXT: Record<string, string> = {
    'auto': 'When a chat outgrows the context, the oldest turns are left out automatically: only as much as needed.',
    'off': 'Nothing is left out. A chat longer than the context shows an error, like llama.cpp.',
    'minimal': 'Leaves out the oldest turns, at least 5% of the context at a time (remembers the most).',
    'standard': 'Leaves out the oldest turns, at least 10% of the context at a time.',
    'aggressive': 'Leaves out the oldest turns, at least 25% of the context at a time (fewer reprocessing pauses).',
    'extreme': 'Leaves out the oldest turns, half the context at a time (fastest, forgets the most).'
};

const DESC_LAZY_LOAD = (active: boolean) => active ? 'Enabled: Model loads only on first message. Saves RAM while idle.' : 'Disabled: Model loads instantly on startup.';
const DESC_FLASH_ATTN: Record<string, string> = { 'auto': 'System uses Flash Attention if supported by your hardware.', 'on': 'Forces Flash Attention. Very fast for long contexts.', 'off': 'Disables Flash Attention. Useful if the model hallucinates.' };
const DESC_KV_QUANT: Record<string, string> = { 'auto': 'System decides the best quantization level.', 'kv16': 'Highest quality, uses more RAM.', 'kv8': 'Good balance of quality and RAM usage.', 'kv4': 'Maximum compression. Saves massive RAM but may reduce long-context quality slightly.' };

export function EngineSettings() {
    const [activeSubTab, setActiveSubTab] = useState<'models' | 'optimization'>('models');
    const [inspectingModel, setInspectingModel] = useState<InstalledModelDetail | null>(null);

    const {
        fetchStatus,
        permissions,
        booster,
        brainMode,
        hardware,
        installedModelsMap,
        pendingKeys,
        initEngineSettings,
        updatePermission,
        updateBooster,
        updateBoosterBuffer,
        updateModelSlot,
        setBrainMode,
        resetBooster,
    } = useEngineStore();

    const activeChatModel = useEngineStore((s) => s.activeChatModel);
    const activeVectorModel = useEngineStore((s) => s.activeVectorModel);

    const alerts = useMemo(() => {
        if (!booster) return [];
        return validateSettings(booster, hardware, activeChatModel, activeVectorModel);
    }, [booster, hardware, activeChatModel, activeVectorModel]);
    const overallHealth = getOverallHealth(alerts);

    useEffect(() => {
        void initEngineSettings();
    }, [initEngineSettings]);

    const cloudOptions = (ids?: string[]): DropdownOption[] => (ids ?? []).map(id => ({ value: id, label: `${id} · Cloud` }));
    const cloudVectorOptions = [{ value: '', label: 'Use installed embedding model' }, ...cloudOptions(permissions?.available_cloud_embedding_models)];

    if (fetchStatus === 'loading' || fetchStatus === 'idle') {
        return (
            <div className="flex h-full items-center justify-center text-gray-400">
                <div className="flex flex-col items-center gap-lg">
                    <div className="w-8 h-8 border-4 border-[var(--status-success)] border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-base font-medium">Connecting to cluaiz Engine natively...</p>
                </div>
            </div>
        );
    }

    if (fetchStatus === 'error' || !permissions || !booster) {
        return (
            <div className="flex h-full items-center justify-center">
                <div className="bg-[var(--status-error)]/10 border border-[var(--status-error)]/20 text-[var(--status-error)] p-xl rounded-lg max-w-md text-center space-y-lg">
                    <h3 className="text-xl font-bold text-[var(--status-error)]">Engine Disconnected</h3>
                    <p className="text-base opacity-80">
                        Could not load engine settings. Ensure the cluaiz Engine background daemon is running or click retry.
                    </p>
                    <Button variant="bare" onClick={initEngineSettings} className="px-lg py-sm bg-[var(--status-error)]/20 hover:bg-[var(--status-error)]/30 rounded-lg text-base font-medium transition-colors cursor-pointer">
                        Retry Connection
                    </Button>
                </div>
            </div>
        );
    }

    // ── Helper to resolve model details with heuristics & fallback ──
    const resolveModel = (id?: string): InstalledModelDetail | undefined => {
        if (!id) return undefined;
        if (installedModelsMap[id]) return installedModelsMap[id];
        if (permissions.available_cloud_tts_models?.includes(id) || permissions.available_cloud_stt_models?.includes(id)) return undefined;
        const lower = id.toLowerCase();
        const found = Object.values(installedModelsMap).find(m =>
            m.id.toLowerCase() === lower ||
            (m.id && id.toLowerCase().includes(m.id.toLowerCase())) ||
            (m.id && m.id.toLowerCase().includes(id.toLowerCase()))
        );
        if (found) return found;

        // Not in the installed list yet: render the card with only what the id itself says.
        // Size, context and quantization stay unknown ("?") instead of being guessed from the name.
        const format = id.toLowerCase().includes('onnx') ? 'onnx' : 'gguf';
        return {
            id,
            category: 'chat',
            format_type: format,
            huggingface_repo: id.includes('/') ? id : '',
            local_dir: '',
            files: [],
            supported_tasks: [],
            requires_gpu: false,
            metadata: {}
        };
    };

    // ── Model Options for the 5 Dedicated Slots (Exact Developer Hub Parity) ──
    const chatModelOptions: DropdownOption[] = (() => {
        const list: DropdownOption[] = [{ value: '', label: 'None (Unloaded)' }];
        const models = permissions.available_chat_models?.length
            ? permissions.available_chat_models
            : Object.keys(installedModelsMap).filter(id => {
                const m = installedModelsMap[id];
                return m.category === 'chat' || (!m.category && !id.includes('embed') && !id.includes('whisper') && !id.includes('tts') && !id.includes('ocr'));
            });
        models.forEach(id => {
            if (!list.find(o => o.value === id)) list.push({ value: id, label: id });
        });
        return list;
    })();

    const vectorModelOptions: DropdownOption[] = (() => {
        const list: DropdownOption[] = [{ value: '', label: 'None (Unloaded)' }];
        const models = permissions.available_vector_models?.length
            ? permissions.available_vector_models
            : Object.keys(installedModelsMap).filter(id => {
                const m = installedModelsMap[id];
                return m.category === 'embedding' || id.includes('embed') || id.includes('bge') || id.includes('nomic') || id.includes('minilm');
            });
        models.forEach(id => {
            if (!list.find(o => o.value === id)) list.push({ value: id, label: id });
        });
        return list;
    })();

    const ingestModelOptions: DropdownOption[] = (() => {
        const list: DropdownOption[] = [{ value: '', label: 'None (Unloaded)' }];
        const models = permissions.available_vision_ingest_models?.length
            ? permissions.available_vision_ingest_models
            : Object.keys(installedModelsMap).filter(id => {
                const m = installedModelsMap[id];
                return m.category === 'ingest' || m.category === 'vision' || id.includes('ocr') || id.includes('nougat') || id.includes('florence') || id.includes('table');
            });
        models.forEach(id => {
            if (!list.find(o => o.value === id)) list.push({ value: id, label: id });
        });
        return list;
    })();

    const ttsModelOptions: DropdownOption[] = (() => {
        const list: DropdownOption[] = [{ value: '', label: 'None (Unloaded)' }];
        const models = permissions.available_tts_models?.length
            ? permissions.available_tts_models
            : Object.keys(installedModelsMap).filter(id => {
                const m = installedModelsMap[id];
                return m.category === 'tts' || id.includes('kokoro') || id.includes('piper') || id.includes('melotts') || id.includes('tts');
            });
        models.forEach(id => {
            if (!list.find(o => o.value === id)) list.push({ value: id, label: id });
        });
        return list;
    })();

    const sttModelOptions: DropdownOption[] = (() => {
        const list: DropdownOption[] = [{ value: '', label: 'None (Unloaded)' }];
        const models = permissions.available_stt_models?.length
            ? permissions.available_stt_models
            : Object.keys(installedModelsMap).filter(id => {
                const m = installedModelsMap[id];
                return m.category === 'stt' || m.category === 'audio' || id.includes('whisper') || id.includes('moonshine') || id.includes('sensevoice');
            });
        models.forEach(id => {
            if (!list.find(o => o.value === id)) list.push({ value: id, label: id });
        });
        return list;
    })();

    // ── Active Selected IDs for each slot ──
    const currentChatId = permissions.chat_models?.text || '';
    const currentVectorId = permissions.vector_models?.text || '';
    const currentIngestId = permissions.ingest_models?.vision || '';
    const currentTtsId = permissions.tts_models?.audio || '';
    const currentSttId = permissions.stt_models?.audio || '';

    const currentChatModel = resolveModel(currentChatId);
    const currentVectorModel = resolveModel(currentVectorId);
    const currentIngestModel = resolveModel(currentIngestId);
    const currentTtsModel = resolveModel(currentTtsId);
    const currentSttModel = resolveModel(currentSttId);

    const healthColors = {
        green: { bg: 'bg-[var(--status-success)]/10', border: 'border-[var(--status-success)]/30', text: 'text-[var(--status-success)]', dot: 'bg-[var(--status-success)]', label: 'All Systems Nominal' },
        yellow: { bg: 'bg-[var(--status-warning)]/10', border: 'border-[var(--status-warning)]/30', text: 'text-[var(--status-warning)]', dot: 'bg-[var(--status-warning)]', label: 'Warnings Detected' },
        red: { bg: 'bg-[var(--status-error)]/10', border: 'border-[var(--status-error)]/30', text: 'text-[var(--status-error)]', dot: 'bg-[var(--status-error)]', label: 'Critical Issues' },
    };
    const hc = healthColors[overallHealth];

    return (
        <div className="space-y-xl select-none pb-12 font-sans">
            {/* ── Sub-tabs Header: Models & Paths vs LLM Optimization ── */}
            <div className="flex gap-sm p-xs bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-lg w-fit">
                <Button variant="bare"
                    type="button"
                    onClick={() => setActiveSubTab('models')}
                    className={`px-lg py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                        activeSubTab === 'models'
                            ? 'bg-[var(--accent-color)] text-[var(--bg-primary)] shadow-[var(--shadow-sm)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    Models & Paths
                </Button>
                <Button variant="bare"
                    type="button"
                    onClick={() => setActiveSubTab('optimization')}
                    className={`px-lg py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                        activeSubTab === 'optimization'
                            ? 'bg-[var(--accent-color)] text-[var(--bg-primary)] shadow-[var(--shadow-sm)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    LLM Optimization
                </Button>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════════ */}
            {/* SUBTAB 1: Models & Paths (Exact Hub Parity)                          */}
            {/* ═══════════════════════════════════════════════════════════════════════ */}
            {activeSubTab === 'models' && (
                <div className="space-y-xl">
                    <SettingSection title="Engine Lifecycle & Models">
                        <SettingItem
                            label="Pure Brain Mode (LLM OFF)"
                            description="Unavailable: the current Engine does not implement a separate database-only Brain Mode."
                            toggle
                            active={brainMode}
                            loading={Boolean(pendingKeys['brain_mode'])}
                            disabled
                            onToggle={() => setBrainMode(!brainMode)}
                            dynamicDescription="This control is not supported by the current Engine."
                        />
                        <SettingItem
                            label="Lazy Load Model (On Send)"
                            description="Wait until you send the first message to load the AI model into memory. Saves RAM while idle."
                            toggle
                            active={permissions.lazy_load_model}
                            loading={Boolean(pendingKeys['lazy_load_model'])}
                            disabled={Boolean(pendingKeys['lazy_load_model'])}
                            onToggle={() => updatePermission('lazy_load_model', !permissions.lazy_load_model)}
                            dynamicDescription={DESC_LAZY_LOAD(permissions.lazy_load_model)}
                        />

                        {/* 1. Chat Model Slot */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between gap-xl w-full max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col flex-1 min-w-0 pr-lg max-sm:pr-0">
                                    <span className="text-base font-bold text-[var(--text-primary)]">Chat Model</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Primary conversational LLM & Multimodal Chat VLM loaded into memory.
                                    </span>
                                </div>
                                <div className="w-[340px] max-sm:w-full shrink-0 flex justify-end">
                                    <CustomDropdown
                                        options={chatModelOptions}
                                        value={currentChatId}
                                        onChange={(v) => updateModelSlot('chat', v)}
                                        placeholder="Select Chat Model..."
                                        className="w-full"
                                        loading={Boolean(pendingKeys['slot_chat'])}
                                        disabled={Boolean(pendingKeys['slot_chat'])}
                                    />
                                </div>
                            </div>
                            {currentChatId && currentChatModel && (
                                <ModelInfoCard
                                    model={currentChatModel}
                                    onInspect={() => setInspectingModel(currentChatModel)}
                                    canLoad={currentChatModel.format_type?.toLowerCase() === 'gguf'}
                                />
                            )}
                        </div>

                        {/* 2. Embedding & Vector Model Slot */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between gap-xl w-full max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col flex-1 min-w-0 pr-lg max-sm:pr-0">
                                    <span className="text-base font-bold text-[var(--text-primary)]">Embedding & Vector Model</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Unified multimodal dense vector embedding model for semantic retrieval and search.
                                    </span>
                                </div>
                                <div className="w-[340px] max-sm:w-full shrink-0 flex justify-end">
                                    <CustomDropdown
                                        options={vectorModelOptions}
                                        value={currentVectorId}
                                        onChange={(v) => updateModelSlot('vector', v)}
                                        placeholder="Select Vector Model..."
                                        className="w-full"
                                        loading={Boolean(pendingKeys['slot_vector'])}
                                        disabled={Boolean(pendingKeys['slot_vector'])}
                                    />
                                </div>
                            </div>
                            {currentVectorId && currentVectorModel && (
                                <ModelInfoCard
                                    model={currentVectorModel}
                                    onInspect={() => setInspectingModel(currentVectorModel)}
                                />
                            )}
                            {Boolean(permissions.available_cloud_embedding_models?.length) && <div className="flex items-center justify-between gap-xl max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col">
                                    <span className="text-base font-bold">Cloud Embeddings API Default</span>
                                    <span className="text-sm text-[var(--text-muted)]">Used for Embeddings API requests without a model.</span>
                                </div>
                                <CustomDropdown options={cloudVectorOptions} className="w-[340px] max-sm:w-full shrink-0"
                                    value={permissions.active_slots?.cloud_embed_slot?.model_id ?? ''}
                                    onChange={value => updateModelSlot('cloud_vector', value)}
                                    disabled={Boolean(pendingKeys.slot_cloud_vector)} />
                            </div>}
                        </div>

                        {/* 3. Document & Ingest Model Slot */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between gap-xl w-full max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col flex-1 min-w-0 pr-lg max-sm:pr-0">
                                    <span className="text-base font-bold text-[var(--text-primary)]">Document & Ingest Model</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Specialized document OCR, table extraction, and spatial vision model.
                                    </span>
                                </div>
                                <div className="w-[340px] max-sm:w-full shrink-0 flex justify-end">
                                    <CustomDropdown
                                        options={ingestModelOptions}
                                        value={currentIngestId}
                                        onChange={(v) => updateModelSlot('ingest', v)}
                                        placeholder="Select Document & Ingest Model..."
                                        className="w-full"
                                        loading={Boolean(pendingKeys['slot_ingest'])}
                                        disabled={Boolean(pendingKeys['slot_ingest'])}
                                    />
                                </div>
                            </div>
                            {currentIngestId && currentIngestModel && (
                                <ModelInfoCard
                                    model={currentIngestModel}
                                    onInspect={() => setInspectingModel(currentIngestModel)}
                                />
                            )}
                        </div>

                        {/* 4. Text-To-Speech (TTS) Model Slot */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between gap-xl w-full max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col flex-1 min-w-0 pr-lg max-sm:pr-0">
                                    <span className="text-base font-bold text-[var(--text-primary)]">Text-To-Speech (TTS) Model</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Neural voice synthesis and speech generation model.
                                    </span>
                                </div>
                                <div className="w-[340px] max-sm:w-full shrink-0 flex justify-end">
                                    <CustomDropdown
                                        options={[...ttsModelOptions, ...cloudOptions(permissions.available_cloud_tts_models)]}
                                        value={currentTtsId}
                                        onChange={(v) => updateModelSlot('tts', v)}
                                        placeholder="Select Text-to-Speech (TTS) Model..."
                                        className="w-full"
                                        loading={Boolean(pendingKeys['slot_tts'])}
                                        disabled={Boolean(pendingKeys['slot_tts'])}
                                    />
                                </div>
                            </div>
                            {currentTtsModel && <ModelInfoCard model={currentTtsModel} onInspect={() => setInspectingModel(currentTtsModel)} />}
                            {currentTtsId && <TtsVoiceSelector modelId={currentTtsId} />}
                        </div>

                        {/* 5. Speech-To-Text (STT) Model Slot */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg last:border-none space-y-md">
                            <div className="flex items-center justify-between gap-xl w-full max-sm:flex-wrap max-sm:gap-md">
                                <div className="flex flex-col flex-1 min-w-0 pr-lg max-sm:pr-0">
                                    <span className="text-base font-bold text-[var(--text-primary)]">Speech-To-Text (STT) Model</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Automatic speech recognition (ASR) and audio transcription model.
                                    </span>
                                </div>
                                <div className="w-[340px] max-sm:w-full shrink-0 flex justify-end">
                                    <CustomDropdown
                                        options={[...sttModelOptions, ...cloudOptions(permissions.available_cloud_stt_models)]}
                                        value={currentSttId}
                                        onChange={(v) => updateModelSlot('stt', v)}
                                        placeholder="Select Speech-to-Text (STT) Model..."
                                        className="w-full"
                                        loading={Boolean(pendingKeys['slot_stt'])}
                                        disabled={Boolean(pendingKeys['slot_stt'])}
                                    />
                                </div>
                            </div>
                            {currentSttModel && <ModelInfoCard model={currentSttModel} onInspect={() => setInspectingModel(currentSttModel)} />}
                            {currentSttId && <SttLanguageSelector modelId={currentSttId} />}
                        </div>
                    </SettingSection>
                    <TasksSection />
                    <EngineContractSettings section="serving" />
                    <EngineContractSettings section="ops" />
                    <LoadHistorySection />
                    <UpdateCheckSection />
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════════ */}
            {/* SUBTAB 2: LLM Optimization (Exact Hub Parity)                         */}
            {/* ═══════════════════════════════════════════════════════════════════════ */}
            {activeSubTab === 'optimization' && (
                <div className="space-y-xl">
                    {/* Hardware Health Status Banner */}
                    <div className={`${hc.bg} border ${hc.border} rounded-lg p-lg`}>
                        <div className="flex items-center gap-md mb-xs">
                            <div className={`w-2.5 h-2.5 rounded-full ${hc.dot} ${overallHealth !== 'green' ? 'animate-pulse' : ''}`} />
                            <span className={`text-base font-semibold ${hc.text}`}>{hc.label}</span>
                            {hardware && (
                                <span className="ml-auto text-sm text-zinc-400 font-mono">
                                    {hardware.gpu_name?.trim() || 'No GPU'} • {hardware.vram_gb.toFixed(1)} GB VRAM • {hardware.ram_gb.toFixed(0)} GB RAM
                                </span>
                            )}
                        </div>
                        {alerts.length > 0 ? (
                            <div className="space-y-1.5 mt-md">
                                {alerts.map((alert, i) => (
                                    <div key={i} className={`text-sm flex items-start gap-sm ${alert.level === 'red' ? 'text-[var(--status-error)]' : 'text-[var(--status-warning)]'}`}>
                                        <span>{alert.level === 'red' ? '🔴' : '🟡'}</span>
                                        <span>{alert.message}</span>
                                    </div>
                                ))}
                                <Button variant="bare"
                                    onClick={resetBooster}
                                    disabled={Boolean(pendingKeys['reset_optimization'])}
                                    className="mt-sm px-md py-xs bg-[var(--status-success)]/20 hover:bg-[var(--status-success)]/30 border border-[var(--status-success)]/30 rounded-lg text-sm font-semibold text-[var(--status-success)] transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-disabled disabled:cursor-not-allowed"
                                >
                                    {Boolean(pendingKeys['reset_optimization']) && <Loader2 size={12} className="animate-spin" />}
                                    Reset to Defaults
                                </Button>
                            </div>
                        ) : (
                            <p className="text-sm text-[var(--status-success)]/70">Your settings are optimally tuned for your hardware configuration.</p>
                        )}
                    </div>

                    <SettingSection title="LLM Optimization & Hardware Governance">
                        {/* 1. VRAM Safety Buffer */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between">
                                <div className="flex flex-col max-w-sm">
                                    <span className="text-base font-bold text-[var(--text-primary)]">VRAM Safety Buffer</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        GPU memory the Engine leaves free when it decides how many layers and how much context go on the GPU. A bigger buffer lowers the risk of out-of-memory errors; it cannot rule them out.
                                    </span>
                                </div>
                                <div className="flex items-center gap-md">
                                    {Boolean(pendingKeys['custom_vram_buffer_gb']) && (
                                        <Loader2 size={14} className="animate-spin text-[var(--accent-color)]" />
                                    )}
                                    <span className="font-mono text-sm font-bold text-[var(--accent-color)] bg-[var(--accent-color)]/10 px-2.5 py-xs rounded-md border border-[var(--accent-color)]/20">
                                        {booster.custom_vram_buffer_gb !== null && booster.custom_vram_buffer_gb !== undefined
                                            ? `${booster.custom_vram_buffer_gb.toFixed(1)} GB`
                                            : 'Auto (% Dynamic)'}
                                    </span>
                                    <Button variant="bare"
                                        type="button"
                                        disabled={Boolean(pendingKeys['custom_vram_buffer_gb'])}
                                        onClick={() =>
                                            updateBoosterBuffer(
                                                'vram',
                                                booster.custom_vram_buffer_gb !== null && booster.custom_vram_buffer_gb !== undefined ? null : 2.0
                                            )
                                        }
                                        className="text-sm px-2.5 py-xs rounded-sm border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-secondary)] hover:text-white transition-colors cursor-pointer disabled:opacity-disabled"
                                    >
                                        Auto
                                    </Button>
                                </div>
                            </div>
                            <div className="flex items-center gap-lg pt-xs">
                                <ElasticSlider
                                    label="GPU VRAM buffer"
                                    min={0}
                                    max={16}
                                    step={0.1}
                                    disabled={Boolean(pendingKeys['custom_vram_buffer_gb'])}
                                    value={booster.custom_vram_buffer_gb ?? 0}
                                    formatValue={(v) => `${v.toFixed(1)} GB`}
                                    onChange={(v) => updateBoosterBuffer('vram', v)}
                                />
                            </div>
                        </div>

                        {/* 2. CPU RAM Safety Buffer */}
                        <div className="p-xl max-lg:p-5 max-sm:p-lg border-b border-[var(--border-color)] space-y-md">
                            <div className="flex items-center justify-between">
                                <div className="flex flex-col max-w-sm">
                                    <span className="text-base font-bold text-[var(--text-primary)]">CPU RAM Safety Buffer</span>
                                    <span className="text-xs text-[var(--text-muted)] font-medium leading-relaxed">
                                        Reserved System RAM headroom for OS and background applications.
                                    </span>
                                </div>
                                <div className="flex items-center gap-md">
                                    {Boolean(pendingKeys['custom_ram_buffer_gb']) && (
                                        <Loader2 size={14} className="animate-spin text-purple-400" />
                                    )}
                                    <span className="font-mono text-sm font-bold text-purple-400 bg-purple-500/10 px-2.5 py-xs rounded-md border border-purple-500/20">
                                        {booster.custom_ram_buffer_gb !== null && booster.custom_ram_buffer_gb !== undefined
                                            ? `${booster.custom_ram_buffer_gb.toFixed(1)} GB`
                                            : 'Auto (% Dynamic)'}
                                    </span>
                                    <Button variant="bare"
                                        type="button"
                                        disabled={Boolean(pendingKeys['custom_ram_buffer_gb'])}
                                        onClick={() =>
                                            updateBoosterBuffer(
                                                'ram',
                                                booster.custom_ram_buffer_gb !== null && booster.custom_ram_buffer_gb !== undefined ? null : 4.0
                                            )
                                        }
                                        className="text-sm px-2.5 py-xs rounded-sm border border-[var(--border-color)] hover:border-[var(--accent-color)] text-[var(--text-secondary)] hover:text-white transition-colors cursor-pointer disabled:opacity-disabled"
                                    >
                                        Auto
                                    </Button>
                                </div>
                            </div>
                            <div className="flex items-center gap-lg pt-xs">
                                <ElasticSlider
                                    label="CPU RAM buffer"
                                    min={0}
                                    max={32}
                                    step={0.5}
                                    disabled={Boolean(pendingKeys['custom_ram_buffer_gb'])}
                                    value={booster.custom_ram_buffer_gb ?? 0}
                                    formatValue={(v) => `${v.toFixed(1)} GB`}
                                    onChange={(v) => updateBoosterBuffer('ram', v)}
                                />
                            </div>
                        </div>

                        {/* 3. Flash Attention */}
                        <SettingItem
                            label="Flash Attention (flash_attn)"
                            description="Enables hardware-optimized attention kernels. Delivers higher throughput for long context."
                            select={[{ value: 'auto', label: 'Auto' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
                            value={booster.flash_attention}
                            loading={Boolean(pendingKeys['flash_attention'])}
                            disabled={Boolean(pendingKeys['flash_attention'])}
                            onChange={(v) => updateBooster('flash_attention', v)}
                            dynamicDescription={DESC_FLASH_ATTN[booster.flash_attention]}
                        />

                        {/* 4. Smart Memory Management (Context Shifting) */}
                        <SettingItem
                            label="Smart Memory Management (Context Shifting)"
                            description="System dynamically balances memory consumption and chat history retention."
                            select={[{ value: 'auto', label: 'Auto' }, { value: 'minimal', label: 'Minimal' }, { value: 'standard', label: 'Standard' }, { value: 'aggressive', label: 'Aggressive' }, { value: 'extreme', label: 'Extreme' }, { value: 'off', label: 'Off' }]}
                            value={booster.context_shifting}
                            loading={Boolean(pendingKeys['context_shifting'])}
                            disabled={Boolean(pendingKeys['context_shifting'])}
                            onChange={(v) => updateBooster('context_shifting', v)}
                            dynamicDescription={DESC_CONTEXT[booster.context_shifting]}
                        />

                        {/* 5. KV Cache Quantization */}
                        <SettingItem
                            label="KV Cache Quantization (type_k / type_v)"
                            description="Compresses key-value cache in memory to unlock higher context limits."
                            select={[{ value: 'auto', label: 'Auto' }, { value: 'kv16', label: 'Kv16' }, { value: 'kv8', label: 'Kv8' }, { value: 'kv4', label: 'Kv4' }]}
                            value={booster.kv_cache_quantization}
                            loading={Boolean(pendingKeys['kv_cache_quantization'])}
                            disabled={Boolean(pendingKeys['kv_cache_quantization'])}
                            onChange={(v) => updateBooster('kv_cache_quantization', v)}
                            dynamicDescription={DESC_KV_QUANT[booster.kv_cache_quantization]}
                        />

                    </SettingSection>
                </div>
            )}

            {/* ── Model Inspector Modal ── */}
            <ModelInspectorModal
                isOpen={!!inspectingModel}
                model={inspectingModel}
                onClose={() => setInspectingModel(null)}
            />
        </div>
    );
}
