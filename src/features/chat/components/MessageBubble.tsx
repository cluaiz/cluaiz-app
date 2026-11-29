import React from 'react';
import { Volume2Icon, VolumeXIcon } from '@animateicons/react/lucide';
import { TypingDots } from '../../../components/ui/TypingDots';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';

import { LottieEmoji } from '../../../components/ui/context-menu/LottieEmoji';
import { EmojiMeta } from '../../../assets/EmojiMeta';
import { ContextChip } from '../../../components/ui/ContextChip';
import { extractBaseName } from '../../../utils/filePath';
import { MarkdownRenderer } from '../../../components/ui/MarkdownRenderer';
import { ChatErrorCard } from './ChatErrorCard';
import { ModelLoadCard } from './ModelLoadCard';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import { useVoiceSessionStore } from '../../../store/chat/useVoiceSessionStore';

function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes === 0) return '';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

const getEmojiCodepoint = (emoji: string) => {
    return [...emoji]
        .map(char => char.codePointAt(0)?.toString(16))
        .filter(Boolean)
        .join('_');
};

const formatDisplayTime = (time?: string): string => {
    if (!time) return '';
    // If it's an ISO timestamp or date string containing 'T'
    if (time.includes('T')) {
        const d = new Date(time);
        if (!isNaN(d.getTime())) {
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
    }
    // Strictly format to HH:mm (Hours and Minutes only), dropping the 3rd component (:59 / milliseconds)
    const clean = time.split('.')[0].split('+')[0].trim();
    const parts = clean.split(':');
    if (parts.length >= 2) {
        return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return clean;
};

const formatSecondsOnly = (val?: string | number): string => {
    if (val === undefined || val === null || val === '') return '';
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    if (isNaN(num) || num < 0) return '';
    if (num === 0) return '0';
    if (num < 1) {
        const formatted = num.toFixed(2);
        return formatted.endsWith('0') ? num.toFixed(1) : formatted;
    }
    return (num % 1 === 0 || num >= 10) ? String(Math.round(num)) : num.toFixed(1);
};

interface ThoughtProcessCardProps {
    thinking: string;
    isStreaming?: boolean;
    duration?: string | number;
    onSkipThinking?: () => void;
}

const ThoughtProcessCard: React.FC<ThoughtProcessCardProps> = ({ thinking, isStreaming = false, duration, onSkipThinking }) => {
    const [isOpen, setIsOpen] = React.useState(isStreaming);
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const userInteractedRef = React.useRef(false);
    const prevStreamingRef = React.useRef(isStreaming);

    // Lifecycle: auto-open while streaming, auto-close when done unless user scrolled/interacted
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

    // Auto-scroll to bottom of thinking stream unless user manually scrolled up
    React.useEffect(() => {
        if (thinking && scrollRef.current && isOpen && !userInteractedRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [thinking, isOpen]);

    // Detect if user scrolled up to read earlier thoughts
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 25;
        if (!isAtBottom) {
            userInteractedRef.current = true;
        } else {
            userInteractedRef.current = false;
        }
    };

    if (!thinking) return null;

    const sec = formatSecondsOnly(duration);
    const displayDuration = sec ? `${sec}s` : '';

    return (
        <div className="w-full my-1 select-none text-left" style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14.5px) * 0.92)' }}>
            <div className="inline-flex items-center gap-2">
                <button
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
                </button>

                {isStreaming && onSkipThinking && (
                    <button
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
                    </button>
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

import { ChatMessage, useChatStore } from '../../../store/chat/useChatStore';
import { ToolCallAccordion } from './ToolCallAccordion';
import { SourcesList } from './SourcesList';
import { extractToolSources } from '../utils/toolSources';
import { PermissionApprovalCard } from './PermissionApprovalCard';
import { messageApprovals } from '../approvals';
import { AttachmentStagingDeck, AttachmentCard } from './AttachmentStagingDeck';
const { ChevronDown, ChevronUp, FileText, FileCode, Image: ImageIcon, Film, Music, Loader2 } = AnimatedIcons;

interface CollapsibleUserMessageProps {
    text: string;
    highlights?: string[];
    renderContent: (text: string, highlights?: string[]) => React.ReactNode;
    onMouseUp?: () => void;
}

const CollapsibleUserMessage: React.FC<CollapsibleUserMessageProps> = ({
    text,
    highlights,
    renderContent,
    onMouseUp,
}) => {
    const [isExpanded, setIsExpanded] = React.useState(false);
    const [isOverflowing, setIsOverflowing] = React.useState(false);
    const contentRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        const el = contentRef.current;
        if (!el) return;

        const checkOverflow = () => {
            if (el) {
                // If scrollHeight > 180px, it qualifies as a long message to compress
                setIsOverflowing(el.scrollHeight > 180);
            }
        };

        checkOverflow();
        const ro = new ResizeObserver(checkOverflow);
        ro.observe(el);
        return () => ro.disconnect();
    }, [text]);

    return (
        <div className="relative w-full min-w-0 max-w-full overflow-hidden">
            <div
                ref={contentRef}
                className={`font-medium select-text break-words [overflow-wrap:anywhere] leading-relaxed font-[family-name:var(--font-family)] transition-all duration-200 ${isOverflowing && !isExpanded ? 'max-h-[170px] overflow-hidden' : ''
                    }`}
                style={{ fontSize: 'var(--chat-bubble-font-size, 14px)', fontFamily: 'var(--font-family)' }}
                onMouseUp={onMouseUp}
            >
                {renderContent(text, highlights)}
            </div>

            {/* Bottom Gradient Fade when Collapsed */}
            {isOverflowing && !isExpanded && (
                <div
                    className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none"
                    style={{
                        background: 'linear-gradient(to top, var(--accent-color) 0%, transparent 100%)'
                    }}
                />
            )}

            {/* Show more / Show less Toggle Button */}
            {isOverflowing && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(prev => !prev);
                    }}
                    className="relative z-10 mt-1.5 flex items-center gap-1 text-px-11.5 font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] underline underline-offset-2 opacity-90 hover:opacity-100 cursor-pointer select-none transition-opacity"
                >
                    {isExpanded ? (
                        <>
                            <span>Show less</span>
                            <ChevronUp className="w-3.5 h-3.5" />
                        </>
                    ) : (
                        <>
                            <span>Show more</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                        </>
                    )}
                </button>
            )}
        </div>
    );
};

