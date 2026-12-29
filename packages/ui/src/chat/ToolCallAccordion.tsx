import React, { useState } from 'react';
import { Terminal, Check, Loader2, ChevronDown } from '../icon/lucide';
import { formatDuration } from './formatters';
import { Button } from '../button';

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
    /** Words shown in place of `name` */
    title?: string;
    /** A button beside the row that leads to what the call worked on */
    link?: { label: string; onOpen: () => void };
    /** What the call made, always in sight under the row */
    card?: React.ReactNode;
}

export interface ToolCallAccordionProps {
    toolCall: ToolCallData;
}

function terminalResult(result?: string) {
    if (!result) return null;
    try {
        const output = JSON.parse(result);
        if (!output || !Number.isInteger(output.exit_code) ||
            (typeof output.stdout !== 'string' && typeof output.stderr !== 'string')) return null;
        return {
            command: typeof output.command === 'string' ? output.command : undefined,
            exitCode: output.exit_code as number,
            stdout: typeof output.stdout === 'string' ? output.stdout : '',
            stderr: typeof output.stderr === 'string' ? output.stderr : '',
        };
    } catch {
        return null;
    }
}

export const ToolCallAccordion: React.FC<ToolCallAccordionProps> = ({ toolCall }) => {
    const isRunning = toolCall.status === 'running';
    const terminal = React.useMemo(() => terminalResult(toolCall.result), [toolCall.result]);
    const hasTerminalOutput = terminal !== null;
    const [isOpen, setIsOpen] = useState(isRunning);
    const userInteractedRef = React.useRef(false);

    // Lifecycle: auto-open while executing; auto-close when completed unless user interacted!
    React.useEffect(() => {
        if (toolCall.status === 'running') {
            setIsOpen(true);
            userInteractedRef.current = false;
        } else if (toolCall.status === 'completed' && !hasTerminalOutput) {
            if (!userInteractedRef.current) {
                setIsOpen(false);
            }
        }
    }, [toolCall.status, hasTerminalOutput]);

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
        <div className="w-full my-xs select-none font-mono text-left" style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14.5px) * 0.88)' }}>
            <div className="flex flex-wrap items-center gap-x-md">
            <Button variant="bare"
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                    userInteractedRef.current = true;
                    setIsOpen(prev => !prev);
                }}
                className="inline-flex items-center gap-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors py-xs cursor-pointer group/tool"
                style={{ fontSize: 'inherit' }}
            >
                {renderIcon()}
                <span className="font-semibold text-[var(--text-primary)] group-hover/tool:text-[var(--text-primary)] min-w-0 break-words text-left">{toolCall.title ?? toolCall.name}</span>
                {toolCall.category && toolCall.category !== 'function' && (
                    <span className="text-[var(--text-muted)] opacity-80" style={{ fontSize: '0.85em' }}>
                        ({toolCall.category})
                    </span>
                )}
                {toolCall.status === 'running' ? (
                    <span className="inline-flex items-center gap-xs text-[var(--accent-color)] animate-pulse ml-xs" style={{ fontSize: '0.85em' }}>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Running...</span>
                    </span>
                ) : toolCall.status === 'completed' ? (
                    <span className="inline-flex items-center gap-xs text-[var(--text-muted)] ml-xs" style={{ fontSize: '0.85em' }}>
                        <Check className="w-3 h-3" />
                        {toolCall.latencyMs ? <span>{formatDuration(toolCall.latencyMs)}</span> : null}
                    </span>
                ) : (
                    <span className="text-[var(--status-error)] ml-xs" style={{ fontSize: '0.85em' }}>Failed</span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover/tool:text-[var(--text-primary)] transition-transform duration-normal ${isOpen ? 'rotate-180' : ''}`} />
            </Button>
            {toolCall.link && <Button variant="bare" type="button" onClick={toolCall.link.onOpen} className="py-xs font-sans text-[var(--accent-color)] underline-offset-2 hover:underline cursor-pointer" style={{ fontSize: 'inherit' }}>{toolCall.link.label}</Button>}
            </div>

            {toolCall.card && <div className="my-sm w-full max-w-xl font-sans select-text">{toolCall.card}</div>}

            {/* Live running execution indicator */}
            {toolCall.status === 'running' && (
                <div className=" pl-3.5 my-1.5 py-xs font-mono text-[var(--accent-color)] flex items-center gap-sm animate-pulse" style={{ fontSize: '0.9em' }}>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-color)]" />
                    <span>Executing {toolCall.title ?? toolCall.name}...</span>
                </div>
            )}

            {isOpen && (
                <div className=" pl-3.5 my-sm flex flex-col gap-sm font-mono select-text" style={{ fontSize: 'inherit' }}>
                    {terminal && (
                        <section aria-label="Terminal output" dir="ltr" className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-primary)]">
                            <header className="flex items-center justify-between gap-md bg-[var(--bg-secondary)] px-md py-sm">
                                <span className="inline-flex items-center gap-sm"><Terminal className="h-4 w-4" /> Terminal</span>
                                <span className={terminal.exitCode === 0 ? 'text-[var(--text-muted)]' : 'text-[var(--status-error)]'}>Exit {terminal.exitCode}</span>
                            </header>
                            <div className="max-h-64 overflow-auto p-md">
                                {terminal.command && <pre className="mb-sm whitespace-pre-wrap break-words text-[var(--accent-color)]">{terminal.command}</pre>}
                                {terminal.stdout && <pre aria-label="Standard output" className="whitespace-pre text-[var(--text-primary)]">{terminal.stdout}</pre>}
                                {terminal.stderr && <pre aria-label="Standard error" className="whitespace-pre text-[var(--status-error)]">{terminal.stderr}</pre>}
                                {!terminal.stdout && !terminal.stderr && <p className="text-[var(--text-muted)]">No output</p>}
                            </div>
                        </section>
                    )}
                    {/* Request Arguments */}
                    {toolCall.arguments && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-xs" style={{ fontSize: '0.8em' }}>
                                Arguments
                            </div>
                            <pre className="bg-[var(--bg-primary)] p-sm rounded-[var(--radius-sm)] text-[var(--text-primary)] max-h-40 overflow-y-auto whitespace-pre-wrap" style={{ fontSize: '0.9em' }}>
                                {toolCall.arguments}
                            </pre>
                        </div>
                    )}

                    {/* Execution Trace Logs */}
                    {toolCall.logs && toolCall.logs.length > 0 && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-xs" style={{ fontSize: '0.8em' }}>
                                Trace
                            </div>
                            <div className="bg-[var(--bg-primary)] p-sm rounded-[var(--radius-sm)] text-[var(--text-secondary)] font-mono flex flex-col gap-0.5 max-h-32 overflow-y-auto" style={{ fontSize: '0.9em' }}>
                                {toolCall.logs.map((log, i) => (
                                    <div key={i}>{log}</div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Output Result */}
                    {toolCall.result && !terminal && (
                        <div>
                            <div className="font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-xs" style={{ fontSize: '0.8em' }}>
                                Result
                            </div>
                            <pre className="bg-[var(--bg-primary)] p-sm rounded-sm text-[var(--text-primary)] max-h-48 overflow-y-auto whitespace-pre-wrap" style={{ fontSize: '0.9em' }}>
                                {toolCall.result}
                            </pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
