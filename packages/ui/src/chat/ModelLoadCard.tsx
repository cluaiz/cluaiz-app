import { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown } from '../icon';
import { Button } from '../button';

/** One Engine model-load progress event (CEP `load` event). */
export interface ChatModelLoadStep {
    kind?: string; model?: string; step?: string; percent?: number; placement?: string;
    n_gpu_layers?: number; n_cpu_moe?: number; n_ctx?: number;
    vram_planned_gb?: number; vram_taken_gb?: number; ms?: number; detail?: string; message?: string;
}

/** The Engine's load report: where the layers, experts and KV cache went. */
export interface ChatModelLoadPlan {
    model_id?: string; placement_label?: string; n_ctx?: number; n_gpu_layers?: number; total_layers?: number;
    gpu_blocks?: number; ram_blocks?: number; n_cpu_moe?: number; offload_kqv?: boolean; cache_type?: string;
    vram_planned_gb?: number; ram_planned_gb?: number; disk_stream_gb?: number; model_load_ms?: number; planner?: string;
    settings?: { n_batch?: number; n_ubatch?: number; n_threads?: number; flash_attn?: string };
}

/** A model load shown at the top of an answer. */
export interface ChatModelLoad {
    status: 'loading' | 'loaded' | 'failed' | 'interrupted';
    model?: string;
    loadMs?: number;
    steps: ChatModelLoadStep[];
    plan?: ChatModelLoadPlan;
}

/** Facts about the installed model, for the "Model and context" line. */
export interface ChatInstalledModelFacts {
    format_type?: string | null;
    metadata?: { quantization?: string | null; context_window?: string | number | null; architecture?: string | null; parameters?: string | number | null } | null;
    files?: { is_primary?: boolean; size_bytes: number }[] | null;
}

export interface ModelLoadCardProps {
    modelLoad?: ChatModelLoad;
    /** The installed model the load used (the App reads it from its model list). */
    installed?: ChatInstalledModelFacts;
}

