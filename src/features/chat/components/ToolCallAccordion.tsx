import React, { useState } from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { formatDuration } from '../hooks/useChatTelemetry';
const { Terminal, Check, Loader2, ChevronDown } = AnimatedIcons;

export interface ToolCallData {
    id: string;
    name: string;
    category?: string;
    arguments?: string;
    result?: string;
    logs?: string[];
    latencyMs?: number;
    status: 'running' | 'completed' | 'failed';
    iconSvg?: string;
}

interface ToolCallAccordionProps {
    toolCall: ToolCallData;
}

export const ToolCallAccordion: React.FC<ToolCallAccordionProps> = ({ toolCall }) => {
    const isRunning = toolCall.status === 'running';
    const [isOpen, setIsOpen] = useState(isRunning);
    const userInteractedRef = React.useRef(false);

    // Lifecycle: auto-open while executing; auto-close when completed unless user interacted!
    React.useEffect(() => {
        if (toolCall.status === 'running') {
            setIsOpen(true);
            userInteractedRef.current = false;
        } else if (toolCall.status === 'completed') {
            if (!userInteractedRef.current) {
                setIsOpen(false);
            }
        }
    }, [toolCall.status]);

    // Tool icons use the text colour only: light on dark themes, dark on light ones (owner, 2026-11-29: no
    // per-category colours, which ignored the theme)
    const categoryColor = 'text-[var(--text-primary)]';

    const renderIcon = () => {
        if (toolCall.iconSvg) {
            // The tool's own icon used as a mask, so it is drawn in the text colour on every theme
            // (as an <img> it kept the colour written in the file, often white, and vanished on light themes)
            const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(toolCall.iconSvg)}")`;
            return (
                <span
                    role="img"
                    aria-label={toolCall.name}
                    className={`w-4 h-4 flex-shrink-0 bg-current ${categoryColor}`}
                    style={{ WebkitMaskImage: url, maskImage: url, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }}
                />
            );
        }
        return <Terminal className={`w-4 h-4 ${categoryColor} flex-shrink-0`} />;
    };

    return (
        <div className="w-full my-1 select-none font-mono text-left" style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14.5px) * 0.88)' }}>
            <button
                type="button"
                onClick={() => {
                    userInteractedRef.current = true;
                    setIsOpen(prev => !prev);
                }}
                className="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors py-1 cursor-pointer group/tool"
                style={{ fontSize: 'inherit' }}
            >
                {renderIcon()}
                <span className="font-semibold text-[var(--text-primary)] group-hover/tool:text-[var(--text-primary)]">{toolCall.name}</span>
                {toolCall.category && toolCall.category !== 'function' && (
                    <span className="text-[var(--text-muted)] opacity-80" style={{ fontSize: '0.85em' }}>
                        ({toolCall.category})
                    </span>
                )}
                {toolCall.status === 'running' ? (
                    <span className="inline-flex items-center gap-1 text-[var(--accent-color)] animate-pulse ml-1" style={{ fontSize: '0.85em' }}>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Running...</span>
                    </span>
                ) : toolCall.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-[var(--text-muted)] ml-1" style={{ fontSize: '0.85em' }}>
                        <Check className="w-3 h-3" />
                        {toolCall.latencyMs ? <span>{formatDuration(toolCall.latencyMs)}</span> : null}
                    </span>
                ) : (
                    <span className="text-rose-500 ml-1" style={{ fontSize: '0.85em' }}>Failed</span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover/tool:text-[var(--text-primary)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Live running execution indicator */}
            {toolCall.status === 'running' && (
                <div className="border-l-2 border-[var(--accent-color)]/40 pl-3.5 my-1.5 py-1 font-mono text-[var(--accent-color)] flex items-center gap-2 animate-pulse" style={{ fontSize: '0.9em' }}>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-color)]" />
                    <span>Executing {toolCall.name}...</span>
                </div>
            )}

            {isOpen && (
                <div className="border-l-2 border-[var(--border-color)] pl-3.5 my-2 flex flex-col gap-2 font-mono select-text" style={{ fontSize: 'inherit' }}>
                    {/* Request Arguments */}
                    {toolCall.arguments && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1" style={{ fontSize: '0.8em' }}>
                                Arguments
                            </div>
                            <pre className="bg-[var(--bg-primary)] p-2 rounded border border-[var(--border-color)] text-[var(--text-primary)] max-h-40 overflow-y-auto whitespace-pre-wrap" style={{ fontSize: '0.9em' }}>
                                {toolCall.arguments}
                            </pre>
                        </div>
                    )}

                    {/* Execution Trace Logs */}
                    {toolCall.logs && toolCall.logs.length > 0 && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1" style={{ fontSize: '0.8em' }}>
                                Trace
                            </div>
                            <div className="bg-[var(--bg-primary)] p-2 rounded border border-[var(--border-color)] text-[var(--text-secondary)] font-mono flex flex-col gap-0.5 max-h-32 overflow-y-auto" style={{ fontSize: '0.9em' }}>
                                {toolCall.logs.map((log, i) => (
                                    <div key={i}>{log}</div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Output Result */}
                    {toolCall.result && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1" style={{ fontSize: '0.8em' }}>
                                Result
                            </div>
                            <pre className="bg-[var(--bg-primary)] p-2 rounded border border-[var(--border-color)] text-[var(--text-primary)] max-h-48 overflow-y-auto whitespace-pre-wrap" style={{ fontSize: '0.9em' }}>
                                {toolCall.result}
                            </pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
