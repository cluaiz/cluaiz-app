import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CHAT_MODEL_SLOT } from './ChatTopBar';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';

import { chatRequestModel, providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useModelCatalogueStore } from '../../extensions/modelCatalogueStore';
import BorderGlow from '../../../components/ui/BorderGlow';
import { Backlight } from '../../../components/ui/Backlight';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { navigateTo } from '../../../core/router';
import { toolkitSectionUrl, type ToolkitSectionId } from '../../extensions/toolkitNavigation';
import { useToolkitNavStore } from '../../extensions/toolkitStore';
import * as AnimateLucide from '@animateicons/react/lucide';
import { createAnimateIconsIcon } from '../../../components/animate-ui/icons';
import { useToolPackages, type ToolPackage } from '../../extensions/toolPackages';
import { ThemedLogo } from '../../extensions/ProviderLogo';
import { catalogueImage } from '../../extensions/catalogueView';

/**
 * Opens a Toolkit section with its own sidebar (Plugins list for 'plugins', and so on): the URL first, then the
 * sidebar's section in its store. The store is set here because the Toolkit sidebar is not mounted yet when the
 * App is on another view, so it would miss the 'toolkit-section-change' event and keep its last section.
 */
function openToolkitSection(section: ToolkitSectionId) {
    window.history.pushState(window.history.state, '', toolkitSectionUrl(section, window.location.href));
    useToolkitNavStore.getState().setActiveSection(section);
    navigateTo({ view: 'toolkit' });
    window.dispatchEvent(new CustomEvent('toolkit-section-change', { detail: { section } }));
}
import { componentsApi } from '../../../api/engine/tools/components/components.api';
import type { ToolKind } from '../../../api/engine/tools/catalog';
import { useChatModels } from '../hooks/useChatModels';
import { systemApi } from '../../../api/engine/system/system.api';
import { optimizationApi } from '../../../api';
import { toast } from '../../../components/ui/toast';
import { audioApi } from '../../../api/engine/audio/audio.api';
import { InlinePromptInput, InlinePromptInputHandle, type MentionItem } from '../../../components/ui/InlinePromptInput';
import { VoiceInputControl, VoiceInputHandle, VoiceMode } from '../../../components/ui/VoiceInputControl';
import { extractBaseName } from '../../../utils/filePath';
import { AttachmentStagingDeck, StagedAttachment } from './AttachmentStagingDeck';
import { EngineReconnectNotice } from './EngineReconnectNotice';
import { ApprovalTabs, usePendingApprovals } from './ApprovalTabs';
import { findTextRange, flashTextRange } from '../utils/textRange';
import { serializeStagedAttachments } from '../utils/attachmentSerializer';
import { chatComposerOptions } from '../utils/chatRequest';
import { activeChatControls } from '../../../store/chat/activeChatControls';
import { useChatControlsStore } from '../../../store/chat/useChatControlsStore';
import { ChatSettingsDialog } from './ChatSettingsDialog';
import { ChatApprovalPicker } from './ChatApprovalPicker';
import { groupByFamily, useModelLogos, type ModelFamily } from './ChatModelLogo';
import { useChatPreviewOptions, type ChatPreviewOptionsRef } from '../hooks/useChatPreviewOptions';
const { Send, Square, FileCode, FileText, Plus, ChevronDown, Mic, Zap, Sparkles, Globe, Brain, Image: ImageIcon, Video, X, Clock, ChevronRight, UploadCloud, Link: LinkIcon, Layers, FolderUp, Database, BookOpen, ZapOff, Telescope, CornerDownRight, Check, AlignLeft, AlignJustify, Box, Server, Info, SlidersHorizontal, Trash2, Pencil, Flame, Wand2, Cloud } = AnimatedIcons;

const DynamicToolIcon: React.FC<{ iconSvg?: string | null; fallback: React.ReactNode; className?: string }> = ({ iconSvg, fallback, className = "w-3.5 h-3.5" }) => {
    if (iconSvg) {
        return (
            <span
                className={`inline-flex items-center justify-center shrink-0 ${className} [&>svg]:w-full [&>svg]:h-full [&>svg]:max-w-full [&>svg]:max-h-full`}
                dangerouslySetInnerHTML={{ __html: iconSvg }}
            />
        );
    }
    return <>{fallback}</>;
};

/**
 * Icons of the "+" menu rows: all from the one animated Lucide set, so they share one size (16px, next to 12px
 * text), one colour and the row-hover animation (the old mix of Lottie and Lucide icons differed in all three).
 */
const menuIcon = (Icon: React.ComponentType<any>) => {
    const Wrapped = createAnimateIconsIcon(Icon);
    const MenuRowIcon = () => <Wrapped size={16} className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />;
    return MenuRowIcon;
};
const MenuIcon = {
    Upload: menuIcon(AnimateLucide.CloudUploadIcon),
    Skills: menuIcon(AnimateLucide.LayersIcon),
    Plugins: menuIcon(AnimateLucide.BoxIcon),
    Connectors: menuIcon(AnimateLucide.PlugIcon),
    Thinking: menuIcon(AnimateLucide.BrainIcon),
    Settings: menuIcon(AnimateLucide.SlidersHorizontalIcon),
};

function formatBytes(bytes?: number | null) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}


const formatModelName = (rawFilename: string) => {
    if (!rawFilename) return { fullName: 'Unknown Model', shortName: 'Unknown' };

    // Split by colon (Format: name:parameters:architecture:quantization)
    const parts = rawFilename.split(':');

    const formatString = (str: string) => {
        let name = str.replace(/[-_]/g, ' ');
        return name.split(' ').map(word => {
            if (!word) return '';
            if (word.toLowerCase() === 'r1') return 'R1';
            if (word.match(/^[e]?\d+(\.\d+)?b$/i)) return word.toUpperCase();
            if (word.match(/^v\d+$/i)) return word.toUpperCase(); // V2, V3
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        }).join(' ');
    };

    const shortName = formatString(parts[0] || 'Unknown');
    let fullName = shortName;

    if (parts.length > 1) {
        const paramStr = parts[1].toLowerCase();
        if (paramStr !== 'unknown' && paramStr !== 'gguf' && paramStr !== 'onnx' && !paramStr.match(/^[qf]\d+/)) {
            fullName = `${shortName} ${formatString(parts[1])}`;
        }
    }

    return { fullName, shortName: fullName }; // Return fullName for both as requested
};

const getSkillIcon = (skill: string) => {
    switch (skill) {
        case 'Think Deep': return <Brain className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Think Lite': return <Zap className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Long Answer': return <AlignJustify className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Short Answer': return <AlignLeft className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Web Search': return <Globe className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        case 'Deep Research': return <Telescope className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
        default: return <Sparkles className="w-4 h-4 @lg/chat:w-3.5 @lg/chat:h-3.5 text-[var(--accent-color)]" />;
    }
};

const checkModelVisionSupport = (modelId: string, map?: Record<string, any>): boolean => {
    if (!modelId) return false;
    if (map && map[modelId]) {
        const detail = map[modelId];
        if (detail.metadata?.capabilities?.vision === true) return true;
        if (detail.extra_files?.some((f: string) => f.toLowerCase().includes('mmproj'))) return true;
        if (detail.supported_tasks?.includes('vision')) return true;
        if (detail.metadata?.inputs?.some((i: any) => (i.type === 'image' || i.type === 'vision') && i.available === true)) return true;
    }
    const lower = modelId.toLowerCase();
    if (lower.includes('-vl') || lower.includes('-vision') || lower.includes('llava') || lower.includes('qwen2-vl') || lower.includes('minicpm-v')) {
        return true;
    }
    return false;
};

