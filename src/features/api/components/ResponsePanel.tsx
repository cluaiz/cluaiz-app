import React, { useState } from 'react';
import { useApiStore } from '../../../store/api/useApiStore';
import { AudioVisualizer } from './AudioVisualizer';
import { ResponsePreview } from './ResponsePreview';
import { CodeEditor } from '@cluaiz/ui/code';
import { EditorContextMenu } from '../../workspace/components/EditorContextMenu';
import { Check, Copy, Terminal, Volume2, Clock, HardDrive, Eye, Columns2, Rows2 } from '@cluaiz/ui/icon';

/** JSON when the whole reply parses, else plain text (a half-streamed reply, SSE lines, an HTML error page) */
const responseLanguage = (body: string) => {
    const text = body.trim();
    if (!text.startsWith('{') && !text.startsWith('[')) return 'plaintext';
    try { JSON.parse(text); return 'json'; } catch { return 'plaintext'; }
};

export const ResponsePanel: React.FC = () => {
    const {
        responseBody,
        responseMetrics,
        audioData,
        audioPlayedLive,
        activeResTab,
        setActiveResTab,
        layoutOrientation,
        setLayoutOrientation
    } = useApiStore();

    const [copied, setCopied] = useState(false);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; editor?: any } | null>(null);

    const handleCopy = () => {
        navigator.clipboard.writeText(responseBody);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const getStatusStyle = (status: number) => {
        if (status >= 200 && status < 300) {
            return 'text-[var(--status-success)] bg-[var(--status-success)]/10 border-[var(--status-success)]/20';
        }
        if (status >= 400 && status < 500) {
            return 'text-[var(--status-warning)] bg-[var(--status-warning)]/10 border-[var(--status-warning)]/20';
        }
        if (status >= 500) {
            return 'text-[var(--status-error)] bg-[var(--status-error)]/10 border-[var(--status-error)]/20';
        }
        return 'text-[var(--accent-color)] bg-[var(--accent-color)]/10 border-[var(--accent-color)]/20';
    };

    return (
        <div className="flex flex-col h-full w-full bg-[var(--bg-primary)] overflow-hidden">
            {/* Header / Metrics Bar — exact same height as RequestTabs header (h-11) */}
            <div className="h-11 shrink-0 flex items-center justify-between px-md bg-[var(--bg-secondary)] border-b border-[var(--border-color)] select-none gap-sm">
                {/* Left: Title & Subtabs */}
                <div className="flex items-center gap-sm">
                    <div className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        <Terminal className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        <span>Response Output</span>
                    </div>

                    <div className="flex items-center gap-xs ml-sm bg-[var(--bg-primary)] p-0.5 rounded-[var(--radius-md)] border border-[var(--border-color)]">
                        <button
                            type="button"
                            onClick={() => setActiveResTab('json')}
                            className={`px-sm py-0.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                                activeResTab === 'json'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] font-semibold'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            JSON / Raw
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveResTab('preview')}
                            className={`flex items-center gap-xs px-sm py-0.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                                activeResTab === 'preview'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] font-semibold'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <Eye className="w-3 h-3 text-[var(--accent-color)]" />
                            <span>Preview</span>
                        </button>

                        {audioData && (
                            <button
                                type="button"
                                onClick={() => setActiveResTab('audio')}
                                className={`flex items-center gap-xs px-sm py-0.5 text-xs font-medium rounded-sm transition-colors cursor-pointer ${
                                    activeResTab === 'audio'
                                        ? 'bg-purple-500/20 text-purple-400 font-semibold'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }}`}
                            >
                                <Volume2 className="w-3 h-3" />
                                <span>Audio Synth</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Right: Metrics, Layout Controls & Actions */}
                <div className="flex items-center gap-sm text-sm font-mono">
                    {/* Layout Orientation Controls (Bottom vs Right Side-by-Side) */}
                    <div 
                        className="flex items-center gap-0.5 bg-[var(--bg-primary)] p-0.5 rounded-sm border border-[var(--border-color)]"
                        title="Toggle layout orientation (Right vs Bottom split)"
                    >
                        <button
                            type="button"
                            onClick={() => setLayoutOrientation('bottom')}
                            title="Bottom Split (Top Editor / Bottom Response)"
                            className={`p-xs rounded-sm cursor-pointer transition-colors ${
                                layoutOrientation === 'bottom'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] font-bold'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <Rows2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setLayoutOrientation('right')}
                            title="Right Split (Left Editor / Right Response Side-by-side)"
                            className={`p-xs rounded-sm cursor-pointer transition-colors ${
                                layoutOrientation === 'right'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] font-bold'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <Columns2 className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {responseMetrics && (
                        <>
                            {/* Status Code */}
                            <span
                                className={`px-sm py-0.5 rounded-sm border text-xs font-bold ${getStatusStyle(
                                    responseMetrics.status
                                )}`}
                            >
                                {responseMetrics.status ? `${responseMetrics.status} ${responseMetrics.statusText}` : responseMetrics.statusText}
                            </span>

                            {/* Latency / TTFT */}
                            <div className="flex items-center gap-xs px-sm py-0.5 rounded-sm bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-muted)] text-xs">
                                <Clock className="w-3 h-3 text-[var(--accent-color)]" />
                                <span>
                                    {responseMetrics.ttft
                                        ? `TTFT: ${responseMetrics.ttft}`
                                        : `${responseMetrics.timeMs} ms`}
                                </span>
                            </div>

                            {/* Size */}
                            <div className="flex items-center gap-xs px-sm py-0.5 rounded-sm bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-muted)] text-xs">
                                <HardDrive className="w-3 h-3 text-[var(--accent-color)]" />
                                <span>
                                    {responseMetrics.sizeBytes < 1024
                                        ? `${responseMetrics.sizeBytes} B`
                                        : `${(responseMetrics.sizeBytes / 1024).toFixed(1)} KB`}
                                </span>
                            </div>
                        </>
                    )}

                    {/* Copy Button */}
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="flex items-center gap-xs px-sm py-xs rounded-sm bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        title="Copy response body"
                    >
                        {copied ? (
                            <>
                                <Check className="w-3 h-3 text-[var(--status-success)]" />
                                <span className="text-2xs text-[var(--status-success)] font-sans">Copied</span>
                            </>
                        ) : (
                            <>
                                <Copy className="w-3 h-3" />
                                <span className="text-2xs font-sans">Copy</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Body View */}
            <div className="flex-1 overflow-hidden bg-[var(--bg-primary)]">
                {activeResTab === 'audio' && audioData ? (
                    <div className="h-full p-md overflow-auto custom-scrollbar">
                        <AudioVisualizer audioBase64={audioData} autoPlay={!audioPlayedLive} />
                    </div>
                ) : activeResTab === 'preview' ? (
                    <ResponsePreview content={responseBody} />
                ) : (
                    // The request body's editor, read only: JSON is highlighted, folds and wraps; a stream or a
                    // non-JSON reply is shown as plain text in the same editor
                    <div className="h-full p-sm min-h-0">
                        <CodeEditor value={responseBody} readOnly allowLanguageChange={false} showToolbar={false}
                            disableNativeContextMenu onContextMenu={setContextMenu}
                            language={responseLanguage(responseBody)} />
                    </div>
                )}
            </div>
            {contextMenu && (
                <EditorContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    isOpen
                    onClose={() => setContextMenu(null)}
                    editor={contextMenu.editor}
                />
            )}
        </div>
    );
};
