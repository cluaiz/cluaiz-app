import React from 'react';
import { Volume2Icon, VolumeXIcon } from '@animateicons/react/lucide';
import { TypingDots } from '@cluaiz/ui/feedback';
import { ChevronDown, ChevronUp, FileText, FileCode, Image as ImageIcon, Film, Music, Loader2 } from '../../../../packages/sdk/src/icons/animated/named';

import { LottieEmoji } from '../../../components/ui/context-menu/LottieEmoji';
import { EmojiMeta } from '../../../../packages/sdk/src/ui/pickers/emojiMeta';
import { ContextChip } from '../../../components/ui/ContextChip';
import { extractBaseName, getFileExtension } from '../../../utils/filePath';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { MarkdownRenderer } from '../../../components/ui/MarkdownRenderer';
import { ChatErrorCard } from './ChatErrorCard';
import { ModelLoadCard } from './ModelLoadCard';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import { useVoiceSessionStore } from '../../../store/chat/useVoiceSessionStore';
import { formatBytes, formatDisplayTime, formatSecondsOnly, getEmojiCodepoint } from './messageFormatters';
import { ThoughtProcessCard } from './ThoughtProcessCard';

import { ChatMessage, useChatStore } from '../../../store/chat/useChatStore';
import { ToolCallAccordion } from './ToolCallAccordion';
import { SourcesList } from './SourcesList';
import { extractToolSources } from '../utils/toolSources';
import { PermissionApprovalCard } from './PermissionApprovalCard';
import { messageApprovals } from '../approvals';
import { AttachmentStagingDeck, AttachmentCard } from './AttachmentStagingDeck';
import { Button } from '@cluaiz/ui/button';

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
                dir="auto"
                className={`font-medium select-text break-words [overflow-wrap:anywhere] leading-relaxed font-[family-name:var(--font-family)] transition-all duration-normal ${isOverflowing && !isExpanded ? 'max-h-[170px] overflow-hidden' : ''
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
                <Button variant="bare"
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(prev => !prev);
                    }}
                    className="relative z-sticky mt-1.5 flex items-center gap-xs text-px-11.5 font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] underline underline-offset-2 opacity-90 hover:opacity-100 cursor-pointer select-none transition-opacity"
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
                </Button>
            )}
        </div>
    );
};

interface MessageBubbleProps {
    sessionId?: string;
    referenceRoot?: string;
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
    referenceRoot,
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
                        className="relative inline-block text-inherit bg-transparent group/mark cursor-pointer z-base"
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
                            className="absolute inset-0 bg-[var(--accent-color)] opacity-40 rounded-sm transition-all duration-slow group-hover/mark:opacity-60"
                            style={{
                                borderRadius: '4px 10px 3px 8px / 8px 3px 12px 5px',
                                transform: 'rotate(-1.5deg) scale(1.04) skew(-3deg, 1deg)',
                                zIndex: -1
                            }}
                        />
                        <span className="relative z-sticky px-xs font-bold text-[var(--text-primary)] drop-shadow-md mix-blend-plus-lighter">{part}</span>
                    </mark>
                );
            }
            return part;
        });
    };

    const previewReference = React.useCallback((path: string, isFolder: boolean) => {
        const name = extractBaseName(path);
        const absolute = /^(?:[a-z]:[\\/]|[\\/])/i.test(path);
        const diskPath = !absolute && referenceRoot ? `${referenceRoot.replace(/[\\/]+$/, '')}/${path}` : path;
        useLayoutStore.getState().setPreviewModalAsset({
            id: diskPath,
            name,
            extension: isFolder ? '' : getFileExtension(name) ?? '',
            category: 'files',
            size: 0,
            type: '',
            usages: [],
            latestTimestamp: 0,
            reference: { path: diskPath, isFolder },
        });
    }, [referenceRoot]);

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
                    const isFolder = /[\\/]$/.test(rawPath);

                    return (
                        <ContextChip
                            key={`msg-chip-${idx}`}
                            id={rawPath}
                            rawPath={rawPath}
                            name={fileName}
                            type={isFolder ? 'folder' : 'file'}
                            onPreview={() => previewReference(rawPath, isFolder)}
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
                onPreviewReference={previewReference}
                className="user-message-markdown w-full text-inherit leading-relaxed break-words [overflow-wrap:anywhere] max-w-full [&_*]:text-inherit [&_p]:text-inherit [&_p]:my-0 [&_strong]:text-inherit [&_strong]:font-bold [&_em]:text-inherit [&_ul]:text-inherit [&_ul]:my-xs [&_ul]:list-disc [&_ul]:pl-lg [&_ol]:text-inherit [&_ol]:my-xs [&_ol]:list-decimal [&_ol]:pl-lg [&_li]:text-inherit [&_blockquote]:border-l-2 [&_blockquote]:border-current [&_blockquote]:opacity-90 [&_blockquote]:my-xs [&_blockquote]:pl-sm [&_code]:bg-[var(--bg-primary)] [&_code]:text-inherit [&_code]:px-xs [&_code]:py-0.5 [&_code]:rounded-sm [&_pre]:bg-[var(--bg-primary)] [&_pre]:p-sm [&_pre]:rounded-md"
            />
        );
    };

    return (
        <div
            id={`msg-turn-${msg.id || index}`}
            data-message-index={index}
            className={`flex relative w-full gap-md group group/turn ${isUser ? 'justify-end items-end' : 'justify-start items-start'}`}
            onClick={() => {
                if (isSelectionMode && onToggleSelect) {
                    onToggleSelect();
                }
            }}
        >
            {isSelectionMode && (
                <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer mt-xs ${isSelected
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
                            className={`flex flex-col w-fit max-w-full rounded-xl rounded-tr-none p-md shadow-xs border border-[var(--border-color)] relative transition-all duration-slow self-end select-text break-words [overflow-wrap:anywhere] min-w-0 group-[.chat-turn-focused]/turn:border-[var(--accent-color)] group-[.chat-turn-focused]/turn:shadow-[0_0_12px_color-mix(in_srgb,var(--accent-color)_35%,transparent)] ${isSelectionMode ? 'cursor-pointer hover:scale-[1.01]' : ''
                                }`}
                            style={{
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                            }}
                        >
                            {/* Subtle Protruding Top-Right Speech Bubble Tail (Flush with top border) */}
                            <svg
                                className="absolute pointer-events-none z-sticky"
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
                                    className="stroke-[var(--border-color)] transition-[stroke] duration-slow group-[.chat-turn-focused]/turn:stroke-[var(--accent-color)]"
                                    strokeWidth="1"
                                />
                            </svg>
                            {msg.isStarred && (
                                <div className="absolute -top-2 -left-2 bg-[var(--status-warning)]/20 text-[var(--status-warning)] p-0.5 rounded-full z-sticky shadow-[var(--shadow-sm)] backdrop-blur-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
                                </div>
                            )}

                            {/* Reply to Context Quote Banner */}
                            {msg.replyTo?.text && (
                                <div className="mb-sm px-2.5 py-1.5 rounded-lg bg-[var(--bg-tertiary)] border-l-2 border-[var(--border-color)] text-sm text-[var(--text-secondary)] text-left select-none">
                                    <div className="font-semibold text-2xs opacity-75 uppercase tracking-wider mb-0.5">
                                        Replying to {msg.replyTo.sender === 'user' ? 'You' : (msg.replyTo.sender || 'Assistant')}
                                    </div>
                                    <div className="line-clamp-2 italic text-xs leading-snug">{msg.replyTo.text}</div>
                                </div>
                            )}

                            <CollapsibleUserMessage
                                text={msg.text}
                                highlights={msg.highlights}
                                renderContent={renderUserMessageContent}
                                onMouseUp={handleMouseUp}
                            />

                            <div
                                className="flex items-center justify-end gap-xs mt-xs font-[family-name:var(--font-family)] select-none text-[var(--text-muted)] ml-auto"
                                style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
                            >
                                <span>{formatDisplayTime(msg.time)}</span>
                            </div>

                            {/* Reactions for user - clean and borderless */}
                            {msg.reactions && msg.reactions.length > 0 && (
                                <div className="absolute -bottom-3 right-2 flex items-center gap-xs z-sticky">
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
                                                    <span className="text-sm leading-none">{r}</span>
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
                            className="flex items-center justify-end gap-xs px-sm py-0.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] font-[family-name:var(--font-family)] text-2xs text-[var(--text-muted)] select-none ml-auto"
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
                    className={`flex flex-col w-full max-w-full bg-transparent border-0 p-0 shadow-none text-[var(--text-primary)] relative group/bubble transition-opacity duration-normal select-text ${isSelectionMode ? 'cursor-pointer hover:opacity-90' : ''
                        }`}
                >
                    {msg.isStarred && (
                        <div className="absolute -top-2 -left-2 bg-[var(--status-warning)]/20 text-[var(--status-warning)] p-0.5 rounded-full z-sticky shadow-[var(--shadow-sm)] backdrop-blur-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
                        </div>
                    )}

                    {/* Reply to Context Quote Banner for Assistant */}
                    {msg.replyTo?.text && (
                        <div className="mb-sm px-md py-1.5 rounded-lg bg-[var(--bg-secondary)] border-l-2 border-[var(--accent-color)] text-sm text-[var(--text-muted)] text-left select-none max-w-xl">
                            <div className="font-semibold text-2xs text-[var(--accent-color)] uppercase tracking-wider mb-0.5">
                                In reply to {msg.replyTo.sender === 'user' ? 'You' : (msg.replyTo.sender || 'Context')}
                            </div>
                            <div className="line-clamp-2 italic text-xs leading-snug">{msg.replyTo.text}</div>
                        </div>
                    )}

                    {/* 0. Live Model Load Steps & Post-Load Plan Toggle */}
                    {msg.modelLoad && msg.modelLoad.steps && msg.modelLoad.steps.length > 0 && (
                        <ModelLoadCard modelLoad={msg.modelLoad} />
                    )}

                    {/* 1. Initial Thought Process if present */}
                    {msg.thinking && (
                        <div className="w-full mb-xs">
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
                        <div className="w-full mb-xs">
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
                                    className="w-full max-w-full overflow-hidden select-text text-[var(--text-primary)] font-[family-name:var(--font-family)] break-words [overflow-wrap:anywhere] min-w-0 transition-all duration-slow group-[.chat-turn-focused]/turn:brightness-125"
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
                                        className="w-full max-w-full overflow-hidden select-text text-[var(--text-primary)] font-[family-name:var(--font-family)] break-words [overflow-wrap:anywhere] min-w-0 transition-all duration-slow mb-sm"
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
                        <div className="flex items-center gap-1.5 py-sm px-xs text-[var(--text-muted)]">
                            <TypingDots className="gap-1.5" />
                            <span role="status" className="ml-sm text-sm">{processingLabel || 'Waiting for response'}</span>
                        </div>
                    )}

                    {/* 6. Telemetry & Time Footer */}
                    <div
                        className="flex items-center justify-between gap-md mt-2.5 pt-1.5 font-[family-name:var(--font-family)] text-[var(--text-muted)] select-none w-full border-t border-[var(--border-color)]/10"
                        style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
                    >
                        <div className="flex items-center gap-sm flex-wrap min-w-0" style={{ fontSize: 'inherit' }}>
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
                                <div className="flex items-center gap-xs ml-1.5">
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
                                                    <span className="text-sm leading-none">{r}</span>
                                                )}
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-sm ml-auto shrink-0" style={{ fontSize: 'inherit' }}>
                            {msg.text && !msg.finishReason?.includes('error') && !msg.text.startsWith('Request failed:') && (
                                <Button variant="bare"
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
                                    className={`p-xs rounded-md transition-colors cursor-pointer flex items-center justify-center ${
                                        isThisDeckOpen
                                            ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                    }`}
                                    title={isThisDeckOpen ? 'Close audio player' : 'Read aloud'}
                                >
                                    {isThisDeckOpen ? (
                                        <VolumeXIcon size={14} isAnimated />
                                    ) : (
                                        <Volume2Icon size={14} isAnimated />
                                    )}
                                </Button>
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
        prev.referenceRoot === next.referenceRoot &&
        prev.index === next.index &&
        prev.isSelectionMode === next.isSelectionMode &&
        prev.isSelected === next.isSelected &&
        prev.isStreaming === next.isStreaming &&
        prev.processingLabel === next.processingLabel &&
        prev.onRetry === next.onRetry
    );
});