interface ChatInputProps {
    previewOptionsRef?: ChatPreviewOptionsRef;
    /** Owned SDK chat currently supports text with model defaults, not the main agent/tool path. */
    textOnly?: boolean;
    inputValue: string;
    setInputValue: (val: string) => void;
    handleSendMessage: (customText?: string, options?: import('../../../core/engine').SendChatOptions) => void | boolean | Promise<void>;
    replyingTo?: { text: string; messageIndex: number; type?: 'message' | 'selection' } | null;
    setReplyingTo?: (val: { text: string; messageIndex: number; type?: 'message' | 'selection' } | null) => void;
    /** Your last message being edited: its text fills the input, and an Edit tab sits above it */
    editing?: { text: string; messageIndex: number } | null;
    onCancelEdit?: () => void;
    isFloating?: boolean;
    isStreaming?: boolean;
    onStopStreaming?: () => void;
    /** Private chat: the box gets a dashed border so the mode is visible while typing */
    isPrivate?: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({
    previewOptionsRef,
    textOnly = false,
    inputValue,
    setInputValue,
    handleSendMessage,
    replyingTo,
    setReplyingTo,
    editing,
    onCancelEdit,
    isFloating = false,
    isStreaming = false,
    onStopStreaming,
    isPrivate = false
}) => {
    const [isAttachOpen, setIsAttachOpen] = useState(false);
    const [isModelOpen, setIsModelOpen] = useState(false);
    const [isVoiceActive, setIsVoiceActive] = useState(false);
    const [voiceMode, setVoiceMode] = useState<VoiceMode>(() => {
        try {
            const saved = localStorage.getItem('cluaiz_voice_mode');
            if (saved === 'record_send' || saved === 'live_interaction') return saved;
        } catch { }
        return 'record_send';
    });
    const [voiceFrequency, setVoiceFrequency] = useState(0);
    // Microphone text: what was in the box when the microphone started + what has been heard
    const dictationBaseRef = useRef('');
    const voiceInputRef = useRef<VoiceInputHandle>(null);
    // Voice mode turn spoken while an answer was being written: sent once that answer has stopped
    const pendingTurnRef = useRef<string | null>(null);

    const replaceInputText = (text: string) => {
        inlineInputRef.current?.clear();
        if (text) inlineInputRef.current?.insertText(text);
        setInputValue(text);
    };
    // Edit from a message's menu: the input takes that message's text, ready to change and send
    useEffect(() => {
        if (!editing) return;
        replaceInputText(editing.text);
        inlineInputRef.current?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per message chosen for editing
    }, [editing?.messageIndex, editing?.text]);
    const withBase = (heard: string) => [dictationBaseRef.current.trim(), heard.trim()].filter(Boolean).join(' ');

    const sendVoiceTurn = (text: string) => {
        replaceInputText(text);
        dictationBaseRef.current = '';
        // Let the input box take the text before it is read for sending
        setTimeout(() => handleSendWithAttachments(), 0);
    };

    const handleVoiceTurn = (heard: string) => {
        const text = withBase(heard);
        if (!text) return;
        if (isStreaming) {
            // A new turn replaces the answer still being written
            pendingTurnRef.current = text;
            onStopStreaming?.();
            return;
        }
        sendVoiceTurn(text);
    };

    useEffect(() => {
        if (!isStreaming && pendingTurnRef.current) {
            const text = pendingTurnRef.current;
            pendingTurnRef.current = null;
            sendVoiceTurn(text);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isStreaming]);

    const [modelTextWidth, setModelTextWidth] = useState(200);
    const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
    const [isEffortMenuOpen, setIsEffortMenuOpen] = useState(false);
    const [isThinkModeMenuOpen, setIsThinkModeMenuOpen] = useState(false);
    const [thinkMode, setThinkMode] = useState<'auto' | 'on' | 'off'>('auto');
    const [effort, setEffort] = useState<string | number>('auto');
    const [budgetMessage, setBudgetMessage] = useState('');
    const [isSkillsMenuOpen, setIsSkillsMenuOpen] = useState(false);
    const [isPluginsMenuOpen, setIsPluginsMenuOpen] = useState(false);
    const [isMcpMenuOpen, setIsMcpMenuOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [wrapThreshold, setWrapThreshold] = useState<number>(Number.MAX_SAFE_INTEGER);
    const [isPromptBarEffortOpen, setIsPromptBarEffortOpen] = useState(false);
    const effortRef = useRef<HTMLDivElement>(null);
    const sparkCanvasRef = useRef<HTMLCanvasElement>(null);
    const typingEnergyRef = useRef({ energy: 0, strokes: 0 });
    const sparkBurstUntilRef = useRef<number>(0);
    const triggerSparkBurst = (durationMs = 2000) => {
        sparkBurstUntilRef.current = performance.now() + durationMs;
    };

    // Inline Prompt Input Ref (Text + Embedded Context Chips)
    const inlineInputRef = useRef<InlinePromptInputHandle>(null);

    // Real Staged File Attachments & Pasted Snippets State (Above Input Deck)
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([]);

    // Dynamic Local Path Chips (Folder / File drag-and-drop & context pills)
    const [pathChips, setPathChips] = useState<{ id: string; rawPath: string; isFolder: boolean; name: string; lineRange?: string }[]>([]);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    // Installed tools come through the shared components API facade.
    const toolConnection = useConnectionStore(state => `${state.protocol}:${state.getBaseUrl()}`);

    // [P35] Codex Pending Queue & Steer State
    const [pendingQueue, setPendingQueue] = useState<Array<{
        id: string;
        text: string;
        options: import('../../../core/engine').SendChatOptions;
    }>>([]);

    const pendingQueueRef = useRef(pendingQueue);
    // Tool calls of this chat waiting for the user's yes or no, shown as cards on the input
    const pendingApprovals = usePendingApprovals();
    pendingQueueRef.current = pendingQueue;

    const handleSendMessageRef = useRef(handleSendMessage);
    handleSendMessageRef.current = handleSendMessage;

    const prevStreamingRef = useRef(isStreaming);
    const dispatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // [P5] Reliable auto-dispatch on stream completion:
    // Does NOT depend on pendingQueue or handleSendMessage so state re-renders never clear the dispatch timer!
    useEffect(() => {
        if (prevStreamingRef.current && !isStreaming && pendingQueueRef.current.length > 0) {
            const nextItem = pendingQueueRef.current[0];
            setPendingQueue(prev => prev.filter(q => q.id !== nextItem.id));

            if (dispatchTimerRef.current) {
                clearTimeout(dispatchTimerRef.current);
            }
            dispatchTimerRef.current = setTimeout(() => {
                dispatchTimerRef.current = null;
                handleSendMessageRef.current(nextItem.text, nextItem.options);
            }, 120);
        }
        prevStreamingRef.current = isStreaming;
    }, [isStreaming]);

    useEffect(() => {
        return () => {
            if (dispatchTimerRef.current) {
                clearTimeout(dispatchTimerRef.current);
            }
        };
    }, []);

    const handleSteer = (item: { id: string; text: string; options: import('../../../core/engine').SendChatOptions }) => {
        onStopStreaming?.();
        setPendingQueue(prev => prev.filter(q => q.id !== item.id));
        setTimeout(() => {
            handleSendMessage(item.text, item.options);
        }, 150);
    };

    const handleRemoveQueued = (id: string) => {
        setPendingQueue(prev => prev.filter(q => q.id !== id));
    };

    // [P3] Edit queued prompt: pop from queue, restore to input, focus input
    const handleEditQueued = (item: { id: string; text: string }) => {
        handleRemoveQueued(item.id);
        replaceInputText(item.text);
        inlineInputRef.current?.focus();
    };

    const [backendTools, setBackendTools] = useState<{
        skills: { id: string; name: string; icon_svg?: string | null }[];
        plugins: { id: string; name: string; icon_svg?: string | null }[];
        mcp: { id: string; name: string; icon_svg?: string | null }[];
    }>({
        skills: [],
        plugins: [],
        mcp: []
    });

    useEffect(() => {
        const controller = new AbortController();
        setBackendTools({ skills: [], plugins: [], mcp: [] });
        const fetchTools = async () => {
            try {
                const data = await componentsApi.listComponents(undefined, controller.signal);
                if (controller.signal.aborted) return;
                const parseItems = (cat: ToolKind) => data.rich[cat].map(item => ({
                    id: item.id, name: item.name, icon_svg: item.icon_svg ?? null,
                }));
                setBackendTools({ skills: parseItems('skill'), plugins: parseItems('plugin'), mcp: parseItems('mcp') });
            } catch (err) {
                if (!controller.signal.aborted) console.warn('[ChatInput] Tool catalog unavailable:', err);
            }
        };
        fetchTools();
        return () => controller.abort();
    }, [toolConnection]);

    // Logos for the Skills / Plugins / Connectors menus: the Engine's list has no icon for most tools, so the
    // published package's logo (the same one the Toolkit cards show) is used, matched by id.
    const toolPackages = useToolPackages();
    const toolPackageById = useMemo(() => new Map<string, ToolPackage>(
        toolPackages.packages.filter(item => item.tool).map(item => [item.id, item])), [toolPackages.packages]);
    const toolLogo = (id: string, iconSvg: string | null | undefined, fallback: React.ReactNode) => {
        if (iconSvg) return <DynamicToolIcon iconSvg={iconSvg} fallback={fallback} />;
        const item = toolPackageById.get(id);
        const url = item?.tool ? catalogueImage(item.details?.icon ?? '', item.tool.manifest) ?? '' : '';
        return url ? <ThemedLogo url={url} boxed={false} className="w-3.5 h-3.5 shrink-0" fallback={fallback} /> : <>{fallback}</>;
    };

    // Typing "@" in the input lists every installed skill, plugin and connector (the same lists as the "+" menu)
    const mentionItems = useMemo<MentionItem[]>(() => [
        ...backendTools.skills.map(item => ({ id: item.id, name: item.name, kind: 'Skill', icon: toolLogo(item.id, item.icon_svg, <Layers className="w-3.5 h-3.5 shrink-0" />) })),
        ...backendTools.plugins.map(item => ({ id: item.id, name: item.name, kind: 'Plugin', icon: toolLogo(item.id, item.icon_svg, <Box className="w-3.5 h-3.5 shrink-0" />) })),
        ...backendTools.mcp.map(item => ({ id: item.id, name: item.name, kind: 'Connector', icon: toolLogo(item.id, item.icon_svg, <Server className="w-3.5 h-3.5 shrink-0" />) })),
    ], [backendTools, toolPackageById]); // eslint-disable-line react-hooks/exhaustive-deps

    const isWebSearchInstalled = backendTools.plugins.some(p => p.id === 'web-search' || p.name.toLowerCase().includes('search')) || backendTools.skills.some(s => s.id === 'web-search');
    const isDeepResearchInstalled = backendTools.plugins.some(p => p.id === 'deep-research' || p.name.toLowerCase().includes('deep')) || backendTools.skills.some(s => s.id === 'deep-research');

    // The chip of a picked tool shows the same logo as its row in the "@" list and the "+" menu (the tool's own
    // icon, else its published package logo); a generic sparkle only for names that are no installed tool
    const getSelectedToolIcon = (name: string) => {
        const skill = backendTools.skills.find(t => t.name === name || t.id === name);
        if (skill) return toolLogo(skill.id, skill.icon_svg, <Layers className="w-3.5 h-3.5 shrink-0" />);
        const plugin = backendTools.plugins.find(t => t.name === name || t.id === name);
        if (plugin) return toolLogo(plugin.id, plugin.icon_svg, <Box className="w-3.5 h-3.5 shrink-0" />);
        const connector = backendTools.mcp.find(t => t.name === name || t.id === name);
        if (connector) return toolLogo(connector.id, connector.icon_svg, <Server className="w-3.5 h-3.5 shrink-0" />);
        return getSkillIcon(name);
    };

    // Strict format whitelists: zero archives (.zip, .tar), zero executables (.exe)
    const BASE_DOC_AND_CODE_ACCEPT = ".pdf,.docx,.doc,.txt,.md,.csv,.json,.toml,.yaml,.yml,.rs,.ts,.tsx,.js,.jsx,.py,.c,.cpp,.h,.go,.html,.css,.sql,.sh,.log";
    const VISION_MEDIA_ACCEPT = ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/*";
    const BANNED_ARCHIVE_OR_BINARY_REGEX = /\.(zip|tar|gz|tgz|rar|7z|bz2|xz|exe|msi|bin|dll|iso|dmg|apk|sys)$/i;

    const handleStageFiles = (files: FileList | any[] | any) => {
        if (textOnly) { toast.info('Extension shared chat currently accepts text only.'); return; }
        if (!files || files.length === 0) return;
        const rawFiles = Array.from(files);

        const rejectedBanned: string[] = [];
        const rejectedVisuals: string[] = [];
        const acceptedFiles: any[] = [];

        for (const file of rawFiles as any[]) {
            const name = (file?.name as string) || 'attachment';
            const type = (file?.type as string) || '';

            // Reject archives (.zip, .tar) and executable binaries (.exe)
            if (BANNED_ARCHIVE_OR_BINARY_REGEX.test(name)) {
                rejectedBanned.push(name);
                continue;
            }

            const isImg = type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico)$/i.test(name);
            const isVid = type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm)$/i.test(name);

            if ((isImg || isVid) && !isVisionSupported) {
                rejectedVisuals.push(name);
            } else {
                acceptedFiles.push(file);
            }
        }

        if (rejectedBanned.length > 0) {
            toast.error(
                `Archive and executable files (.zip, .exe, etc.) are not supported. Only documents and supported model media can be attached.`,
                { duration: 4500 }
            );
        }

        if (rejectedVisuals.length > 0) {
            toast.error(
                `"${currentModel?.shortName || 'Selected model'}" does not support visual attachments. Select a vision model (e.g. Gemma with mmproj) to process images.`,
                { duration: 4500 }
            );
        }

        if (acceptedFiles.length === 0) return;

        const newAttachments: StagedAttachment[] = acceptedFiles.map((file: any) => {
            const name = file.name || 'attachment';
            const size = typeof file.size === 'number' ? file.size : 0;
            const type = file.type || '';
            const isImg = type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico)$/i.test(name);
            const isVid = type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm)$/i.test(name);
            let previewUrl: string | undefined = undefined;
            if ((isImg || isVid) && typeof URL !== 'undefined' && URL.createObjectURL) {
                try {
                    previewUrl = URL.createObjectURL(file as Blob);
                } catch { }
            }
            return {
                id: `${name}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                name,
                size,
                type: type || 'application/octet-stream',
                file: typeof file === 'object' ? file : undefined,
                previewUrl
            };
        });
        setStagedAttachments(prev => [...newAttachments, ...prev]);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        handleStageFiles(files);
        e.target.value = '';
        setIsAttachOpen(false);
    };

    const handleRemoveAttachment = (id: string) => {
        setStagedAttachments(prev => {
            const target = prev.find(a => a.id === id);
            if (target?.previewUrl) {
                try { URL.revokeObjectURL(target.previewUrl); } catch { }
            }
            return prev.filter(a => a.id !== id);
        });
    };

    /** A text staged as an attachment: pasted text, or context another screen hands the chat (`name` titles it) */
    const handlePasteLargeText = (text: string, name?: string) => {
        if (textOnly) return false; // Keep pasted text in the editor; do not convert it to an attachment.
        const lines = text.split('\n').length;
        const snippetId = `snippet-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
        const firstLine = text.trim().split('\n')[0].slice(0, 24);
        const snippetName = name || (firstLine ? `Pasted: "${firstLine}..."` : `Pasted Document (${lines} lines)`);

        const newSnippet: StagedAttachment = {
            id: snippetId,
            name: snippetName,
            size: new Blob([text]).size,
            type: 'text/plain',
            isPastedText: true,
            pastedContent: text,
            lineCount: lines
        };
        setStagedAttachments(prev => [newSnippet, ...prev]);
        return true;
    };

    const handleExpandPastedText = (item: StagedAttachment) => {
        if (item.pastedContent) {
            inlineInputRef.current?.insertText(item.pastedContent);
            setStagedAttachments(prev => prev.filter(a => a.id !== item.id));
        }
    };

    // Engine State for Think Mode
    const booster = useEngineStore(s => s.booster);
    const updateBooster = useEngineStore(s => s.updateBooster);
    const permissions = useEngineStore(s => s.permissions);
    useChatPreviewOptions(previewOptionsRef, inlineInputRef, permissions?.chat_models?.text, thinkMode, effort);
    const installedModelsMap = useEngineStore(s => s.installedModelsMap);
    const fetchStatus = useEngineStore(s => s.fetchStatus);
    const initEngineSettings = useEngineStore(s => s.initEngineSettings);
    const isEngineOnline = Boolean(permissions);

    // Effort and thinking mode start from the user's saved defaults (engine settings)
    useEffect(() => {
        if (booster?.reasoning_effort !== undefined) setEffort(booster.reasoning_effort);
        setBudgetMessage((booster?.reasoning_budget_message ?? '').trim());
        const savedThink = String(booster?.think_mode || '').toLowerCase();
        if (savedThink === 'auto' || savedThink === 'on' || savedThink === 'off') setThinkMode(savedThink);
    }, [booster?.reasoning_effort, booster?.think_mode, booster?.reasoning_budget_message]);

    // Choosing an effort updates local state and saves silently to engine optimization booster (no toast spam)
    const chooseEffort = (value: string | number) => {
        setEffort(value);
        triggerSparkBurst(2000);
        useEngineStore.setState(state => ({
            booster: state.booster ? { ...state.booster, reasoning_effort: value } : null
        }));
        optimizationApi.updateBooster({ reasoning_effort: value }).catch(err => {
            console.warn('[ChatInput] Silent effort sync failed:', err);
        });
    };

    // Saved setting; empty = nothing is written when the thinking budget runs out
    const saveBudgetMessage = () => {
        const text = budgetMessage.trim();
        if (updateBooster) updateBooster('reasoning_budget_message', text === '' ? null : ` ${text}`);
    };

    const addPathChip = (rawPath: string, isFolder: boolean, name?: string, lineRange?: string) => {
        if (!rawPath || rawPath.startsWith('http://') || rawPath.startsWith('https://')) return;
        const cleanPath = rawPath.trim();
        inlineInputRef.current?.insertChip({
            type: isFolder ? 'folder' : 'file',
            name: name || extractBaseName(cleanPath),
            rawPath: cleanPath,
            lineRange
        });
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingOver(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (textOnly) { setIsDraggingOver(false); return; }
        e.stopPropagation();
        setIsDraggingOver(false);

        // 0. Dragged pasted-text snippet from staging deck back into input
        const pastedSnippet = e.dataTransfer.getData('application/cluaiz-pasted-text');
        const snippetId = e.dataTransfer.getData('application/cluaiz-snippet-id');
        if (pastedSnippet) {
            inlineInputRef.current?.insertText(pastedSnippet);
            if (snippetId) {
                handleRemoveAttachment(snippetId);
            }
            return;
        }

        // 1. Check custom application/cluaiz-path from workspace tree
        const customData = e.dataTransfer.getData('application/cluaiz-path');
        if (customData) {
            try {
                const parsed = JSON.parse(customData);
                if (parsed.path) {
                    addPathChip(parsed.path, Boolean(parsed.isFolder), parsed.name);
                    return;
                }
            } catch (err) { }
        }

        // 2. Check dropped files from OS -> Stage in AttachmentStagingDeck
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleStageFiles(e.dataTransfer.files);
            return;
        }

        // 3. Check plain text
        const text = e.dataTransfer.getData('text/plain');
        if (text) {
            const trimmed = text.trim();
            if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') &&
                (trimmed.match(/^[a-zA-Z]:[\\/]/) || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('.\\'))) {
                addPathChip(trimmed, false);
            } else {
                inlineInputRef.current?.insertText(trimmed);
                if (snippetId) {
                    handleRemoveAttachment(snippetId);
                }
            }
        }
    };

    // Global listener for code selection "Ask AI" context injection
    useEffect(() => {
        if (textOnly) return;
        const handleInsertContext = (e: any) => {
            const detail = e.detail;
            if (!detail) return;
            if (typeof detail.text === 'string') {
                handlePasteLargeText(detail.text, detail.name);
            } else if (detail.path) {
                addPathChip(detail.path, Boolean(detail.isFolder), detail.name, detail.lineRange);
            }
            inlineInputRef.current?.focus();
        };
        document.addEventListener('insert-chat-context', handleInsertContext);
        return () => document.removeEventListener('insert-chat-context', handleInsertContext);
    }, [textOnly]);

    const handlePromptSubmit = async (
        serializedText: string,
        contextData: {
            files: { path: string; lineRange?: string; name: string }[];
            skills: string[];
        }
    ) => {
        if (textOnly && (contextData.files.length || contextData.skills.length || stagedAttachments.length)) {
            toast.info('Extension shared chat currently accepts text only.');
            return;
        }
        if (!serializedText.trim() && contextData.files.length === 0 && contextData.skills.length === 0 && stagedAttachments.length === 0) return;
        if (!isEngineOnline) {
            toast.error('Cluaiz Engine is offline. Start engine to chat.');
            return;
        }

        const promptText = serializedText.trim();
        let finalParts: import('../../../api/engine/chat/chat.types').ChatMessagePart[] | undefined = undefined;
        let attachmentsMeta: Array<{ name: string; size?: number; type?: string; previewUrl?: string }> | undefined = undefined;

        if (stagedAttachments.length > 0) {
            try {
                const serializedResult = await serializeStagedAttachments(stagedAttachments, promptText);
                finalParts = serializedResult.parts;
                attachmentsMeta = serializedResult.attachmentsMeta || stagedAttachments.map(a => ({
                    name: a.name,
                    size: a.size,
                    type: a.type,
                    previewUrl: a.previewUrl
                }));
            } catch (err) {
                console.error('[ChatInput] Attachment serialization error:', err);
                toast.error('Failed to prepare attachments.');
                return;
            }
        }

        const options: import('../../../core/engine').SendChatOptions = {
            ...chatComposerOptions(chatRequestModel(permissions?.chat_models?.text), thinkMode, effort, contextData.skills, activeChatControls()),
            parts: finalParts,
            attachments: attachmentsMeta
        };

        if (isStreaming) {
            // [P35] Instead of blocking toast, enqueue into pending queue
            setPendingQueue(prev => [
                ...prev,
                {
                    id: `queue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    text: promptText,
                    options,
                }
            ]);
            setInputValue('');
            setStagedAttachments([]);
            inlineInputRef.current?.clear();
            return;
        }

