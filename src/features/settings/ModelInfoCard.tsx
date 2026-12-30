import { useEffect, useRef, useState } from 'react';
import { Loader2, Play } from '@cluaiz/ui/icon';
import { InstalledModelDetail } from '../../store/engine/useEngineStore';
import { modelsApi } from '../../api/engine/models/models.api';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';

interface ModelInfoCardProps {
    model: InstalledModelDetail;
    onInspect: () => void;
    canLoad?: boolean;
}

export function ModelInfoCard({ model, onInspect, canLoad = false }: ModelInfoCardProps) {
    const [loadingModel, setLoadingModel] = useState(false);
    const [loadPercent, setLoadPercent] = useState<number | undefined>(undefined);
    const [loadMessage, setLoadMessage] = useState<string>('');
    const loadAbort = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => { loadAbort.current?.abort(); loadAbort.current = null; };
    }, [model?.id]);

    if (!model) return null;

    const handleLoadModel = async () => {
        if (loadingModel) return;
        loadAbort.current?.abort();
        const controller = new AbortController();
        loadAbort.current = controller;
        setLoadingModel(true);
        setLoadPercent(undefined);
        setLoadMessage('Starting model load…');
        try {
            const res = await modelsApi.loadModel(model.id, controller.signal, task => {
                if (controller.signal.aborted) return;
                if (task.progress?.unit === 'percent') setLoadPercent(task.progress.done);
                const latestMsg = typeof task.latestEvent?.message === 'string' ? task.latestEvent.message : undefined;
                if (latestMsg) setLoadMessage(latestMsg);
                else if (task.progress?.message) setLoadMessage(task.progress.message);
            });
            if (!controller.signal.aborted) {
                setLoadMessage(`Loaded in ${(res.loaded_ms / 1000).toFixed(2)}s`);
                toast.success(`Loaded ${model.id} in ${(res.loaded_ms / 1000).toFixed(2)}s`);
            }
        } catch (err) {
            if (!controller.signal.aborted) {
                const msg = errorMessage(err);
                setLoadMessage(msg);
                toast.error(msg);
            }
        } finally {
            if (loadAbort.current === controller) {
                loadAbort.current = null;
                setLoadingModel(false);
            }
        }
    };

    const meta = model.metadata || {};
    const format = (model.format_type || 'gguf').toUpperCase();
    // Only values the Engine reported; anything missing or "Unknown" is shown as "?", never a guess.
    const known = (value?: string | null) => {
        const text = String(value ?? '').trim();
        return text && text.toLowerCase() !== 'unknown' && text.toLowerCase() !== 'n/a' ? text : '?';
    };
    const quant = known(meta.quantization);
    const bitDepth = known(meta.bit_depth);
    const params = known(meta.parameters);
    const tasks = Array.isArray(model.supported_tasks) ? model.supported_tasks : [];

    let contextLabel = 'Context Window';
    const context = known(meta.context_window);

    if (model.category === 'audio' || tasks.includes('speech_to_text')) {
        contextLabel = 'Audio Window';
    } else if (model.category === 'vision') {
        contextLabel = 'Vision Window';
    }

    const hfRepo = model.huggingface_repo;

    return (
        <div className="w-full mt-sm p-3.5 bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] rounded-[var(--radius-lg)] space-y-2.5 transition-all">
            {/* Top row: Format badge, model ID, HuggingFace icon, and Inspect Files & Header Button */}
            <div className="flex items-center justify-between pb-sm border-b border-[var(--border-color)]/50">
                <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-2xs font-mono font-bold uppercase tracking-wider px-sm py-0.5 rounded-[var(--radius-md)] border bg-[var(--bg-tertiary)] text-[var(--text-primary)] border-[var(--border-color)]">
                        {format}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                        {model.id}
                    </span>
                    {hfRepo && (
                        <a
                            href={`https://huggingface.co/${hfRepo}`}
                            target="_blank"
                            rel="noreferrer"
                            title={`View on HuggingFace Hub (${hfRepo})`}
                            className="inline-flex items-center justify-center w-6 h-6 rounded-sm bg-[var(--status-warning)]/15 border border-[var(--status-warning)]/30 text-[var(--status-warning)] text-sm hover:scale-110 transition-transform"
                        >
                            🤗
                        </a>
                    )}
                </div>

                <div className="flex items-center gap-sm shrink-0">
                    {canLoad && (
                        <Button variant="bare"
                            type="button"
                            disabled={loadingModel}
                            onClick={(e) => {
                                e.stopPropagation();
                                void handleLoadModel();
                            }}
                            className="flex items-center gap-1.5 px-md py-xs bg-[var(--status-success)]/10 hover:bg-[var(--status-success)]/20 border border-[var(--status-success)]/30 rounded-[var(--radius-md)] text-sm font-semibold text-[var(--text-primary)] transition-all cursor-pointer shadow-[var(--shadow-sm)] disabled:opacity-disabled disabled:cursor-not-allowed"
                        >
                            {loadingModel ? <Loader2 size={12} className="animate-spin text-[var(--status-success)]" /> : <Play size={12} className="text-[var(--status-success)]" />}
                            <span>{loadingModel ? (loadPercent !== undefined ? `Loading ${loadPercent}%` : 'Loading…') : 'Load Model'}</span>
                        </Button>
                    )}
                    <Button variant="bare"
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onInspect();
                        }}
                        className="flex items-center gap-1.5 px-md py-xs bg-[var(--accent-color)]/10 hover:bg-[var(--accent-color)]/20 border border-[var(--accent-color)]/30 rounded-[var(--radius-md)] text-sm font-semibold text-[var(--accent-color)] transition-all cursor-pointer shadow-[var(--shadow-sm)] shrink-0"
                    >
                        <span>🔍 Inspect Files & Header</span>
                    </Button>
                </div>
            </div>
            {(loadingModel || loadMessage) && canLoad && (
                <div className="space-y-xs">
                    {loadMessage && <p className="text-xs font-mono text-[var(--text-secondary)] truncate">{loadMessage}</p>}
                    {loadingModel && loadPercent !== undefined && (
                        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                            <div className="h-full rounded-full bg-[var(--status-success)] transition-[width] duration-normal" style={{ width: `${Math.max(0, Math.min(100, loadPercent))}%` }} />
                        </div>
                    )}
                </div>
            )}

            {/* 4-Column Metrics Grid */}
            <div className="grid grid-cols-4 gap-sm text-left">
                <div className="bg-[var(--bg-primary)]/40 border border-[var(--border-color)]/40 p-sm rounded-[var(--radius-lg)]">
                    <div className="text-2xs text-[var(--text-muted)] font-medium">Parameters</div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] font-mono truncate">{params}</div>
                </div>
                <div className="bg-[var(--bg-primary)]/40 border border-[var(--border-color)]/40 p-sm rounded-[var(--radius-lg)]">
                    <div className="text-2xs text-[var(--text-muted)] font-medium">Bit Precision</div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] font-mono truncate">{bitDepth}</div>
                </div>
                <div className="bg-[var(--bg-primary)]/40 border border-[var(--border-color)]/40 p-sm rounded-[var(--radius-lg)]">
                    <div className="text-2xs text-[var(--text-muted)] font-medium">{contextLabel}</div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] font-mono truncate">{context}</div>
                </div>
                <div className="bg-[var(--bg-primary)]/40 border border-[var(--border-color)]/40 p-sm rounded-[var(--radius-lg)]">
                    <div className="text-2xs text-[var(--text-muted)] font-medium">Quantization</div>
                    <div className="text-sm font-semibold text-[var(--text-primary)] font-mono truncate">{quant}</div>
                </div>
            </div>

            {/* Supported Tasks Pills */}
            {tasks.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    <span className="text-2xs text-[var(--text-muted)] font-medium mr-xs">Supported Tasks:</span>
                    {tasks.map((task) => (
                        <span
                            key={task}
                            className="text-2xs font-mono px-sm py-0.5 bg-[var(--bg-tertiary)]/70 text-[var(--text-secondary)] border border-[var(--border-color)]/60 rounded-[var(--radius-md)]"
                        >
                            {task}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}