interface MessageBubbleProps {
    sessionId?: string;
    autoSpeech?: boolean;
    msg: ChatMessage;
    index: number;
    handleMessageContextMenu: (e: React.MouseEvent, index: number) => void;
    onTextSelect?: (data: { x: number, y: number, text: string, messageIndex: number } | null) => void;
    onHighlightClick?: (data: { x: number, y: number, text: string, messageIndex: number }) => void;
    isSelectionMode?: boolean;
    isSelected?: boolean;
    onToggleSelect?: () => void;
    onSkipThinking?: () => void;
    isStreaming?: boolean;
    processingLabel?: string;
    onRetry?: (messageIndex: number) => void;
}

const MessageBubbleComponent: React.FC<MessageBubbleProps> = ({
    sessionId,
    autoSpeech = true,
    msg,
    index,
    handleMessageContextMenu,
    onTextSelect,
    onHighlightClick,
    isSelectionMode,
    isSelected,
    onToggleSelect,
    onSkipThinking,
    isStreaming = false,
    processingLabel,
    onRetry
}) => {
    const mainSessionId = useChatStore(s => s.activeSessionId);
    const activeSessionId = sessionId ?? mainSessionId ?? '';
    const isUser = msg.sender === 'user';
    const isThinking = Boolean(msg.thinking && !msg.text);
    const [isThinkingOpen, setIsThinkingOpen] = React.useState(isThinking);
    const activeDeck = useSpeechHighlightStore((s) => s.activeDeck);
    const openDeck = useSpeechHighlightStore((s) => s.openDeck);
    const closeDeck = useSpeechHighlightStore((s) => s.closeDeck);

    const msgAudioId = msg.id || `${msg.time || ''}-${msg.text?.slice(0, 16) || ''}`;
    const isThisDeckOpen = Boolean(activeDeck && activeDeck.messageId === msgAudioId);
    const thinkingScrollRef = React.useRef<HTMLDivElement>(null);


    React.useEffect(() => {
        setIsThinkingOpen(isThinking);
    }, [isThinking]);

    React.useEffect(() => {
        if (msg.thinking && thinkingScrollRef.current) {
            thinkingScrollRef.current.scrollTop = thinkingScrollRef.current.scrollHeight;
        }
    }, [msg.thinking]);

    // Voice mode: the answer being written now opens its player and speaks as it is written (once
    // per message; history stays quiet)
    const voiceMode = useVoiceSessionStore((s) => s.active);
    const autoOpenedRef = React.useRef(false);
    React.useEffect(() => {
        if (!autoSpeech || isUser || !isStreaming || !voiceMode || autoOpenedRef.current) return;
        autoOpenedRef.current = true;
        openDeck({ messageId: msgAudioId, text: msg.text || '', isStreaming: true });
    }, [autoSpeech, isUser, isStreaming, voiceMode, msgAudioId, msg.text, openDeck]);

    const handleMouseUp = () => {
        if (!onTextSelect) return;
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
            const text = selection.toString().trim();
            if (text) {
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                onTextSelect({
                    x: rect.left + rect.width / 2,
                    y: rect.top - 5,
                    text,
                    messageIndex: index
                });
                return;
            }
        }
        onTextSelect(null);
    };

    const renderTextWithHighlights = (text: string, highlights?: string[]) => {
        if (!highlights || highlights.length === 0) return text;

        const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(`(${highlights.map(escapeRegExp).join('|')})`, 'g');

        const parts = text.split(pattern);

        return parts.map((part, i) => {
            if (highlights.includes(part)) {
                return (
                    <mark
                        key={i}
                        className="relative inline-block text-inherit bg-transparent group/mark cursor-pointer z-0"
                        onMouseDown={(e) => {
                            e.stopPropagation();
                            const rect = (e.target as HTMLElement).getBoundingClientRect();
                            onHighlightClick?.({
                                x: rect.left + rect.width / 2,
                                y: rect.top - 5,
                                text: part,
                                messageIndex: index
                            });
                        }}
                    >
                        <span
                            className="absolute inset-0 bg-[var(--accent-color)] opacity-40 rounded-sm transition-all duration-300 group-hover/mark:opacity-60"
                            style={{
                                borderRadius: '4px 10px 3px 8px / 8px 3px 12px 5px',
                                transform: 'rotate(-1.5deg) scale(1.04) skew(-3deg, 1deg)',
                                zIndex: -1
                            }}
                        />
                        <span className="relative z-10 px-1 font-bold text-[var(--text-primary)] drop-shadow-md mix-blend-plus-lighter">{part}</span>
                    </mark>
                );
            }
            return part;
        });
    };

    const renderUserMessageContent = (text: string, highlights?: string[]) => {
        if (!text) return null;

        // If search highlights are active, maintain text snippet highlighting
        if (highlights && highlights.length > 0) {
            const chipPattern = /(@\[[^\]]+\])/g;
            const parts = text.split(chipPattern);

            return parts.map((part, idx) => {
                if (part.startsWith('@[') && part.endsWith(']')) {
                    const inner = part.slice(2, -1).trim();
                    if (!inner) return null;

                    const lineMatch = inner.match(/:(L\d+(?:-L\d+)?)$/i);
                    const rawPath = lineMatch ? inner.slice(0, -lineMatch[0].length) : inner;
                    const lineRange = lineMatch ? lineMatch[1] : undefined;
                    const fileName = extractBaseName(rawPath);

                    return (
                        <ContextChip
                            key={`msg-chip-${idx}`}
                            id={rawPath}
                            rawPath={rawPath}
                            name={fileName}
                            lineRange={lineRange}
                            className="inline-flex align-middle mx-0.5 my-0.5 shadow-xs"
                        />
                    );
                }

                return (
                    <React.Fragment key={`text-${idx}`}>
                        {renderTextWithHighlights(part, highlights)}
                    </React.Fragment>
                );
            });
        }

        // Standard user messages render cleanly through rich MarkdownRenderer
        return (
            <MarkdownRenderer
                content={text}
                allowWorkspaceOpen={true}
                className="user-message-markdown w-full text-inherit leading-relaxed break-words [overflow-wrap:anywhere] max-w-full [&_*]:text-inherit [&_p]:text-inherit [&_p]:my-0 [&_strong]:text-inherit [&_strong]:font-bold [&_em]:text-inherit [&_ul]:text-inherit [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:text-inherit [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_li]:text-inherit [&_blockquote]:border-l-2 [&_blockquote]:border-current [&_blockquote]:opacity-90 [&_blockquote]:my-1 [&_blockquote]:pl-2 [&_code]:bg-[var(--bg-primary)] [&_code]:text-inherit [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_pre]:bg-[var(--bg-primary)] [&_pre]:p-2 [&_pre]:rounded-md"
            />
        );
    };

    return (
        <div
            id={`msg-turn-${msg.id || index}`}
            data-message-index={index}
            className={`flex relative w-full gap-3 group group/turn ${isUser ? 'justify-end items-end' : 'justify-start items-start'}`}
            onClick={() => {
                if (isSelectionMode && onToggleSelect) {
                    onToggleSelect();
                }
            }}
        >
            {isSelectionMode && (
                <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer mt-1 ${isSelected
                            ? 'bg-[var(--accent-color)] border-[var(--accent-color)]'
                            : 'border-[var(--border-color)] group-hover:border-[var(--text-muted)]'
                        }`}
                >
                    {isSelected && <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12" /></svg>}
                </div>
            )}

            {isUser ? (
                /* User Message Outer Wrapper */
                <div className="flex flex-col items-end self-end max-w-[92%] @lg/chat:max-w-[85%] @2xl/chat:max-w-[75%] w-fit min-w-0 max-w-full gap-1.5 group/bubble select-text">
                    {/* Top: Horizontal Attachment Slider (Exact same slider as input, outside & on top of text bubble) */}
                    {msg.attachments && msg.attachments.length > 0 && (
                        <div className="w-full max-w-full overflow-hidden">
                            <AttachmentStagingDeck
                                attachments={msg.attachments.map((att, attIdx) => {
                                    // 1. Resolve preview / Data URI from matching part in msg.parts if not on att (100% same as Library)
                                    let resolvedUrl = att.previewUrl;
                                    if (!resolvedUrl && Array.isArray(msg.parts)) {
                                        const matchingPart = msg.parts.find(
                                            (p) =>
                                                (p.type === 'file_url' && p.file_url?.name === att.name) ||
                                                (p.type === 'image_url' && p.image_url?.name === att.name)
                                        );
                                        if (matchingPart) {
                                            resolvedUrl = matchingPart.file_url?.url || matchingPart.image_url?.url;
                                        }
                                    }

                                    // 2. Decode text/code content from Base64 Data URI (100% same as Library)
                                    let decodedContent: string | undefined = undefined;
                                    const isTextLike =
                                        (att.type && att.type.startsWith('text/')) ||
                                        /\.(tsx?|jsx?|rs|py|json|md|txt|html|css|yaml|yml|toml|sh|bat|cmd|env|lock|sql|c|cpp|h|java|go|xml)$/i.test(att.name);

                                    if (resolvedUrl && resolvedUrl.startsWith('data:') && isTextLike) {
                                        try {
                                            const base64 = resolvedUrl.split(',')[1];
                                            if (base64) {
                                                const binaryString = atob(base64);
                                                const bytes = new Uint8Array(binaryString.length);
                                                for (let i = 0; i < binaryString.length; i++) {
                                                    bytes[i] = binaryString.charCodeAt(i);
                                                }
                                                decodedContent = new TextDecoder('utf-8').decode(bytes);
                                            }
                                        } catch {
                                            try {
                                                decodedContent = atob(resolvedUrl.split(',')[1] || '');
                                            } catch {}
                                        }
                                    }

                                    return {
                                        id: (att as any).id || `att-${attIdx}`,
                                        name: att.name,
                                        size: att.size || 0,
                                        type: att.type || '',
                                        previewUrl: resolvedUrl,
                                        pastedContent: decodedContent
                                    };
                                })}
                            />
                        </div>
                    )}

                    {/* User Text Message Bubble (or compact bubble if text exists) */}
                    {msg.text ? (
                        <div
                            onContextMenu={(e) => {
                                if (!isSelectionMode) {
                                    handleMessageContextMenu(e, index);
                                }
                            }}
                            className={`flex flex-col w-fit max-w-full rounded-2xl rounded-tr-none p-3 shadow-xs border border-[var(--border-color)] relative transition-all duration-300 self-end select-text break-words [overflow-wrap:anywhere] min-w-0 group-[.chat-turn-focused]/turn:border-[var(--accent-color)] group-[.chat-turn-focused]/turn:shadow-[0_0_12px_color-mix(in_srgb,var(--accent-color)_35%,transparent)] ${isSelectionMode ? 'cursor-pointer hover:scale-[1.01]' : ''
                                }`}
                            style={{
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                            }}
                        >
                            {/* Subtle Protruding Top-Right Speech Bubble Tail (Flush with top border) */}
                            <svg
                                className="absolute pointer-events-none z-10"
                                style={{ right: '-4px', top: '-1px' }}
                                width="7"
                                height="10"
                                viewBox="0 0 7 10"
                                fill="none"
                            >
                                <path
                                    d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5L0 8.5Z"
                                    fill="var(--bg-secondary)"
                                />
                                {/* The tail's outline is part of the bubble's border, so it takes the accent too when
                                    the message is highlighted (else the top-right corner stayed grey) */}
                                <path
                                    d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5"
                                    className="stroke-[var(--border-color)] transition-[stroke] duration-300 group-[.chat-turn-focused]/turn:stroke-[var(--accent-color)]"
                                    strokeWidth="1"
                                />
                            </svg>
                            {msg.isStarred && (
                                <div className="absolute -top-2 -left-2 bg-yellow-500/20 text-yellow-500 p-0.5 rounded-full z-10 shadow-sm backdrop-blur-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
                                </div>
                            )}

                            {/* Reply to Context Quote Banner */}
                            {msg.replyTo?.text && (
                                <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-tertiary)] border-l-2 border-[var(--border-color)] text-xs text-[var(--text-secondary)] text-left select-none">
                                    <div className="font-semibold text-px-10 opacity-75 uppercase tracking-wider mb-0.5">
                                        Replying to {msg.replyTo.sender === 'user' ? 'You' : (msg.replyTo.sender || 'Assistant')}
                                    </div>
                                    <div className="line-clamp-2 italic text-px-11 leading-snug">{msg.replyTo.text}</div>
                                </div>
                            )}

                            <CollapsibleUserMessage
                                text={msg.text}
                                highlights={msg.highlights}
                                renderContent={renderUserMessageContent}
                                onMouseUp={handleMouseUp}
                            />

                            <div
                                className="flex items-center justify-end gap-1 mt-1 font-[family-name:var(--font-family)] select-none text-[var(--text-muted)] ml-auto"
                                style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
                            >
                                <span>{formatDisplayTime(msg.time)}</span>
                            </div>

                            {/* Reactions for user - clean and borderless */}
                            {msg.reactions && msg.reactions.length > 0 && (
                                <div className="absolute -bottom-3 right-2 flex items-center gap-1 z-10">
                                    {msg.reactions.map((r, ri) => {
                                        const codepoint = getEmojiCodepoint(r);
                                        const meta = EmojiMeta[codepoint];
                                        return (
                                            <span
                                                key={ri}
                                                className="flex items-center justify-center w-4.5 h-4.5 cursor-pointer transition-transform hover:scale-125 active:scale-95"
                                                title={r}
                                            >
                                                {meta?.path ? (
                                                    <LottieEmoji path={meta.path} loop={false} autoplay={true} playOnHover={true} shouldPreload={true} alt={r} style={{ width: 16, height: 16 }} />
                                                ) : (
                                                    <span className="text-xs leading-none">{r}</span>
                                                )}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    ) : (
                        /* Only attachments sent without text: show clean timestamp pill below slider */
                        <div
                            className="flex items-center justify-end gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] font-[family-name:var(--font-family)] text-px-10 text-[var(--text-muted)] select-none ml-auto"
                            style={{ fontFamily: 'var(--font-family)' }}
                        >
                            <span>{formatDisplayTime(msg.time)}</span>
                        </div>
                    )}
                </div>
            ) : (
                /* AI Assistant Unboxed Layout — Clean canvas like ChatGPT / Claude / Gemini */
                <div
                    onContextMenu={(e) => {
                        if (!isSelectionMode) {
                            handleMessageContextMenu(e, index);
                        }
                    }}
                    className={`flex flex-col w-full max-w-full bg-transparent border-0 p-0 shadow-none text-[var(--text-primary)] relative group/bubble transition-opacity duration-200 select-text ${isSelectionMode ? 'cursor-pointer hover:opacity-90' : ''
                        }`}
                >
                    {msg.isStarred && (
                        <div className="absolute -top-2 -left-2 bg-yellow-500/20 text-yellow-500 p-0.5 rounded-full z-10 shadow-sm backdrop-blur-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
                        </div>
                    )}

                    {/* Reply to Context Quote Banner for Assistant */}
                    {msg.replyTo?.text && (
                        <div className="mb-2 px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border-l-2 border-[var(--accent-color)] text-xs text-[var(--text-muted)] text-left select-none max-w-xl">
                            <div className="font-semibold text-px-10 text-[var(--accent-color)] uppercase tracking-wider mb-0.5">
                                In reply to {msg.replyTo.sender === 'user' ? 'You' : (msg.replyTo.sender || 'Context')}
                            </div>
                            <div className="line-clamp-2 italic text-px-11 leading-snug">{msg.replyTo.text}</div>
                        </div>
                    )}

                    {/* 0. Live Model Load Steps & Post-Load Plan Toggle */}
                    {msg.modelLoad && msg.modelLoad.steps && msg.modelLoad.steps.length > 0 && (
                        <ModelLoadCard modelLoad={msg.modelLoad} />
                    )}

                    {/* 1. Initial Thought Process if present */}
                    {msg.thinking && (
                        <div className="w-full mb-1">
                            <ThoughtProcessCard
                                thinking={msg.thinking}
                                isStreaming={Boolean(isStreaming && msg.thinking && !msg.toolCalls?.length && !msg.text?.trim() && !msg.telemetry)}
                                duration={msg.thinkingDuration || msg.telemetry?.elapsed}
                                onSkipThinking={onSkipThinking}
                            />
                        </div>
                    )}

                    {/* 2. Executed / Running Tool Calls */}
                    {msg.toolCalls && msg.toolCalls.length > 0 && (
                        <div className="flex flex-col gap-1.5 my-1.5 w-full">
                            {msg.toolCalls.map(tc => (
                                <ToolCallAccordion key={tc.id} toolCall={tc} />
                            ))}
                        </div>
                    )}

                    {/* 2b. Agent Action Permission Approval Card (HITL Stream Pause) */}
                    {messageApprovals(msg).map(request => (
                        <PermissionApprovalCard
                            key={request.requestId}
                            sessionId={activeSessionId}
                            permissionRequest={request}
                        />
                    ))}

                    {/* 3. Post-Tool Thought Process (Turn 2 reasoning) */}
                    {msg.postToolThinking && (
                        <div className="w-full mb-1">
                            <ThoughtProcessCard
                                thinking={msg.postToolThinking}
                                isStreaming={Boolean(isStreaming && msg.postToolThinking && !msg.text?.trim() && !msg.telemetry)}
                                duration={msg.postToolThinkingDuration || msg.telemetry?.elapsed}
                                onSkipThinking={onSkipThinking}
                            />
                        </div>
                    )}

                    {/* 4. Message Markdown Body & Error Card */}
                    {(() => {
                        const isError = Boolean(
                            msg.finishReason === 'error' ||
                            msg.text?.startsWith('Request failed:') ||
                            msg.text?.includes('\n\nRequest failed:')
                        );

                        if (!isError) {
                            return msg.text ? (
                                <div
                                    // The answer text the sound bar reads; components/ui/speechHighlight.ts marks the spoken word here
                                    data-speech-root
                                    onMouseUp={handleMouseUp}
                                    className="w-full max-w-full overflow-hidden select-text text-[var(--text-primary)] font-[family-name:var(--font-family)] break-words [overflow-wrap:anywhere] min-w-0 transition-all duration-300 group-[.chat-turn-focused]/turn:brightness-125"
                                    style={{ fontSize: 'var(--chat-bubble-font-size, 14px)', fontFamily: 'var(--font-family)' }}
                                >
                                    <MarkdownRenderer
                                        content={msg.text}
                                        allowWorkspaceOpen={true}
                                        messageId={msg.id || `${msg.time || ''}-${msg.text.slice(0, 16)}`}
                                    />
                                </div>
                            ) : null;
                        }

                        // Message has failed: separate any partial generated content from error details
                        let partialText = '';
                        let errorDetail = msg.text || '';
                        const marker = 'Request failed:';
                        const idx = errorDetail.indexOf(marker);
                        if (idx !== -1) {
                            partialText = errorDetail.slice(0, idx).trim();
                            errorDetail = errorDetail.slice(idx).trim();
                        }

                        return (
                            <div className="w-full flex flex-col">
                                {partialText ? (
                                    <div
                                        onMouseUp={handleMouseUp}
                                        className="w-full max-w-full overflow-hidden select-text text-[var(--text-primary)] font-[family-name:var(--font-family)] break-words [overflow-wrap:anywhere] min-w-0 transition-all duration-300 mb-2"
                                        style={{ fontSize: 'var(--chat-bubble-font-size, 14px)', fontFamily: 'var(--font-family)' }}
                                    >
                                        <MarkdownRenderer
                                            content={partialText}
                                            allowWorkspaceOpen={true}
                                            messageId={msg.id || `${msg.time || ''}-${partialText.slice(0, 16)}`}
                                        />
                                    </div>
                                ) : null}

                                <ChatErrorCard
                                    errorText={errorDetail || 'Request failed to complete.'}
                                    hasPartialContent={Boolean(partialText)}
                                    onRetry={onRetry ? () => onRetry(index) : undefined}
                                />
                            </div>
                        );
                    })()}

                    {/* Web pages the answer's tool calls returned (search, research), listed under the answer */}
                    {msg.text && !isStreaming && <SourcesList sources={extractToolSources(msg.toolCalls)} />}

                    {/* 5. Waiting indicator when streaming/generating and no text/tools/thinking yet */}
                    {isStreaming && !(msg.modelLoad?.status === 'loading' && msg.modelLoad.steps.length)
                        && !msg.text && !msg.toolCalls?.some(tc => tc.status === 'running')
                        && !msg.thinking && !msg.postToolThinking && !msg.telemetry && (
                        <div className="flex items-center gap-1.5 py-2 px-1 text-[var(--text-muted)]">
                            <TypingDots className="gap-1.5" />
                            <span role="status" className="ml-2 text-xs">{processingLabel || 'Waiting for response'}</span>
                        </div>
                    )}

                    {/* 6. Telemetry & Time Footer */}
                    <div
                        className="flex items-center justify-between gap-3 mt-2.5 pt-1.5 font-[family-name:var(--font-family)] text-[var(--text-muted)] select-none w-full border-t border-[var(--border-color)]/10"
                        style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
                    >
                        <div className="flex items-center gap-2 flex-wrap min-w-0" style={{ fontSize: 'inherit' }}>
                            {msg.telemetry && (
                                <>
                                    <span><b className="text-[var(--text-primary)] font-semibold">{msg.telemetry.tps}</b> TPS</span>
                                    <span>·</span>
                                    <span><b className="text-[var(--text-primary)] font-semibold">{formatSecondsOnly(msg.telemetry.elapsed)}</b>s</span>
                                    <span>·</span>
                                    <span><b className="text-[var(--text-primary)] font-semibold">{formatSecondsOnly(msg.telemetry.ttft)}</b>s TTFT</span>
                                    <span>·</span>
                                    <span><b className="text-[var(--text-primary)] font-semibold">{msg.telemetry.tokens}</b> Tokens</span>
                                </>
                            )}
                            {/* Reactions for AI - placed directly side-by-side with tokens, clean and borderless */}
                            {msg.reactions && msg.reactions.length > 0 && (
                                <div className="flex items-center gap-1 ml-1.5">
                                    {msg.reactions.map((r, ri) => {
                                        const codepoint = getEmojiCodepoint(r);
                                        const meta = EmojiMeta[codepoint];
                                        return (
                                            <span
                                                key={ri}
                                                className="flex items-center justify-center w-4.5 h-4.5 cursor-pointer transition-transform hover:scale-125 active:scale-95"
                                                title={r}
                                            >
                                                {meta?.path ? (
                                                    <LottieEmoji path={meta.path} loop={false} autoplay={true} playOnHover={true} shouldPreload={true} alt={r} style={{ width: 16, height: 16 }} />
                                                ) : (
                                                    <span className="text-xs leading-none">{r}</span>
                                                )}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-2 ml-auto shrink-0" style={{ fontSize: 'inherit' }}>
                            {msg.text && !msg.finishReason?.includes('error') && !msg.text.startsWith('Request failed:') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (isThisDeckOpen) {
                                            closeDeck();
                                        } else {
                                            openDeck({
                                                messageId: msgAudioId,
                                                text: msg.text,
                                                isStreaming,
                                            });
                                        }
                                    }}
                                    className={`p-1 rounded-md transition-colors cursor-pointer flex items-center justify-center ${
                                        isThisDeckOpen
                                            ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                    }`}
                                    title={isThisDeckOpen ? 'Close audio player' : 'Read aloud'}
                                >
                                    {isThisDeckOpen ? (
                                        <VolumeXIcon size={14} isAnimated />
                                    ) : (
                                        <Volume2Icon size={14} isAnimated />
                                    )}
                                </button>
                            )}
                            <span>{formatDisplayTime(msg.time)}</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export const MessageBubble = React.memo(MessageBubbleComponent, (prev, next) => {
    return (
        prev.msg === next.msg &&
        prev.index === next.index &&
        prev.isSelectionMode === next.isSelectionMode &&
        prev.isSelected === next.isSelected &&
        prev.isStreaming === next.isStreaming &&
        prev.processingLabel === next.processingLabel &&
        prev.onRetry === next.onRetry
    );
});