        triggerSparkBurst(2200);
        if (handleSendMessage(promptText, options) === false) return;
        setInputValue('');
        setStagedAttachments([]);
        inlineInputRef.current?.clear();
    };

    const handleSendWithAttachments = () => {
        const content = inlineInputRef.current?.getSerializedContent();
        if (content) {
            handlePromptSubmit(content.text, { files: content.files, skills: content.skills });
        } else if (stagedAttachments.length > 0) {
            handlePromptSubmit('', { files: [], skills: [] });
        }
    };


    // Auto-fetch settings if not already fetched
    useEffect(() => {
        if (fetchStatus === 'idle') {
            initEngineSettings();
        }
    }, [fetchStatus, initEngineSettings]);

    const chatModels = useChatModels();
    const activeModelId = permissions?.chat_models?.text || '';
    const modelLogos = useModelLogos();
    const modelOptions = chatModels.models.map(model => ({ id: model.id, ...formatModelName(model.id) }));

    // Calculate model text width based on real-time screen width and selected chips
    useEffect(() => {
        const calculateWidth = () => {
            const screenWidth = window.innerWidth;
            // Reserve enough width for UI elements (Plus, Mic, Send, Gaps, and Container Padding)
            // Increased to 260 to guarantee items never wrap to the next line.
            const fixedUiWidth = 260;
            // Approximate width per selected chip
            const widthPerChip = 65;

            let calculatedWidth = screenWidth - fixedUiWidth - (selectedSkills.length * widthPerChip);

            if (calculatedWidth < 40) calculatedWidth = 40;
            if (calculatedWidth > 200) calculatedWidth = 200;

            setModelTextWidth(calculatedWidth);
        };

        calculateWidth();
        window.addEventListener('resize', calculateWidth);
        return () => window.removeEventListener('resize', calculateWidth);
    }, [selectedSkills.length]);

    // Provider models come from the Engine's providers; the chosen one is sent as the request's model.
    const cloudProviders = useProvidersStore(state => state.providers);
    const cloudCatalogue = useProvidersStore(state => state.catalogue);
    const cloudModels = providerChatModels(cloudProviders, cloudCatalogue);
    const chosenCloudModel = useProvidersStore(state => state.chatModel);
    const activeCloudModel = cloudModels.find(m => m.model === chosenCloudModel);
    const connectionKey = useConnectionStore(state => state.getBaseUrl());
    useEffect(() => { void useProvidersStore.getState().refresh(); }, [connectionKey]);
    // Opening the dropdown reads both lists again, so a model installed or a provider added a moment ago is there
    useEffect(() => { if (isModelOpen) { void useProvidersStore.getState().refresh(); chatModels.reload(); } }, [isModelOpen]); // eslint-disable-line react-hooks/exhaustive-deps
    const [modelQuery, setModelQuery] = useState('');
    const modelListRef = useRef<HTMLDivElement>(null);
    // On open: clear the search and bring the chosen model into view, so it is never hidden below the fold
    useEffect(() => {
        if (!isModelOpen) return;
        setModelQuery('');
        requestAnimationFrame(() => modelListRef.current?.querySelector('[data-chosen-model="true"]')?.scrollIntoView({ block: 'nearest' }));
    }, [isModelOpen]);
    /** Toolkit → AI Models, on the local catalogue (install) or the cloud providers (add a key) */
    const openModelsPage = (place: 'local' | 'cloud') => {
        setIsModelOpen(false);
        useModelCatalogueStore.getState().setPlace(place); useModelCatalogueStore.getState().setListing('browse');
        openToolkitSection('models');
    };
    const selectCloudModel = (id: string) => {
        useProvidersStore.getState().setChatModel(id);
        setIsModelOpen(false);
    };

    const currentModel = activeCloudModel
        ? {
            id: activeCloudModel.model,
            fullName: activeCloudModel.model,
            shortName: activeCloudModel.id,
            isCloud: true,
          }
        : {
            ...(modelOptions.find(m => m.id === activeModelId) || {
                id: '',
                fullName: chatModels.error || 'Select a chat model',
                shortName: chatModels.loading ? 'Loading models…' : chatModels.error ? 'Models unavailable' : 'Select model',
            }),
            isCloud: false,
          };

    const [isVisionSupported, setIsVisionSupported] = useState<boolean>(() => {
        return checkModelVisionSupport(currentModel?.id || activeModelId, installedModelsMap);
    });

    useEffect(() => {
        let isMounted = true;
        const modelId = currentModel?.id;
        if (!modelId || modelId === 'default' || modelId === 'Unknown Model') return;

        const fastCheck = checkModelVisionSupport(modelId, installedModelsMap);
        setIsVisionSupported(fastCheck);

        systemApi.planExecution({ model: modelId })
            .then(plan => {
                if (!isMounted || !plan) return;
                const imageInput = (plan as any).model_info?.inputs?.find((i: any) => i.type === 'image');
                if (imageInput) {
                    setIsVisionSupported(Boolean(imageInput.available));
                }
            })
            .catch(() => { });

        return () => { isMounted = false; };
    }, [currentModel?.id, installedModelsMap]);

    // Automatically remove visual attachments if user switches to a text-only model
    useEffect(() => {
        if (!isVisionSupported && stagedAttachments.length > 0) {
            const hasVisual = stagedAttachments.some(a => a.type.startsWith('image/') || a.type.startsWith('video/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico|mp4|mov|avi|mkv|webm)$/i.test(a.name));
            if (hasVisual) {
                setStagedAttachments(prev => prev.filter(a => !a.type.startsWith('image/') && !a.type.startsWith('video/') && !/\.(png|jpe?g|webp|gif|svg|bmp|ico|mp4|mov|avi|mkv|webm)$/i.test(a.name)));
                toast.info(`Removed visual attachments: "${currentModel.shortName}" is a text-only model.`);
            }
        }
    }, [isVisionSupported, currentModel.shortName]);

    const attachMenuRef = useRef<HTMLDivElement>(null);
    const attachButtonRef = useRef<HTMLButtonElement>(null);
    const modelRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const thinkingRef = useRef<HTMLDivElement>(null);
    const recentRef = useRef<HTMLDivElement>(null);

    // Close attachment, model, and thinking dropdowns on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (
                isAttachOpen &&
                attachMenuRef.current &&
                !attachMenuRef.current.contains(target) &&
                attachButtonRef.current &&
                !attachButtonRef.current.contains(target)
            ) {
                setIsAttachOpen(false);
                setIsEffortMenuOpen(false);
                setIsThinkModeMenuOpen(false);
                setIsSkillsMenuOpen(false);
                setIsPluginsMenuOpen(false);
                setIsMcpMenuOpen(false);
            }
            if (modelRef.current && !modelRef.current.contains(target)) {
                setIsModelOpen(false);
            }
            if (effortRef.current && !effortRef.current.contains(target)) {
                setIsPromptBarEffortOpen(false);
            }
        };
        if (isAttachOpen || isModelOpen || isPromptBarEffortOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isAttachOpen, isModelOpen, isPromptBarEffortOpen]);

    // Auto-expand exactly when the scrollbar triggers (scrollHeight > clientHeight)
    useEffect(() => {
        if (!textareaRef.current || isExpanded) return;

        const checkScrollbar = () => {
            const el = textareaRef.current;
            if (el && el.scrollHeight > el.clientHeight && el.clientHeight > 0) {
                setIsExpanded(true);
            }
        };

        // Check immediately
        checkScrollbar();

        // Observe for dimensions change (e.g. window resize causing squish)
        const observer = new ResizeObserver(() => {
            checkScrollbar();
        });

        observer.observe(textareaRef.current);

        return () => observer.disconnect();
    }, [isExpanded]);

    const toggleSkill = (skill: string) => {
        inlineInputRef.current?.insertChip({
            type: 'skill',
            name: skill,
            icon: getSelectedToolIcon(skill)
        });
        setSelectedSkills(prev => {
            if (prev.includes(skill)) return prev.filter(s => s !== skill);
            return [...prev, skill];
        });
        setIsAttachOpen(false);
    };


    const removeSkill = (skill: string) => {
        setSelectedSkills(prev => prev.filter(s => s !== skill));
    };

    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const openSubmenu = (menu: 'skills' | 'plugins' | 'mcp' | 'effort' | 'think_mode') => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
            setIsSkillsMenuOpen(menu === 'skills');
            setIsPluginsMenuOpen(menu === 'plugins');
            setIsMcpMenuOpen(menu === 'mcp');
            setIsEffortMenuOpen(menu === 'effort');
            setIsThinkModeMenuOpen(menu === 'think_mode');
        }, 120);
    };

    const closeAllSubmenus = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
            setIsSkillsMenuOpen(false);
            setIsPluginsMenuOpen(false);
            setIsMcpMenuOpen(false);
            setIsEffortMenuOpen(false);
            setIsThinkModeMenuOpen(false);
        }, 120);
    };

    const closeAllSubmenusImmediate = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setIsSkillsMenuOpen(false);
        setIsPluginsMenuOpen(false);
        setIsMcpMenuOpen(false);
        setIsEffortMenuOpen(false);
        setIsThinkModeMenuOpen(false);
    };

    const attachmentMenu = (
        <div
            ref={attachMenuRef}
            className="absolute bottom-[calc(100%+8px)] left-0 w-56 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 z-50 flex flex-col gap-0.5"
            onMouseLeave={closeAllSubmenus}
        >
            {/* Real File Upload */}
            <button
                onClick={() => {
                    fileInputRef.current?.click();
                    setIsAttachOpen(false);
                }}
                onMouseEnter={closeAllSubmenusImmediate}
                className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
            >
                <div className="flex items-center gap-2.5">
                    <MenuIcon.Upload />
                    <span>Upload File</span>
                </div>
                {!isVisionSupported && (
                    <span className="text-px-9 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] font-mono">
                        Docs only
                    </span>
                )}
            </button>

            <div className="h-px bg-[var(--border-color)] my-1 mx-2" onMouseEnter={closeAllSubmenusImmediate} />

            {/* Real Dynamic Skills Submenu */}
            <div className={`relative ${isSkillsMenuOpen ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('skills')}>
                <button
                    className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                >
                    <div className="flex items-center gap-2.5">
                        <MenuIcon.Skills />
                        Skills
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>

                {isSkillsMenuOpen && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                            {backendTools.skills.length === 0 ? (
                                <div className="p-2.5 text-px-11 text-[var(--text-muted)] text-center italic">No skills installed</div>
                            ) : (
                                backendTools.skills.map(sk => (
                                    <button
                                        key={sk.id}
                                        onClick={() => toggleSkill(sk.name)}
                                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2.5 truncate">
                                            {toolLogo(sk.id, sk.icon_svg, <Layers className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                            <span className="truncate">{sk.name}</span>
                                        </div>
                                        {selectedSkills.includes(sk.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                    </button>
                                ))
                            )}

                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <button
                                onClick={() => {
                                    setIsAttachOpen(false);
                                    openToolkitSection('skills');
                                }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2">
                                    <Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                    <span>Browse Skills</span>
                                </div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Real Dynamic Plugins Submenu */}
            <div className={`relative ${isPluginsMenuOpen ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('plugins')}>
                <button
                    className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                >
                    <div className="flex items-center gap-2.5">
                        <MenuIcon.Plugins />
                        Plugins
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>

                {isPluginsMenuOpen && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                            {/* Web Search */}
                            {isWebSearchInstalled ? (
                                <button
                                    onClick={() => toggleSkill('Web Search')}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <Globe className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                        <span>Web Search</span>
                                    </div>
                                    {selectedSkills.includes('Web Search') && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </button>
                            ) : (
                                <button
                                    disabled
                                    title="Plugin not installed in engine"
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-40 cursor-not-allowed text-left rounded-md select-none"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <Globe className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                        <span>Web Search</span>
                                    </div>
                                    <span className="text-px-9 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)]">Not Installed</span>
                                </button>
                            )}

                            {/* Deep Research */}
                            {isDeepResearchInstalled ? (
                                <button
                                    onClick={() => toggleSkill('Deep Research')}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <Telescope className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                        <span>Deep Research</span>
                                    </div>
                                    {selectedSkills.includes('Deep Research') && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </button>
                            ) : (
                                <button
                                    disabled
                                    title="Plugin not installed in engine"
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-40 cursor-not-allowed text-left rounded-md select-none"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        <Telescope className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                        <span>Deep Research</span>
                                    </div>
                                    <span className="text-px-9 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)]">Not Installed</span>
                                </button>
                            )}

                            {/* Dynamic Installed Plugins */}
                            {backendTools.plugins.filter(pl => pl.id !== 'web-search' && pl.id !== 'deep-research').map(pl => (
                                <button
                                    key={pl.id}
                                    onClick={() => toggleSkill(pl.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(pl.id, pl.icon_svg, <Box className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{pl.name}</span>
                                    </div>
                                    {selectedSkills.includes(pl.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </button>
                            ))}

                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <button
                                onClick={() => {
                                    setIsAttachOpen(false);
                                    openToolkitSection('plugins');
                                }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2">
                                    <Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                    <span>Browse Plugins</span>
                                </div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Real Dynamic MCP Submenu */}
            <div className={`relative ${isMcpMenuOpen ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('mcp')}>
                <button
                    className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                >
                    <div className="flex items-center gap-2.5">
                        <MenuIcon.Connectors />
                        Connectors
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>

                {isMcpMenuOpen && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-56 overflow-y-auto custom-scrollbar">
                            {backendTools.mcp.length === 0 ? (
                                <div className="p-2.5 text-px-11 text-[var(--text-muted)] text-center italic">No connectors (MCP servers) installed</div>
                            ) : (
                                backendTools.mcp.map(mc => (
                                    <button
                                        key={mc.id}
                                        onClick={() => toggleSkill(mc.name)}
                                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2.5 truncate">
                                            {toolLogo(mc.id, mc.icon_svg, <Server className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                            <span className="truncate">{mc.name}</span>
                                        </div>
                                        {selectedSkills.includes(mc.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                    </button>
                                ))
                            )}

                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <button
                                onClick={() => {
                                    setIsAttachOpen(false);
                                    openToolkitSection('mcp');
                                }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2">
                                    <Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                    <span>Browse Connectors</span>
                                </div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Thinking Mode Submenu (Auto / On / Off) */}
            <div className={`relative ${isThinkModeMenuOpen ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('think_mode')}>
                <button
                    type="button"
                    className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                >
                    <div className="flex items-center gap-2.5">
                        <MenuIcon.Thinking />
                        <span>Thinking Mode</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-px-10 text-[var(--accent-color)] uppercase font-mono font-bold">
                            {thinkMode}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    </div>
                </button>

                {isThinkModeMenuOpen && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1.5 flex flex-col gap-0.5">
                            <div className="flex flex-col gap-0.5">
                                {[
                                    { id: 'auto', label: 'Auto', badge: 'Default' },
                                    { id: 'on', label: 'On' },
                                    { id: 'off', label: 'Off' },
                                ].map(item => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => {
                                            setThinkMode(item.id as any);
                                            if (updateBooster) updateBooster('think_mode', item.id);
                                        }}
                                        className={`group w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${thinkMode === item.id
                                            ? 'bg-[var(--bg-secondary)] text-[var(--accent-color)] font-semibold shadow-sm'
                                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--accent-color)]'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="capitalize">{item.label}</span>
                                            {item.badge && (
                                                <span className="text-px-8 px-1 py-0.2 rounded bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 font-mono">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </div>
                                        {thinkMode === item.id && (
                                            <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Every setting of this chat (instructions, creativity, length, advanced) in one window */}
            <div className="my-1 h-px bg-[var(--border-color)]/60" />
            <button type="button" onClick={() => { setIsAttachOpen(false); useChatControlsStore.getState().setPanelOpen(true); }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer">
                <MenuIcon.Settings />
                <span>Chat settings</span>
            </button>
        </div>
    );

    const effortNorm = String(effort).toLowerCase();
    const isMaxEffort = effortNorm === 'max';

    // Dynamic visual styling & particle calibration per effort level (Low -> Medium -> High -> Max)
    const effortConfig = useMemo<{
        label: string;
        Icon: any;
        iconColor: string;
        levelColor: string;
        starOpacity: number;
        particleLimit: number;
        particleSpeed: number;
    }>(() => {
        switch (effortNorm) {
            case 'low':
                return {
                    label: 'Low',
                    Icon: Zap,
                    iconColor: 'text-[var(--text-muted)]',
                    levelColor: 'color-mix(in srgb, var(--text-muted) 85%, transparent)',
                    starOpacity: 0.45,
                    particleLimit: 6,
                    particleSpeed: 0.7
                };
            case 'high':
                return {
                    label: 'High',
                    Icon: Sparkles,
                    iconColor: 'text-[var(--accent-color)]',
                    levelColor: 'color-mix(in srgb, var(--accent-color) 85%, white 15%)',
                    starOpacity: 0.95,
                    particleLimit: 22,
                    particleSpeed: 1.3
                };
            case 'max':
                return {
                    label: 'Max',
                    Icon: Flame,
                    iconColor: 'text-[var(--accent-color)]',
                    levelColor: 'var(--accent-color)',
                    starOpacity: 1.0,
                    particleLimit: 32,
                    particleSpeed: 1.6
                };
            case 'auto':
                return {
                    label: 'Auto',
                    Icon: Wand2,
                    iconColor: 'text-[var(--accent-color)]',
                    levelColor: 'var(--accent-color)',
                    starOpacity: 0.65,
                    particleLimit: 10,
                    particleSpeed: 0.85
                };
            case 'medium':
            default:
                return {
                    label: 'Medium',
                    Icon: Brain,
                    iconColor: 'text-[var(--text-primary)]',
                    levelColor: 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)',
                    starOpacity: 0.75,
                    particleLimit: 14,
                    particleSpeed: 1.0
                };
        }
    }, [effortNorm]);

    const getEffortColor = (eff: string) => {
        const norm = eff.toLowerCase();
        if (norm === 'low') return 'color-mix(in srgb, var(--text-muted) 85%, transparent)';
        if (norm === 'medium') return 'color-mix(in srgb, var(--accent-color) 55%, var(--text-primary) 45%)';
        if (norm === 'high') return 'color-mix(in srgb, var(--accent-color) 85%, white 15%)';
        return 'var(--accent-color)';
    };

    useEffect(() => {
        const canvas = sparkCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let raf = 0;
        let last = performance.now();
        let w = 0;
        let h = 0;
        let due = 0;
        let speed = 1;
        let pulse = 0;

        type Spark = {
            x: number;
            y: number;
            r: number;
            vy: number;
            sway: number;
            phase: number;
            life: number;
            span: number;
        };
        const parts: Spark[] = [];

        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            w = rect.width;
            h = rect.height;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const spawn = (burst: boolean) => {
            parts.push({
                x: Math.random() * w,
                y: burst ? h * (0.2 + Math.random() * 0.8) : h + 3,
                r: 0.8 + Math.random() * 1.2,
                vy: -(6 + Math.random() * 8) * effortConfig.particleSpeed,
                sway: (Math.random() - 0.5) * 10,
                phase: Math.random() * Math.PI * 2,
                life: burst ? Math.random() * 1.2 : 0,
                span: 2.2 + Math.random() * 2.2
            });
        };

        const initialCount = effortNorm === 'low' ? 3 : effortNorm === 'medium' ? 8 : effortNorm === 'high' ? 16 : 24;

        const tick = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            const timeLeft = sparkBurstUntilRef.current - now;

            // When idle (burst finished), clear canvas and stop rendering until triggered again
            if (timeLeft <= 0) {
                if (parts.length > 0) {
                    parts.length = 0;
                    ctx.clearRect(0, 0, w, h);
                }
                raf = requestAnimationFrame(tick);
                return;
            }

            // If burst was triggered and parts are empty, spawn initial burst
            if (parts.length === 0) {
                for (let i = 0; i < initialCount; i += 1) spawn(true);
            }

            // Smooth fade-out in the last 700ms of the burst duration
            const fadeProgress = Math.min(1, Math.max(0, timeLeft / 700));

            const typed = typingEnergyRef.current;
            typed.energy *= Math.exp(-dt / 0.8);
            pulse *= Math.exp(-dt / 0.16);
            if (typed.strokes > 0) {
                typed.strokes = 0;
                pulse = 1;
            }
            const energy = typed.energy;
            speed += (effortConfig.particleSpeed + energy * 5 - speed) * (1 - Math.exp(-dt / 0.15));
            due += dt;
            const interval = effortNorm === 'low' ? 0.35 : effortNorm === 'medium' ? 0.22 : 0.14;
            while (due > interval && timeLeft > 300) {
                due -= interval;
                if (parts.length < effortConfig.particleLimit) spawn(false);
            }
            ctx.clearRect(0, 0, w, h);
            const sparkColor = getComputedStyle(document.documentElement).getPropertyValue('--accent-color').trim() || '#b39dff';
            ctx.fillStyle = sparkColor;
            ctx.shadowColor = sparkColor;
            ctx.shadowBlur = 4 + energy * 8 + pulse * 5;

            for (let i = parts.length - 1; i >= 0; i -= 1) {
                const p = parts[i];
                p.life += dt;
                if (p.life > p.span) {
                    parts.splice(i, 1);
                    continue;
                }
                const k = p.life / p.span;
                const twinkle = 0.7 + 0.3 * Math.sin((now / 160) * (1 + energy) + p.phase);
                p.y += p.vy * dt * speed;
                if (p.y < -4) {
                    p.y = h + 3;
                    p.x = Math.random() * w;
                }
                const edge = Math.min(1, Math.max(0, p.y / 14), Math.max(0, (h - p.y) / 14));
                ctx.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * (0.8 + energy * 0.25) * twinkle * effortConfig.starOpacity * fadeProgress) * edge;
                ctx.beginPath();
                ctx.arc(
                    p.x + Math.sin((now / 900) * (1 + energy * 0.8) + p.phase) * p.sway,
                    p.y,
                    p.r * twinkle * (1 + energy * 0.35),
                    0,
                    Math.PI * 2
                );
                ctx.fill();
            }
            raf = requestAnimationFrame(tick);
        };

        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(canvas);
        raf = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
            ctx.clearRect(0, 0, w, h);
        };
    }, [effortConfig, effortNorm]);

    const PROMPT_EFFORTS = ['Low', 'Medium', 'High', 'Max'] as const;
    const activeEffortIdx = PROMPT_EFFORTS.findIndex(e => e.toLowerCase() === String(effort).toLowerCase());
    const sliderIdx = activeEffortIdx >= 0 ? activeEffortIdx : 1;
    const displayEffortLabel = typeof effort === 'number' ? `${effort} tok` : String(effort);
    const ActiveEffortIcon = effortConfig.Icon;

    // Flush end-to-end travel calculation (P17)
    // Track height: 28px, Thumb: 22px circle, Inset: 3px margin
    const thumbLeft = (i: number, total: number) => `calc(3px + (100% - 28px) * ${i / Math.max(1, total - 1)})`;
    const dotLeft = (i: number, total: number) => `calc(14px + (100% - 28px) * ${i / Math.max(1, total - 1)})`;

    const handleEffortPointer = (e: React.PointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const innerX = e.clientX - rect.left - 14;
        const availableWidth = Math.max(1, rect.width - 28);
        const k = Math.max(0, Math.min(1, innerX / availableWidth));
        const clamped = Math.round(k * (PROMPT_EFFORTS.length - 1));
        chooseEffort(PROMPT_EFFORTS[clamped].toLowerCase());
    };

    const handleEffortKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
        if (step) {
            e.preventDefault();
            const next = Math.max(0, Math.min(PROMPT_EFFORTS.length - 1, sliderIdx + step));
            chooseEffort(PROMPT_EFFORTS[next].toLowerCase());
        } else if (e.key === 'Escape') {
            setIsPromptBarEffortOpen(false);
        }
    };

    const renderEffortControl = () => (
        <div ref={effortRef}>
            <button
                type="button"
                onClick={() => {
                    setIsPromptBarEffortOpen(!isPromptBarEffortOpen);
                    setIsModelOpen(false);
                    setIsAttachOpen(false);
                }}
                className={`flex items-center gap-1 @lg/chat:gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-px-11 @lg/chat:text-xs font-medium border border-transparent cursor-pointer select-none ${
                    isPromptBarEffortOpen
                        ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                        : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                } ${isMaxEffort ? 'font-semibold' : ''}`}
                title={`Reasoning Effort: ${displayEffortLabel}`}
                aria-label="Reasoning Effort"
                aria-expanded={isPromptBarEffortOpen}
            >
                <ActiveEffortIcon
                    className="w-3.5 h-3.5 flex-shrink-0 transition-colors duration-200 text-current"
                />
                <span className="hidden @sm/chat:inline capitalize">{displayEffortLabel}</span>
            </button>

            {isPromptBarEffortOpen && (
                <div
                    className="absolute bottom-full left-0 mb-2 w-64 max-w-full bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-3 z-50 flex flex-col select-none animate-in fade-in slide-in-from-bottom-2 duration-150"
                    role="dialog"
                    aria-label="Reasoning Effort Control"
                >
                    {/* Header: 'Effort' label + Level + Info + Auto (P21, P26) */}
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-[var(--text-muted)]">Effort</span>
                        <span
                            className="font-semibold capitalize"
                            style={{ color: effortConfig.levelColor }}
                        >
                            {displayEffortLabel}
                        </span>
                        <button type="button" aria-label="Thinking and chat settings" title="Custom thinking budget and more settings"
                            onClick={() => { setIsPromptBarEffortOpen(false); useChatControlsStore.getState().setPanelOpen(true); }}
                            className="inline-flex text-[var(--text-muted)] hover:text-[var(--accent-color)] cursor-pointer">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => chooseEffort(effort === 'auto' ? 'medium' : 'auto')}
                            className={`ml-auto px-2 py-0.5 text-px-10 font-medium rounded-full transition-colors cursor-pointer border ${
                                effort === 'auto'
                                    ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] border-[var(--accent-color)]/40 font-semibold'
                                    : 'text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                            }`}
                        >
                            Auto
                        </button>
                    </div>

                    {/* Subtitle Faster <---> Smarter */}
                    <div className="mt-2.5 flex justify-between text-px-11 leading-4 text-[var(--text-muted)]">
                        <span>Faster</span>
                        <span>Smarter</span>
                    </div>

                    {/* Theme-Bound Dynamic Gradient Slider Track (P22) */}
                    <div
                        className="relative mt-1.5 h-[28px] cursor-pointer touch-none rounded-full outline-none select-none overflow-hidden shadow-[0_0_15px_rgba(var(--accent-color-rgb,120,119,198),0.35),inset_0_1px_2px_rgba(255,255,255,0.15)]"
                        style={{
                            background: 'linear-gradient(90deg, color-mix(in srgb, var(--text-muted) 20%, transparent) 0%, color-mix(in srgb, var(--accent-color) 45%, transparent) 45%, var(--accent-color) 100%)'
                        }}
                        role="slider"
                        tabIndex={0}
                        aria-label="Effort Slider"
                        aria-valuemin={0}
                        aria-valuemax={PROMPT_EFFORTS.length - 1}
                        aria-valuenow={sliderIdx}
                        aria-valuetext={PROMPT_EFFORTS[sliderIdx]}
                        onPointerDown={e => {
                            if (e.button !== 0) return;
                            try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                            } catch { }
                            e.currentTarget.focus({ preventScroll: true });
                            handleEffortPointer(e);
                        }}
                        onPointerMove={e => {
                            if (e.buttons & 1) handleEffortPointer(e);
                        }}
                        onKeyDown={handleEffortKeyDown}
                    >
                        {/* Embedded Celestial Micro-Stars Layer */}
                        <div className="absolute inset-0 pointer-events-none">
                            {[
                                { left: '10%', top: '35%', size: 2, op: 0.85 },
                                { left: '22%', top: '65%', size: 1.5, op: 0.7 },
                                { left: '38%', top: '28%', size: 2.5, op: 0.95 },
                                { left: '52%', top: '70%', size: 1.5, op: 0.75 },
                                { left: '68%', top: '32%', size: 2, op: 0.9 },
                                { left: '82%', top: '62%', size: 1.5, op: 0.7 },
                                { left: '92%', top: '38%', size: 2, op: 0.85 }
                            ].map((star, idx) => (
                                <i
                                    key={idx}
                                    className="absolute rounded-full bg-white"
                                    style={{
                                        left: star.left,
                                        top: star.top,
                                        width: `${star.size}px`,
                                        height: `${star.size}px`,
                                        opacity: star.op,
                                        boxShadow: `0 0 4px rgba(255, 255, 255, ${star.op})`
                                    }}
                                />
                            ))}
                        </div>

                        {/* Discrete Step Dots with Glow (P18) */}
                        {PROMPT_EFFORTS.map((label, i) => (
                            <i
                                key={label}
                                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-200 ${
                                    sliderIdx >= i
                                        ? 'w-2 h-2 bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] opacity-100 ring-1 ring-white/50'
                                        : 'w-1.5 h-1.5 bg-white/40 opacity-70'
                                }`}
                                style={{ left: dotLeft(i, PROMPT_EFFORTS.length) }}
                            />
                        ))}

                        {/* End-to-End Circular White Thumb (P17) */}
                        <span
                            className="absolute top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.5),0_0_12px_rgba(255,255,255,0.8)] transition-all duration-150 pointer-events-none ring-2 ring-white/80 active:scale-95"
                            style={{
                                left: thumbLeft(sliderIdx, PROMPT_EFFORTS.length)
                            }}
                        />
                    </div>

                    {/* Quick Step Labels with gradient-synchronized colors (P26) */}
                    <div className="mt-2 flex justify-between px-1 text-px-10 font-mono">
                        {PROMPT_EFFORTS.map((label, i) => {
                            const isCurrent = sliderIdx === i && effort !== 'auto';
                            return (
                                <button
                                    key={label}
                                    type="button"
                                    onClick={() => chooseEffort(label.toLowerCase())}
                                    style={isCurrent ? { color: getEffortColor(label) } : undefined}
                                    className={`transition-colors cursor-pointer ${
                                        isCurrent
                                            ? 'font-bold'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );

    // The model picker lives in the chat's top bar when there is one (not in extension chats)
    const [modelSlot, setModelSlot] = useState<HTMLElement | null>(null);
    useEffect(() => { setModelSlot(textOnly ? null : document.getElementById(CHAT_MODEL_SLOT)); }, [textOnly]);
    const renderModelSelector = () => (
        <div className="relative" ref={modelRef}>
            <button
                type="button"
                onClick={() => {
                    setIsModelOpen(!isModelOpen);
                    setIsPromptBarEffortOpen(false);
                    setIsAttachOpen(false);
                }}
                className={`flex items-center gap-1 @lg/chat:gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-px-11 @lg/chat:text-xs font-medium shrink min-w-0 max-w-[130px] @lg/chat:max-w-[160px] @2xl/chat:max-w-[200px] border border-transparent cursor-pointer ${isModelOpen ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                title={currentModel.fullName}
            >
                {currentModel.isCloud
                    ? modelLogos.cloud(currentModel.id, cloudModels.find(item => item.model === currentModel.id)?.provider ?? '')
                    : modelLogos.local(chatModels.models.find(item => item.id === currentModel.id))}
                <span className="truncate min-w-0 block">{currentModel.shortName}</span>
                <ChevronDown className="w-3.5 h-3.5 ml-0.5 flex-shrink-0 opacity-70" />
            </button>

            {isModelOpen && (
                <div className={`absolute left-0 w-72 max-w-[calc(100cqw-1rem)] bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col max-h-[min(30rem,70vh)] ${modelSlot ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
                  <div ref={modelListRef} className="flex flex-col gap-1 p-1.5 overflow-y-auto custom-scrollbar min-h-0">
                    {/* Header */}
                    <div className="px-2 py-1 text-px-10 uppercase tracking-wider font-semibold text-[var(--text-muted)] select-none border-b border-[var(--border-color)]/40 pb-1.5 mb-0.5 flex items-center justify-between">
                        <span>Select AI Model</span>
                        <span className="text-px-9 font-mono text-[var(--text-muted)]">Local & Cloud</span>
                    </div>
                    {modelOptions.length + cloudModels.length > 6 && (
                        <input autoFocus value={modelQuery} onChange={event => setModelQuery(event.target.value)} placeholder="Search models" aria-label="Search models"
                            className="mx-1 mb-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder-[var(--text-muted)] focus:border-[var(--accent-color)]" />
                    )}

                    {/* Group 1: Local Engine Models */}
                    <div className="px-2 pt-1 pb-0.5 text-px-9 uppercase font-bold text-[var(--text-muted)] flex items-center justify-between">
                        <span>Local Models</span>
                        <span className="text-px-9 font-mono text-[var(--accent-color)]">{modelOptions.length}</span>
                    </div>

                    {chatModels.error && (
                        <button type="button" onClick={chatModels.retry}
                            className="px-2 py-1 text-xs text-[var(--text-muted)] text-left" title={chatModels.error}>
                            Model list failed. Retry
                        </button>
                    )}
                    {!chatModels.loading && !chatModels.error && modelOptions.length === 0 && (
                        <p className="px-2 py-1 text-xs text-[var(--text-muted)]">No local models installed.</p>
                    )}
                    {groupByFamily(
                        modelOptions.filter(model => !modelQuery.trim() || model.fullName.toLowerCase().includes(modelQuery.trim().toLowerCase())),
                        model => modelLogos.localFamily(chatModels.models.find(item => item.id === model.id)),
                    ).flatMap((group, _index, groups) => [
                        groups.length > 1 ? <FamilyLabel key={`family-${group.family.key}`} family={group.family} count={group.items.length} /> : null,
                        ...group.items.map(model => {
                        const isSelected = !currentModel.isCloud && currentModel.id === model.id;
                        return (
                            <button
                                type="button"
                                key={model.id}
                                data-chosen-model={isSelected}
                                disabled={chatModels.selecting}
                                onClick={async () => {
                                    try {
                                        useProvidersStore.getState().setChatModel(null);
                                        if (await chatModels.select(model.id)) {
                                            setIsModelOpen(false);
                                        }
                                    } catch (e) {
                                        toast.error(e instanceof Error ? e.message : 'Failed to select model');
                                    }
                                }}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-px-11 @lg/chat:text-xs font-medium rounded-lg transition-colors cursor-pointer ${isSelected ? 'bg-[var(--bg-tertiary)] text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}
                            >
                                <div className="flex items-center gap-1.5 truncate">
                                    {modelLogos.local(chatModels.models.find(item => item.id === model.id))}
                                    <span className="truncate">{model.fullName}</span>
                                </div>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)]" />}
                            </button>
                        );
                    })])}

                    {/* Group 2: models of the Engine's providers */}
                    <div className="mt-2 pt-1 border-t border-[var(--border-color)]/50">
                        <div className="px-2 pt-1 pb-0.5 text-px-9 uppercase font-bold text-[var(--text-muted)] flex items-center justify-between">
                            <span>Cloud Models</span>
                            <span className="text-px-9 font-mono text-[var(--accent-color)]">{cloudModels.length}</span>
                        </div>
                        {cloudModels.length === 0 && (
                            <button
                                type="button"
                                onClick={() => openModelsPage('cloud')}
                                className="w-full px-2 py-1 text-xs text-left text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                                Add a provider in Toolkit → AI Models → Cloud
                            </button>
                        )}
                        {groupByFamily(
                            cloudModels.filter(model => !modelQuery.trim() || `${model.model} ${model.provider}`.toLowerCase().includes(modelQuery.trim().toLowerCase())),
                            model => modelLogos.cloudFamily(model.model),
                        ).flatMap((group, _index, groups) => [
                            groups.length > 1 ? <FamilyLabel key={`family-${group.family.key}`} family={group.family} count={group.items.length} /> : null,
                            ...group.items.map(model => {
                            const isSelected = currentModel.isCloud && currentModel.id === model.model;
                            return (
                                <button
                                    type="button"
                                    key={model.model}
                                    data-chosen-model={isSelected}
                                    onClick={() => selectCloudModel(model.model)}
                                    title={model.model}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-px-11 @lg/chat:text-xs font-medium rounded-lg transition-colors cursor-pointer ${isSelected ? 'bg-[var(--bg-tertiary)] text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}
                                >
                                    <div className="flex items-center gap-1.5 truncate">
                                        {modelLogos.cloud(model.model, model.provider)}
                                        <span className="truncate">{model.id}</span>
                                        <span className="text-px-10 text-[var(--text-muted)] truncate">{model.provider}</span>
                                    </div>
                                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)]" />}
                                </button>
                            );
                        })])}
                    </div>
                  </div>
                    {/* Always in reach below the list: get more models */}
                    <div className="flex shrink-0 gap-1 border-t border-[var(--border-color)]/60 p-1.5">
                        <button type="button" onClick={() => openModelsPage('local')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-px-11 font-medium text-[var(--text-secondary)] whitespace-nowrap hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] cursor-pointer">
                            <Plus className="w-3.5 h-3.5" /> Install models
                        </button>
                        <button type="button" onClick={() => openModelsPage('cloud')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-px-11 font-medium text-[var(--text-secondary)] whitespace-nowrap hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] cursor-pointer">
                            <Cloud className="w-3.5 h-3.5 shrink-0" /> Add provider
                        </button>
                    </div>
                </div>
            )}
        </div>
    );

    const renderInputContent = () => (
        <>
            <div className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] overflow-hidden">
                <canvas
                    ref={sparkCanvasRef}
                    className="h-full w-full"
                    aria-hidden="true"
                />
            </div>

            <input
                type="file"
                ref={fileInputRef}
                multiple
                accept={`${BASE_DOC_AND_CODE_ACCEPT},audio/*${isVisionSupported ? `,${VISION_MEDIA_ACCEPT},video/*` : ''}`}
                onChange={handleFileSelect}
                className="hidden"
            />

            {/* Dedicated Attachment Staging Deck (Inside Chat Input Container) */}
            <AttachmentStagingDeck
                attachments={stagedAttachments}
                onRemove={handleRemoveAttachment}
                onExpandPastedText={handleExpandPastedText}
            />

            {/* ---------------- ROW 1: INLINE PROMPT INPUT (Text + Embedded Context Chips) ---------------- */}
            {/* Typing, deleting or pasting by hand stops the microphone (text set by the
                microphone itself fires no input event) */}
            <div
                className="contents"
                onInput={() => voiceInputRef.current?.cancel()}
                onPaste={() => voiceInputRef.current?.cancel()}
            >
                {!isEngineOnline && <EngineReconnectNotice />}
                <InlinePromptInput
                    ref={inlineInputRef}
                    mentionItems={mentionItems}
                    onMentionPick={item => toggleSkill(item.name)}
                    placeholder={isEngineOnline ? (textOnly ? "Ask AI (text only)..." : "Ask AI...") : ""}
                    onTextChange={(val) => {
                        setInputValue(val);
                        typingEnergyRef.current.energy = Math.min(1.6, typingEnergyRef.current.energy + 0.25);
                        typingEnergyRef.current.strokes = Math.min(4, typingEnergyRef.current.strokes + 1);
                    }}
                    onSubmit={handlePromptSubmit}
                    onDropFiles={handleStageFiles}
                    onPasteLargeText={handlePasteLargeText}
                    onDropSnippet={(snippetId) => handleRemoveAttachment(snippetId)}
                    disabled={!isEngineOnline}
                    minHeight={isEngineOnline ? '22px' : '0px'}
                    maxHeight="160px"
                />
            </div>

            {/* ---------------- ROW 2: CLEAN BOTTOM TOOLBAR ---------------- */}
            {/* Unified container styling without inner divider border */}
            <div className="flex items-center justify-between pt-1">
                {/* Left Cluster: [+] Attach Button -> Model Selector -> Effort Pill Control */}
                <div className="flex items-center gap-1 @lg/chat:gap-1.5 min-w-0">
                    <div className="relative">
                        {!textOnly && isAttachOpen && attachmentMenu}
                        <button
                            ref={attachButtonRef}
                            disabled={textOnly}
                            type="button"
                            onClick={() => {
                                setIsAttachOpen(!isAttachOpen);
                                setIsModelOpen(false);
                                setIsPromptBarEffortOpen(false);
                            }}
                            className={`transition-colors p-1.5 rounded-full cursor-pointer ${isAttachOpen ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--accent-color)]'}`}
                            title={textOnly ? 'Files and tools are not connected to extension chat yet' : 'Add context, files, or skills'}
                        >
                            <Plus className={`w-5 h-5 transition-transform duration-300 ${isAttachOpen ? 'rotate-45' : 'rotate-0'}`} />
                        </button>
                    </div>

                    {!textOnly && <ChatSettingsDialog thinking={{
                        effort, chooseEffort, budgetMessage, setBudgetMessage, saveBudgetMessage,
                    }} />}
                    {modelSlot ? <>
                        {createPortal(renderModelSelector(), modelSlot)}
                        <ChatApprovalPicker />
                    </> : renderModelSelector()}

                    {!textOnly && renderEffortControl()}
                </div>

                {/* Right Cluster: Voice Mic + Send / Stop Button */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                    {!textOnly && <VoiceInputControl
                        ref={voiceInputRef}
                        isAnswering={isStreaming}
                        onText={(heard) => replaceInputText(withBase(heard))}
                        onTurnEnd={handleVoiceTurn}
                        onInterrupt={() => isStreaming && onStopStreaming?.()}
                        onError={(message) => toast.error(message)}
                        onVoiceStateChange={(active, currentMode) => {
                            if (active && !isVoiceActive) {
                                dictationBaseRef.current = inlineInputRef.current?.getSerializedContent().text || '';
                            }
                            setIsVoiceActive(active);
                            setVoiceMode(currentMode);
                        }}
                        onVoiceFrequencyChange={(freq) => setVoiceFrequency(freq)}
                    />}

                    <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                        {isStreaming ? (
                            <button
                                type="button"
                                onClick={onStopStreaming}
                                className="w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 shadow-sm transition-transform active:scale-95 cursor-pointer"
                                title="Stop generating"
                            >
                                <Square className="w-2.5 h-2.5 fill-current" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleSendWithAttachments}
                                disabled={!isEngineOnline || !(inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0)}
                                className={`w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 ${
                                    (inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0) && isEngineOnline
                                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 cursor-pointer shadow-sm'
                                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] opacity-35 border border-[var(--border-color)]/30 cursor-not-allowed'
                                }`}
                                title={(inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0) ? "Send message" : "Type a message to send"}
                            >
                                <Send className="w-3 h-3 -ml-0.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );

    // Auto-resize textarea and handle layout toggle intelligently 
    const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value;
        setInputValue(val);

        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            const scrollHeight = textareaRef.current.scrollHeight;
            textareaRef.current.style.height = `${Math.min(scrollHeight, 144)}px`;

            const hasNewline = val.includes('\n');

            // Dynamic Layout Toggle Logic based on actual space constraints
            if (!isExpanded) {
                if (scrollHeight > 24 || hasNewline) {
                    setIsExpanded(true);
                    if (hasNewline) {
                        setWrapThreshold(Number.MAX_SAFE_INTEGER);
                    } else {
                        // Record the exact length that caused it to wrap, minus a small buffer
                        setWrapThreshold(val.length - 2);
                    }
                }
            } else {
                // Shrink back if no newlines and we've deleted past the threshold that caused the wrap
                if (!hasNewline && val.length < wrapThreshold && wrapThreshold !== Number.MAX_SAFE_INTEGER) {
                    setIsExpanded(false);
                    setWrapThreshold(Number.MAX_SAFE_INTEGER);
                }
            }
        }
    };

    // Reset textarea state when cleared
    useEffect(() => {
        if (!inputValue && textareaRef.current) {
            textareaRef.current.style.height = 'auto';

            // Only shrink back if the right side isn't taking too much space
            const chipsWidth = selectedSkills.length * 110;
            const modelWidth = currentModel.shortName.length * 7.5;
            const totalRightWidth = chipsWidth + modelWidth;

            if (totalRightWidth <= 180) {
                setIsExpanded(false);
            }

            setWrapThreshold(Number.MAX_SAFE_INTEGER);
        }
    }, [inputValue, selectedSkills.length, currentModel.shortName]);

    // Jump to the message a Reply quotes and mark the quoted text as one piece (utils/textRange.ts)
    const handleJumpToReplyTarget = (msgIndex: number, textSnippet?: string) => {
        const container = (document.querySelector(`[data-message-index="${msgIndex}"]`) as HTMLElement | null) ||
            document.getElementById(`msg-turn-${msgIndex}`);
        if (!container) return;

        const range = textSnippet ? findTextRange(container, textSnippet) : null;
        if (range && flashTextRange(range)) {
            (range.startContainer.parentElement ?? container).scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
            container.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        // Pulse the message border as well for context
        container.classList.remove('chat-turn-focused');
        void container.offsetWidth;
        container.classList.add('chat-turn-focused');
        setTimeout(() => container.classList.remove('chat-turn-focused'), 2200);
    };

    return (
        <div className={`group/composer w-full min-w-0 max-w-full @max-[300px]/chat:p-0.5 p-1 pb-0 flex-shrink-0 z-10 relative ${isFloating ? 'bg-transparent' : 'bg-[var(--bg-primary)]'}`}>
            {/* Top Fade-Out Shadow Effect */}


            {/* Attached Tabs Stack: Approvals, Replying & Pending Queue (Flush Inset within Input Shoulders) */}
            {(replyingTo || editing || pendingQueue.length > 0 || pendingApprovals.length > 0) && (
                <div className="mx-5 -mb-[1px] z-20 relative flex flex-col gap-1">
                    <ApprovalTabs approvals={pendingApprovals} />
                    {/* Editing your last message: the same tab as Reply, with Edit and a cancel that empties the input */}
                    {editing && (
                        <div className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none">
                            <div className="flex items-center gap-2 min-w-0 flex-1 mr-3">
                                <Pencil className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                <span className="text-px-10 uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">Edit</span>
                                <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                                <span className="truncate text-px-12 font-medium text-[var(--text-primary)]">{editing.text}</span>
                            </div>
                            <button type="button" onClick={() => { onCancelEdit?.(); replaceInputText(''); }}
                                className="shrink-0 border-l border-[var(--border-color)] pl-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent flex items-center"
                                title="Cancel edit">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                    {/* [P1, P2, P4, P5, P6, P7] Attached Replying Tab */}
                    {replyingTo && (
                        <div className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none">
                            <div
                                onClick={() => handleJumpToReplyTarget(replyingTo.messageIndex, replyingTo.text)}
                                className="flex items-center gap-2 min-w-0 flex-1 mr-3 cursor-pointer group/reply hover:opacity-90 transition-opacity"
                                title="Click to view referenced text in chat"
                            >
                                <CornerDownRight className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 transition-transform group-hover/reply:translate-x-0.5" />
                                <span className="text-px-10 uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">
                                    Reply
                                </span>
                                <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                                <span className="truncate text-px-12 font-medium text-[var(--text-primary)] group-hover/reply:underline underline-offset-2">
                                    {replyingTo.text}
                                </span>
                            </div>
                            <div className="flex items-center shrink-0 border-l border-[var(--border-color)] pl-3">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setReplyingTo?.(null);
                                    }}
                                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0 flex items-center justify-center"
                                    title="Cancel reply"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* [P35 & P3] Attached Queued Prompts (Steer Tab) */}
                    {pendingQueue.map((item) => (
                        <div
                            key={item.id}
                            className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none"
                        >
                            <div className="flex items-center gap-2 min-w-0 flex-1 mr-3">
                                <CornerDownRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                                <span className="truncate text-px-12 font-medium text-[var(--text-primary)]">
                                    {item.text || 'Attached prompt'}
                                </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 border-l border-[var(--border-color)] pl-3">
                                <button
                                    type="button"
                                    onClick={() => handleSteer(item)}
                                    className="flex items-center gap-1 text-px-11 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                                    title="Steer"
                                >
                                    <span>↳ Steer</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleEditQueued(item)}
                                    className="text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                                    title="Edit prompt"
                                >
                                    <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveQueued(item.id)}
                                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                                    title="Cancel"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Input Container Wrapper */}
            {isFloating ? (
                <BorderGlow
                    className="w-full min-w-0 max-w-full z-10"
                    edgeSensitivity={0}
                    glowColor="var(--accent-color-rgb)"
                    backgroundColor="var(--bg-secondary)"
                    borderRadius={20}
                    glowRadius={80}
                    glowIntensity={1}
                    coneSpread={20}
                    animated={true}
                    colors={['#c084fc', '#f472b6', '#38bdf8']}
                    active={isVoiceActive}
                    frequency={voiceFrequency}
                >
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`relative z-10 flex flex-col w-full max-w-full min-w-0 gap-1.5 bg-[var(--bg-secondary)] rounded-[20px] border p-2.5 @lg/chat:p-3 @max-[300px]/chat:p-1.5 transition-all duration-200 ${isDraggingOver
                            ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30 bg-[var(--accent-color)]/5'
                            : 'border-[var(--border-color)]/60 hover:border-[var(--border-color)] focus-within:border-[var(--accent-color)]/40 focus-within:shadow-[0_0_0_1px_rgba(var(--accent-color-rgb),0.15)]'
                            }`}
                        style={{
                            borderStyle: isPrivate ? 'dashed' : 'var(--border-style)',
                            ...(isPrivate && !isDraggingOver ? { borderColor: 'var(--text-muted)' } : {}),
                        }}
                    >
                        {renderInputContent()}
                    </div>
                </BorderGlow>
            ) : (
                <BorderGlow
                    className="w-full min-w-0 max-w-full z-10"
                    edgeSensitivity={0}
                    glowColor="var(--accent-color-rgb)"
                    backgroundColor="var(--bg-secondary)"
                    borderRadius={20}
                    glowRadius={60}
                    glowIntensity={1}
                    coneSpread={20}
                    animated={false}
                    colors={['#c084fc', '#f472b6', '#38bdf8']}
                    active={isVoiceActive}
                    frequency={voiceFrequency}
                >
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`relative z-10 flex flex-col w-full max-w-full min-w-0 gap-1.5 bg-[var(--bg-secondary)] rounded-[20px] border p-2.5 @lg/chat:p-3 @max-[300px]/chat:p-1.5 transition-all duration-200 ${isDraggingOver
                            ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]/30 bg-[var(--accent-color)]/5'
                            : 'border-[var(--border-color)]/60 hover:border-[var(--border-color)] focus-within:border-[var(--accent-color)]/40 focus-within:shadow-[0_0_0_1px_rgba(var(--accent-color-rgb),0.15)]'
                            }`}
                        style={{
                            borderStyle: isPrivate ? 'dashed' : 'var(--border-style)',
                            ...(isPrivate && !isDraggingOver ? { borderColor: 'var(--text-muted)' } : {}),
                        }}
                    >
                        {renderInputContent()}
                    </div>
                </BorderGlow>
            )}
        </div>
    );
};

/** Small family heading inside the model picker ('QWEN  2'), shown when a section holds more than one family */
function FamilyLabel({ family, count }: { family: ModelFamily; count: number }) {
    return (
        <div className="px-2.5 pt-1.5 pb-0.5 flex items-center justify-between text-px-9 font-semibold uppercase tracking-wider text-[var(--text-muted)]/80 select-none">
            <span className="truncate">{family.label}</span>
            <span className="font-mono">{count}</span>
        </div>
    );
}
