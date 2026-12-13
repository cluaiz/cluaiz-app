import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Copy, Dna, Download, FileCode, FileText, History, MessageSquare, RefreshCw, Search, X, Zap } from '../../../packages/sdk/src/icons/animated/named';
import { InstalledModelDetail } from '../../store/engine/useEngineStore';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { modelsApi } from '../../api';
import { errorMessage } from '../../api/client/errors';
import { Input } from '@cluaiz/ui/input';
import { Button } from '@cluaiz/ui/button';
import { LoadHistoryPanel } from './LoadHistoryPanel';

interface ModelInspectorModalProps {
    isOpen: boolean;
    model: InstalledModelDetail | null;
    onClose: () => void;
}

const LINE_HEIGHT = 22;
const BUFFER = 30;
type ReadTab = 'raw_header' | 'manifest' | 'dna';
const isReadTab = (tab: string): tab is ReadTab => tab === 'raw_header' || tab === 'manifest' || tab === 'dna';

function VirtualCodeViewer({ code, searchQuery }: { code: string; searchQuery: string }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [scrollTop, setScrollTop] = useState(0);
    const [viewportHeight, setViewportHeight] = useState(600);

    const lines = useMemo(() => code.split('\n'), [code]);
    const totalLines = lines.length;
    const totalHeight = totalLines * LINE_HEIGHT;

    useEffect(() => {
        if (!containerRef.current) return;
        const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
                setViewportHeight(entry.contentRect.height);
            }
        });
        ro.observe(containerRef.current);
        return () => ro.disconnect();
    }, []);

    const startIndex = Math.max(0, Math.floor(scrollTop / LINE_HEIGHT) - BUFFER);
    const endIndex = Math.min(totalLines, Math.ceil((scrollTop + viewportHeight) / LINE_HEIGHT) + BUFFER);
    const visibleLines = lines.slice(startIndex, endIndex);

    const topSpacer = startIndex * LINE_HEIGHT;
    const lowerSearch = searchQuery.trim().toLowerCase();

    return (
        <div
            ref={containerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            className="flex-1 overflow-auto bg-[var(--bg-primary)] font-mono text-sm leading-relaxed select-text relative custom-scrollbar"
        >
            <div style={{ height: `${totalHeight}px`, width: '100%', position: 'relative' }}>
                <div style={{ transform: `translateY(${topSpacer}px)`, width: '100%' }}>
                    {visibleLines.map((line, offset) => {
                        const lineIdx = startIndex + offset;
                        const isMatch = lowerSearch && line.toLowerCase().includes(lowerSearch);
                        return (
                            <div
                                key={lineIdx}
                                style={{ height: `${LINE_HEIGHT}px` }}
                                className={`flex items-center px-lg hover:bg-[var(--bg-secondary)]/50 transition-colors ${
                                    isMatch ? 'bg-[var(--accent-color)]/20 border-l-2 border-[var(--accent-color)] font-semibold' : ''
                                }`}
                            >
                                <span className="select-none pr-lg text-right text-[var(--text-muted)] text-xs w-12 shrink-0 font-mono">
                                    {lineIdx + 1}
                                </span>
                                <span className="whitespace-pre text-[var(--text-primary)] font-mono truncate">
                                    {line}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export function ModelInspectorModal({ isOpen, model, onClose }: ModelInspectorModalProps) {
    const [activeTab, setActiveTab] = useState<string>('probe');
    const [readData, setReadData] = useState<Partial<Record<ReadTab, string>>>({});
    const [readError, setReadError] = useState<string | null>(null);
    const activeRead = useRef<AbortController | null>(null);
    const scope = useRef(0);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');

    const { getBaseUrl, protocol } = useConnectionStore();
    const connectionKey = protocol + ':' + getBaseUrl();

    useEffect(() => {
        scope.current++;
        activeRead.current?.abort();
        activeRead.current = null;
        setIsLoading(false);
        setReadData({});
        setReadError(null);
        if (isOpen && model) {
            setActiveTab('probe');
            setSearchQuery('');
        }
        return () => { scope.current++; activeRead.current?.abort(); activeRead.current = null; };
    }, [isOpen, model, connectionKey]);

    if (!isOpen || !model) return null;

    const primaryFile = model.files?.find((f) => f.is_primary)?.name || model.files?.[0]?.name || model.id;
    const hasChatTemplate = Boolean(model.metadata?.chat_template && model.metadata.chat_template.trim() !== '');
    const canInspectHeader = model.format_type?.toLowerCase() === 'gguf';

    // Registry metadata is distinct from the optional raw GGUF probe.
    const probedData = {
        model_id: model.id,
        architecture: model.metadata?.architecture || 'unknown',
        supported_tasks: model.supported_tasks || [],
        format: model.format_type?.toUpperCase() ?? null,
        quantization: model.metadata?.quantization || 'N/A',
        bit_precision: model.metadata?.bit_depth || 'N/A',
        parameters: model.metadata?.parameters || 'Unknown',
        context_window: model.metadata?.context_window || 'N/A',
        chat_template_available: hasChatTemplate,
        storage_path: model.local_dir || '',
        files: model.files || [],
        source: 'installed_registry'
    };

    const fetchTab = async (tab: ReadTab) => {
        activeRead.current?.abort();
        const controller = new AbortController(), started = scope.current;
        activeRead.current = controller;
        const current = () => started === scope.current && activeRead.current === controller && !controller.signal.aborted;
        setIsLoading(true);
        setReadError(null);
        try {
            let value: string;
            if (tab === 'raw_header') {
                value = JSON.stringify(await modelsApi.inspectHeader(model.id, undefined, controller.signal), null, 2);
            } else {
                const data = await modelsApi.readMetadata(model.id, tab, controller.signal);
                value = data.content;
                try { value = JSON.stringify(JSON.parse(value), null, 2); } catch { /* Preserve actual text, including empty files. */ }
            }
            if (current()) setReadData(previous => ({...previous, [tab]: value}));
        } catch (error) {
            if (current()) setReadError(`// ${errorMessage(error)}`);
        } finally {
            if (current()) { setIsLoading(false); activeRead.current = null; }
        }
    };

    const handleTabSwitch = (tab: string) => {
        activeRead.current?.abort();
        activeRead.current = null;
        setIsLoading(false);
        setReadError(null);
        setActiveTab(tab);
        if (isReadTab(tab) && readData[tab] === undefined) void fetchTab(tab);
    };

    // Current Code String based on active tab
    const getCurrentCode = () => {
        if (isReadTab(activeTab) && readError) return readError;
        switch (activeTab) {
            case 'probe':
                return JSON.stringify(probedData, null, 2);
            case 'raw_header':
                return readData.raw_header ?? '// Click Reload to fetch raw GGUF header...';
            case 'template':
                return model.metadata?.chat_template || '// No chat template specified for this model.';
            case 'manifest':
                return readData.manifest ?? '// Loading model manifest...';
            case 'dna':
                return readData.dna ?? '// Loading structural DNA...';
            default:
                return '';
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(getCurrentCode());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleExport = () => {
        const code = getCurrentCode();
        const blob = new Blob([code], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${model.id}_${activeTab}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Filter code lines if search query is provided
    const rawCode = getCurrentCode();
    const codeLines = rawCode.split('\n');

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-dropdown flex items-center justify-center p-lg">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/80 backdrop-blur-md"
                    onClick={onClose}
                />

                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 15 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 15 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                    className="relative bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden shadow-[var(--shadow-overlay)] z-sticky"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-xl py-lg border-b border-[var(--border-color)] bg-[var(--bg-primary)]/50">
                        <div className="flex items-center gap-md">
                            <span className="font-mono text-base font-bold text-[var(--text-primary)]">
                                {primaryFile}
                            </span>
                            <span className="text-2xs font-mono font-bold uppercase tracking-wider px-sm py-0.5 rounded-sm border bg-[var(--bg-tertiary)] text-[var(--text-primary)] border-[var(--border-color)]">
                                {model.format_type?.toUpperCase()}
                            </span>
                        </div>
                        <Button variant="bare"
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </Button>
                    </div>

                    {/* Top Tab Bar */}
                    <div className="flex items-center justify-between px-xl py-md border-b border-[var(--border-color)] bg-[var(--bg-primary)]/30 gap-lg flex-nowrap min-w-0">
                        <div className="flex items-center gap-sm overflow-x-auto scrollbar-none flex-nowrap shrink min-w-0">
                            <Button variant="bare"
                                type="button"
                                onClick={() => handleTabSwitch('probe')}
                                className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    activeTab === 'probe'
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                }`}
                            >
                                <Zap size={13} />
                                <span>Installed Metadata</span>
                            </Button>

                            <Button variant="bare"
                                type="button"
                                onClick={() => handleTabSwitch('raw_header')}
                                disabled={!canInspectHeader}
                                title={canInspectHeader ? 'Inspect raw GGUF header' : 'Raw header inspection currently requires GGUF'}
                                className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    activeTab === 'raw_header'
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                }`}
                            >
                                <FileCode size={13} />
                                <span>Inspect Raw Header</span>
                            </Button>

                            {hasChatTemplate && (
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => handleTabSwitch('template')}
                                    className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                        activeTab === 'template'
                                            ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                    }`}
                                >
                                    <MessageSquare size={13} />
                                    <span>Chat Template</span>
                                </Button>
                            )}

                            <Button variant="bare"
                                type="button"
                                onClick={() => handleTabSwitch('manifest')}
                                className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    activeTab === 'manifest'
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                }`}
                            >
                                <FileText size={13} />
                                <span>Model Manifest</span>
                            </Button>

                            <Button variant="bare"
                                type="button"
                                onClick={() => handleTabSwitch('dna')}
                                className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    activeTab === 'dna'
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                }`}
                            >
                                <Dna size={13} />
                                <span>Structural DNA</span>
                            </Button>

                            <Button variant="bare"
                                type="button"
                                onClick={() => handleTabSwitch('load_history')}
                                className={`flex items-center gap-1.5 px-md py-1.5 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                    activeTab === 'load_history'
                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                }`}
                            >
                                <History size={13} />
                                <span>Load History</span>
                            </Button>
                        </div>

                        {/* Right Actions: Reload, Copy, Export */}
                        <div className="flex items-center gap-sm shrink-0 flex-nowrap">
                            {isReadTab(activeTab) && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => { if (isReadTab(activeTab)) void fetchTab(activeTab); }}
                                    disabled={isLoading}
                                    title="Reload current data"
                                >
                                    <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
                                    <span>Reload</span>
                                </Button>
                            )}

                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleCopy}
                                title="Copy JSON"
                            >
                                {copied ? <Check size={12} className="text-[var(--status-success)]" /> : <Copy size={12} />}
                                <span>{copied ? 'Copied' : 'Copy'}</span>
                            </Button>

                            <Button
                                type="button"
                                variant="default"
                                size="sm"
                                onClick={handleExport}
                            >
                                <Download size={12} />
                                <span>Export</span>
                            </Button>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="px-xl py-sm border-b border-[var(--border-color)]/60 bg-[var(--bg-primary)]/20 flex items-center justify-between">
                        <div className="flex items-center gap-sm text-sm text-[var(--text-muted)] font-mono">
                            <span>
                                {activeTab === 'probe' && 'Hardware Probe & Binary Structure Details'}
                                {activeTab === 'raw_header' && (
                                    <>
                                        Zero-load Binary Parse — Raw{' '}
                                        <span className="px-1.5 py-0.5 rounded-sm text-2xs font-mono font-bold border bg-[var(--bg-tertiary)] text-[var(--text-primary)] border-[var(--border-color)]">
                                            {model.format_type?.toUpperCase()}
                                        </span>{' '}
                                        header read directly from local storage
                                    </>
                                )}
                                {activeTab === 'template' && 'Jinja2 Prompt Formatter template extracted from binary'}
                                {activeTab === 'manifest' && 'Local Manifest: model_manifest.json'}
                                {activeTab === 'dna' && 'Structural DNA: structural_dna.json'}
                                {activeTab === 'load_history' && 'Engine Load History (models.load_history)'}
                            </span>
                        </div>

                        {activeTab !== 'load_history' && (
                        <div className="w-64">
                            <Input
                                placeholder="Search in view..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                sizeVariant="sm"
                                leftIcon={<Search size={12} />}
                                rightElement={searchQuery ? (
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                        title="Clear search"
                                    >
                                        <X size={12} />
                                    </Button>
                                ) : undefined}
                            />
                        </div>
                        )}
                    </div>

                    {/* Code Display Area with Zero-Hang Virtualization */}
                    {activeTab === 'load_history' ? (
                        <div className="flex-1 overflow-auto p-xl bg-[var(--bg-primary)] custom-scrollbar">
                            <LoadHistoryPanel modelId={model.id} autoLoad />
                        </div>
                    ) : isLoading ? (
                        <div className="flex-1 flex flex-col items-center justify-center gap-md text-[var(--accent-color)] bg-[var(--bg-primary)]">
                            <div className="w-7 h-7 border-2 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" />
                            <span className="text-sm text-[var(--text-muted)] font-mono">Reading model data...</span>
                        </div>
                    ) : (
                        <VirtualCodeViewer code={rawCode} searchQuery={searchQuery} />
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