function formatDuration(ms?: number) {
    if (ms === undefined || !Number.isFinite(ms) || ms <= 0) return '';
    return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)} ms`;
}

function formatMemory(gb: number) {
    return `${gb > 0 && gb < 0.01 ? '<0.01' : gb.toFixed(2)} GB`;
}

function LoadActivity({ steps }: Pick<ChatModelLoad, 'steps'>) {
    if (!steps.length) return null;
    return (
        <ol aria-label="Model load activity" className="ml-lg list-decimal space-y-0.5 pl-xs text-[var(--text-secondary)] marker:text-[var(--text-muted)]">
            {steps.map((step, index) => (
                <li key={index}>
                    {step.message || step.detail || [step.step || step.kind, step.percent !== undefined ? `${step.percent}%` : null].filter(Boolean).join(' ')}
                    {step.kind === 'started' && step.vram_planned_gb !== undefined && ` · ${formatMemory(step.vram_planned_gb)} VRAM planned`}
                </li>
            ))}
        </ol>
    );
}

/** "Model loaded in 2.1s · GPU": the load line of an answer, opening to model, context, placement and load activity. */
export function ModelLoadCard({ modelLoad, installed }: ModelLoadCardProps) {
    const [expanded, setExpanded] = useState<boolean | null>(null);
    const modelId = modelLoad?.plan?.model_id ?? modelLoad?.model ?? modelLoad?.steps.find(step => step.model)?.model;
    if (!modelLoad || (!modelLoad.steps.length && !modelLoad.plan)) return null;

    const { status, steps, plan } = modelLoad;
    if (status === 'loading') return <div className="my-sm"><LoadActivity steps={steps} /></div>;

    const newestFirst = [...steps].reverse();
    const loaded = newestFirst.find(step => step.kind === 'loaded');
    const placed = loaded ?? newestFirst.find(step => step.kind === 'started' || step.kind === 'retry');
    const model = modelId ?? placed?.model;
    const duration = formatDuration(modelLoad.loadMs ?? plan?.model_load_ms ?? loaded?.ms);
    const context = plan?.n_ctx ?? placed?.n_ctx;
    const layers = plan?.total_layers;
    const gpuLayers = plan?.n_gpu_layers ?? placed?.n_gpu_layers;
    // llama.cpp counts the output head in n_gpu_layers; the Engine's block split excludes it.
    const gpuBlocks = plan?.gpu_blocks ?? (layers !== undefined && gpuLayers !== undefined
        ? gpuLayers < 0 ? layers : Math.min(layers, Math.max(0, gpuLayers - 1))
        : undefined);
    const ramBlocks = plan?.ram_blocks ?? (layers !== undefined && gpuBlocks !== undefined ? Math.max(0, layers - gpuBlocks) : undefined);
    const experts = plan?.n_cpu_moe ?? placed?.n_cpu_moe;
    const vram = loaded?.vram_taken_gb;
    const plannedVram = plan?.vram_planned_gb ?? placed?.vram_planned_gb;
    const plannedRam = plan?.ram_planned_gb;
    const disk = plan?.disk_stream_gb;
    const hasExpertsInRam = experts !== undefined && experts > 0;
    const hasDiskStreaming = disk !== undefined && disk > 0;
    const hasGpu = (gpuBlocks ?? 0) > 0 || (gpuLayers ?? 0) !== 0 || (vram ?? plannedVram ?? 0) > 0;
    const hasRam = (ramBlocks ?? 0) > 0 || hasExpertsInRam || (plannedRam ?? 0) > 0;
    const placement = plan?.placement_label
        ?? (hasDiskStreaming ? 'SSD streaming' : hasGpu && hasRam ? 'GPU + RAM' : hasGpu ? 'GPU' : hasRam ? 'CPU + RAM' : undefined);

    const gpuDetail = [
        gpuBlocks !== undefined && gpuBlocks > 0
            ? `${gpuBlocks}${plan?.total_layers ? `/${plan.total_layers}` : ''} ${hasExpertsInRam ? 'attention layers' : 'model layers'}`
            : undefined,
        vram !== undefined ? `${formatMemory(vram)} measured` : undefined,
        plannedVram !== undefined && plannedVram !== vram ? `${formatMemory(plannedVram)} planned` : undefined,
    ].filter(Boolean).join(' · ');
    const ramDetail = [
        ramBlocks !== undefined && ramBlocks > 0 ? `${ramBlocks} full layers` : undefined,
        hasExpertsInRam ? `Experts from ${experts} layers` : undefined,
        plannedRam !== undefined && plannedRam > 0 ? `${formatMemory(plannedRam)} planned`
            : hasExpertsInRam ? 'Expert memory unavailable' : undefined,
    ].filter(Boolean).join(' · ');
    const metadata = installed?.metadata;
    const files = installed?.files?.filter(file => file.is_primary);
    const sizeBytes = files?.reduce((bytes, file) => bytes + (file.size_bytes > 0 ? file.size_bytes : 0), 0);
    const format = installed?.format_type || model?.match(/(?:^|[-.])(gguf|onnx)(?:[-.]|$)/i)?.[1];
    const quantization = metadata?.quantization || model?.match(/(?:^|[-_])(Q\d+_[A-Z0-9]+(?:_[A-Z0-9]+)*|BF16|F16)(?:[-.]|$)/i)?.[1];
    const nativeContext = Number(metadata?.context_window);
    const modelFacts = [
        format?.toUpperCase(),
        quantization && quantization.toUpperCase(),
        sizeBytes ? `${formatMemory(sizeBytes / 1e9)} weight file` : undefined,
        metadata?.architecture,
        metadata?.parameters ? `${metadata.parameters} parameters` : undefined,
        layers ? `${layers} layers` : undefined,
    ].filter(Boolean).join(' · ');
    const contextFacts = [
        context ? `${context.toLocaleString()} active tokens` : undefined,
        nativeContext > 0 && nativeContext !== context ? `${nativeContext.toLocaleString()} native limit` : undefined,
    ].filter(Boolean).join(' · ');
    const runtimeFacts = [
        plan?.cache_type ? `KV ${plan.cache_type}${plan.offload_kqv === undefined ? '' : plan.offload_kqv ? ' on GPU' : ' in RAM'}` : undefined,
        plan?.settings?.flash_attn ? `Flash attention ${plan.settings.flash_attn}` : undefined,
        plan?.settings?.n_threads ? `${plan.settings.n_threads} threads` : undefined,
        plan?.settings?.n_batch ? `Batch ${plan.settings.n_batch}${plan.settings.n_ubatch ? ` / ${plan.settings.n_ubatch} microbatch` : ''}` : undefined,
    ].filter(Boolean).join(' · ');

    const failed = status === 'failed';
    const interrupted = status === 'interrupted';
    const open = expanded ?? failed;
    const title = failed ? 'Model load failed' : interrupted ? 'Model load interrupted'
        : duration ? `Model loaded in ${duration}` : 'Model loaded';

    return (
        <div className="my-xs w-full select-text text-left text-sm">
            <Button variant="bare" type="button" aria-expanded={open} onClick={() => setExpanded(!open)}
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 py-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                {failed || interrupted
                    ? <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--status-error)]" />
                    : <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-color)]" />}
                <span>{title}{status === 'loaded' && placement ? ` · ${placement}` : ''}</span>
                <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </Button>
            {open && (
                <div className="mt-xs space-y-2.5 rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/40 px-md py-2.5">
                    {(model || modelFacts || contextFacts) && (
                        <section aria-label="Model and context" className="space-y-0.5">
                            {model && <p className="break-all font-semibold text-[var(--text-primary)]">{model}</p>}
                            {modelFacts && <p className="text-[var(--text-secondary)]">{modelFacts}</p>}
                            {contextFacts && <p className="text-[var(--text-secondary)]">Context · {contextFacts}</p>}
                        </section>
                    )}
                    {((hasGpu && gpuDetail) || ramDetail || hasDiskStreaming || runtimeFacts || plan?.planner) && (
                        <section aria-label="Placement" className="space-y-xs border-t border-[var(--border-color)] pt-sm">
                            <p className="font-semibold text-[var(--text-primary)]">Placement{placement ? ` · ${placement}` : ''}</p>
                            <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-md gap-y-0.5 text-[var(--text-secondary)]">
                            {hasGpu && gpuDetail && <><dt className="font-medium text-[var(--accent-color)]">GPU / VRAM</dt><dd>{gpuDetail}</dd></>}
                            {ramDetail && <><dt className="font-medium text-sky-400">RAM</dt><dd>{ramDetail}</dd></>}
                            {hasDiskStreaming && <><dt className="font-medium text-[var(--text-muted)]">SSD</dt><dd>{formatMemory(disk)} planned for streaming</dd></>}
                            </dl>
                            {runtimeFacts && <p className="text-[var(--text-muted)]">{runtimeFacts}</p>}
                            {plan?.planner && <details className="text-[var(--text-secondary)]">
                                <summary className="cursor-pointer">Plan notes</summary>
                                <p className="mt-xs whitespace-pre-wrap break-words">{plan.planner}</p>
                            </details>}
                        </section>
                    )}
                    {steps.length > 0 && <section className="space-y-xs border-t border-[var(--border-color)] pt-sm">
                        <p className="font-semibold text-[var(--text-primary)]">Load activity</p>
                        <LoadActivity steps={steps} />
                    </section>}
                </div>
            )}
        </div>
    );
}
