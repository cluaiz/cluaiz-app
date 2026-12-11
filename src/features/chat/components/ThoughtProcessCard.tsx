import React from 'react';
import { ChevronDown } from '../../../../packages/sdk/src/icons/animated/named';
import { MarkdownRenderer } from '../../../components/ui/MarkdownRenderer';
import { formatSecondsOnly } from './messageFormatters';
import { Button } from '../../../../packages/sdk/src/ui';


interface ThoughtProcessCardProps {
    thinking: string;
    isStreaming?: boolean;
    duration?: string | number;
    onSkipThinking?: () => void;
}

/** Collapsible reasoning card shown above assistant replies during or after thinking. */
export const ThoughtProcessCard: React.FC<ThoughtProcessCardProps> = ({ thinking, isStreaming = false, duration, onSkipThinking }) => {
    const [isOpen, setIsOpen] = React.useState(isStreaming);
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const userInteractedRef = React.useRef(false);
    const prevStreamingRef = React.useRef(isStreaming);

    React.useEffect(() => {
        if (isStreaming) {
            setIsOpen(true);
            userInteractedRef.current = false;
        } else if (prevStreamingRef.current && !isStreaming) {
            if (!userInteractedRef.current) {
                setIsOpen(false);
            }
        }
        prevStreamingRef.current = isStreaming;
    }, [isStreaming]);

    React.useEffect(() => {
        if (thinking && scrollRef.current && isOpen && !userInteractedRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [thinking, isOpen]);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 25;
        userInteractedRef.current = !isAtBottom;
    };

    if (!thinking) return null;

    const sec = formatSecondsOnly(duration);
    const displayDuration = sec ? `${sec}s` : '';

    return (
        <div className="w-full my-1 select-none text-left" style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14.5px) * 0.92)' }}>
            <div className="inline-flex items-center gap-2">
                <Button variant="bare"
                    type="button"
                    onClick={() => {
                        userInteractedRef.current = true;
                        setIsOpen(prev => !prev);
                    }}
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors py-1 cursor-pointer group/thought"
                    style={{ fontSize: 'inherit' }}
                >
                    {isStreaming ? (
                        <span className="font-normal flex items-center text-[var(--text-secondary)] group-hover/thought:text-[var(--text-primary)]" style={{ fontSize: 'inherit' }}>
                            <span>Thinking</span>
                            <span className="inline-flex items-baseline font-[family-name:var(--font-family)] tracking-wider ml-0.5 text-[var(--text-secondary)]" style={{ fontSize: 'inherit', fontFamily: 'var(--font-family)' }}>
                                <span className="inline-block animate-bounce leading-none" style={{ animationDelay: '0ms' }}>.</span>
                                <span className="inline-block animate-bounce leading-none" style={{ animationDelay: '150ms' }}>.</span>
                                <span className="inline-block animate-bounce leading-none" style={{ animationDelay: '300ms' }}>.</span>
                            </span>
                        </span>
                    ) : (
                        <span className="font-normal text-[var(--text-secondary)] group-hover/thought:text-[var(--text-primary)]" style={{ fontSize: 'inherit' }}>
                            Thought{displayDuration ? ` for ${displayDuration}` : ''}
                        </span>
                    )}
                    <ChevronDown
                        className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover/thought:text-[var(--text-primary)] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                </Button>

                {isStreaming && onSkipThinking && (
                    <Button variant="bare"
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            onSkipThinking();
                        }}
                        title="Skip reasoning and generate response directly"
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-px-11 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 transition-colors cursor-pointer select-none"
                    >
                        <span>Skip</span>
                    </Button>
                )}
            </div>
            {isOpen && (
                <div
                    ref={scrollRef}
                    onScroll={handleScroll}
                    className="border-l-2 border-[var(--border-color)] pl-3.5 my-2 py-0.5 text-[var(--text-secondary)] font-[family-name:var(--font-family)] max-h-60 overflow-y-auto select-text custom-scrollbar"
                    style={{ fontSize: 'inherit', fontFamily: 'var(--font-family)' }}
                >
                    <MarkdownRenderer
                        content={thinking}
                        allowWorkspaceOpen={false}
                        className="text-[var(--text-secondary)] text-xs @lg/chat:text-px-13 leading-relaxed [&_p]:text-[var(--text-secondary)] [&_p]:mb-2 [&_p]:text-xs [&_p]:@lg/chat:text-px-13 [&_p]:leading-relaxed [&_li]:text-[var(--text-secondary)] [&_li]:text-xs [&_li]:@lg/chat:text-px-13 [&_li]:leading-relaxed [&_strong]:text-[var(--text-primary)] [&_strong]:font-semibold [&_h1]:text-sm [&_h2]:text-xs [&_h3]:text-xs [&_h4]:text-xs [&_ul]:mb-2 [&_ol]:mb-2 [&_code]:text-[var(--text-primary)]"
                    />
                </div>
            )}
        </div>
    );
};
