import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CHAT_MODEL_SLOT } from './ChatTopBar';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';

import { chatRequestModel, providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useModelCatalogueStore } from '../../extensions/modelCatalogueStore';
import BorderGlow from '../../../components/ui/BorderGlow';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useToolPackages, type ToolPackage } from '../../extensions/toolPackages';
import { ThemedLogo } from '../../extensions/ProviderLogo';
import { catalogueImage } from '../../extensions/catalogueView';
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
import { usePendingApprovals } from './ApprovalTabs';
import { findTextRange, flashTextRange } from '../utils/textRange';
import { serializeStagedAttachments } from '../utils/attachmentSerializer';
import { chatComposerOptions } from '../utils/chatRequest';
import { activeChatControls } from '../../../store/chat/activeChatControls';
import { ChatSettingsDialog } from './ChatSettingsDialog';
import { ChatApprovalPicker } from './ChatApprovalPicker';
import { useModelLogos } from './ChatModelLogo';
import { useChatPreviewOptions, type ChatPreviewOptionsRef } from '../hooks/useChatPreviewOptions';
import { attachmentByteLimit, cloudAccepts, cloudAttachmentKind, cloudInputs } from '../utils/cloudAttachments';
import { checkModelVisionSupport, DynamicToolIcon, formatBytes, formatModelName, getEffortConfig, getSkillIcon, jumpToReplyTarget, openToolkitSection } from './chatInputHelpers';
import { useEffortSparkCanvas } from './useEffortSparkCanvas';
import { useChatAttachments } from '../hooks/useChatAttachments';
import { ChatAttachMenu } from './ChatAttachMenu';
import { ChatEffortPopover } from './ChatEffortPopover';
import { ChatModelSelector } from './ChatModelSelector';
import { ChatComposerTabs } from './ChatComposerTabs';
import { ChatInputContent } from './ChatInputContent';

const { Send, Square, Plus, Mic, Globe, Brain, X, ZapOff, Telescope, AlignLeft, AlignJustify, Box, Server, Layers } = AnimatedIcons;

interface ChatInputProps {
    previewOptionsRef?: ChatPreviewOptionsRef;
    /** Owned SDK chat currently supports text with model defaults, not the main agent/tool path. */
    textOnly?: boolean;
    inputValue: string;
    setInputValue: (val: string) => void;
    handleSendMessage: (customText?: string, options?: import('../../../core/engine').SendChatOptions, onAccepted?: () => void) => void | boolean | Promise<void>;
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
    const [thinkMode, setThinkMode] = useState<'auto' | 'on' | 'off'>('auto');
    const [effort, setEffort] = useState<string | number>('auto');
    const [budgetMessage, setBudgetMessage] = useState('');
    const [isPromptBarEffortOpen, setIsPromptBarEffortOpen] = useState(false);
    const effortRef = useRef<HTMLDivElement>(null);
    const sparkCanvasRef = useRef<HTMLCanvasElement>(null);
    const typingEnergyRef = useRef({ energy: 0, strokes: 0 });
    const sparkBurstUntilRef = useRef<number>(0);
    const triggerSparkBurst = (durationMs = 2000) => {
        sparkBurstUntilRef.current = performance.now() + durationMs;
    };

    const inlineInputRef = useRef<InlinePromptInputHandle>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [pathChips, setPathChips] = useState<{ id: string; rawPath: string; isFolder: boolean; name: string; lineRange?: string }[]>([]);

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
            const oversized = maxAttachmentBytes && stagedAttachments.find(file => file.size > maxAttachmentBytes);
            if (oversized && maxAttachmentBytes) {
                toast.error(`${oversized.name} exceeds the Engine’s ${formatBytes(maxAttachmentBytes)} file limit.`);
                return;
            }
            if (cloudMetadata) {
                const incompatible = stagedAttachments.find(file => !cloudAccepts(activeCloudInputs, cloudAttachmentKind(file.name, file.type)));
                if (incompatible) {
                    toast.error(`${incompatible.name} is incompatible with ${currentModel.shortName}.`);
                    return;
                }
            }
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
        const clearPrompt = () => {
            setInputValue('');
            setStagedAttachments([]);
            inlineInputRef.current?.clear();
        };
        if (textOnly) {
            if (handleSendMessage(promptText, options) !== false) clearPrompt();
        } else {
            void handleSendMessage(promptText, options, clearPrompt);
        }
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
    const cloudMetadata = activeCloudModel?.metadata;
    const activeCloudInputs = cloudMetadata && cloudInputs(cloudMetadata);
    const maxAttachmentBytes = attachmentByteLimit(permissions?.max_attachment_bytes);
    const connectionKey = useConnectionStore(state => state.getBaseUrl());
    useEffect(() => { void useProvidersStore.getState().refresh(); }, [connectionKey]);
    // Opening the dropdown reads both lists again, so a model installed or a provider added a moment ago is there
    useEffect(() => { if (isModelOpen) { void useProvidersStore.getState().refresh(); chatModels.reload(); } }, [isModelOpen]); // eslint-disable-line react-hooks/exhaustive-deps
    const modelListRef = useRef<HTMLDivElement>(null);
    // On open: bring the chosen model into view, so it is never hidden below the fold (the list mounts fresh, so its search is empty)
    useEffect(() => {
        if (!isModelOpen) return;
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
            shortName: cloudMetadata?.name || activeCloudModel.id,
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
        if (currentModel.isCloud || !modelId || modelId === 'default' || modelId === 'Unknown Model') return;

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
    }, [currentModel.id, currentModel.isCloud, installedModelsMap]);

    const {
        stagedAttachments,
        setStagedAttachments,
        isDraggingOver,
        handleStageFiles,
        handleFileSelect,
        handleRemoveAttachment,
        handlePasteLargeText,
        handleExpandPastedText,
        handleDragOver,
        handleDragLeave,
        handleDrop,
    } = useChatAttachments({
        textOnly,
        inlineInputRef,
        maxAttachmentBytes,
        cloudMetadata,
        activeCloudInputs,
        isVisionSupported,
        currentModelShortName: currentModel.shortName,
        onCloseAttachMenu: () => setIsAttachOpen(false),
    });

    // Automatically remove visual attachments if user switches to a text-only model
    useEffect(() => {
        if (!currentModel.isCloud && !isVisionSupported && stagedAttachments.length > 0) {
            const hasVisual = stagedAttachments.some(a => a.type.startsWith('image/') || a.type.startsWith('video/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico|mp4|mov|avi|mkv|webm)$/i.test(a.name));
            if (hasVisual) {
                setStagedAttachments(prev => prev.filter(a => !a.type.startsWith('image/') && !a.type.startsWith('video/') && !/\.(png|jpe?g|webp|gif|svg|bmp|ico|mp4|mov|avi|mkv|webm)$/i.test(a.name)));
                toast.info(`Removed visual attachments: "${currentModel.shortName}" is a text-only model.`);
            }
        }
    }, [isVisionSupported, currentModel.shortName, currentModel.isCloud]);

    const attachMenuRef = useRef<HTMLDivElement>(null);
    const attachButtonRef = useRef<HTMLButtonElement>(null);
    const modelRef = useRef<HTMLDivElement>(null);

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

    const attachmentMenu = (
        <ChatAttachMenu
            attachMenuRef={attachMenuRef}
            fileInputRef={fileInputRef}
            onClose={() => setIsAttachOpen(false)}
            currentModelIsCloud={currentModel.isCloud}
            isVisionSupported={isVisionSupported}
            cloudMetadata={cloudMetadata}
            activeCloudInputs={activeCloudInputs}
            maxAttachmentBytes={maxAttachmentBytes}
            backendTools={backendTools}
            toolLogo={toolLogo}
            selectedSkills={selectedSkills}
            onToggleSkill={toggleSkill}
            isWebSearchInstalled={isWebSearchInstalled}
            isDeepResearchInstalled={isDeepResearchInstalled}
            thinkMode={thinkMode}
            onChangeThinkMode={(mode) => {
                setThinkMode(mode);
                if (updateBooster) updateBooster('think_mode', mode);
            }}
        />
    );

    const effortNorm = String(effort).toLowerCase();
    const effortConfig = useMemo(() => getEffortConfig(effortNorm), [effortNorm]);
    useEffortSparkCanvas(sparkCanvasRef, sparkBurstUntilRef, typingEnergyRef, effortConfig, effortNorm);

    const renderEffortControl = () => (
        <ChatEffortPopover
            effortRef={effortRef}
            effort={effort}
            effortConfig={effortConfig}
            isOpen={isPromptBarEffortOpen}
            onToggle={() => {
                setIsPromptBarEffortOpen(!isPromptBarEffortOpen);
                setIsModelOpen(false);
                setIsAttachOpen(false);
            }}
            onClose={() => setIsPromptBarEffortOpen(false)}
            onChooseEffort={chooseEffort}
        />
    );

    const [modelSlot, setModelSlot] = useState<HTMLElement | null>(null);
    useEffect(() => { setModelSlot(textOnly ? null : document.getElementById(CHAT_MODEL_SLOT)); }, [textOnly]);
    const renderModelSelector = () => (
        <ChatModelSelector
            modelRef={modelRef}
            modelListRef={modelListRef}
            isModelOpen={isModelOpen}
            onToggleOpen={() => {
                setIsModelOpen(!isModelOpen);
                setIsPromptBarEffortOpen(false);
                setIsAttachOpen(false);
            }}
            onClose={() => setIsModelOpen(false)}
            modelSlot={modelSlot}
            currentModel={currentModel}
            modelLogos={modelLogos}
            chatModels={chatModels}
            cloudModels={cloudModels}
            onSelectCloudModel={selectCloudModel}
            onOpenModelsPage={openModelsPage}
        />
    );

    const renderInputContent = () => (
        <ChatInputContent
            sparkCanvasRef={sparkCanvasRef}
            fileInputRef={fileInputRef}
            inlineInputRef={inlineInputRef}
            voiceInputRef={voiceInputRef}
            attachButtonRef={attachButtonRef}
            typingEnergyRef={typingEnergyRef}
            dictationBaseRef={dictationBaseRef}
            cloudMetadata={cloudMetadata}
            activeCloudInputs={activeCloudInputs}
            isVisionSupported={isVisionSupported}
            stagedAttachments={stagedAttachments}
            onFileSelect={handleFileSelect}
            onRemoveAttachment={handleRemoveAttachment}
            onExpandPastedText={handleExpandPastedText}
            onStageFiles={handleStageFiles}
            onPasteLargeText={handlePasteLargeText}
            textOnly={textOnly}
            isEngineOnline={isEngineOnline}
            mentionItems={mentionItems}
            onToggleSkill={toggleSkill}
            onInputChange={setInputValue}
            onPromptSubmit={handlePromptSubmit}
            isAttachOpen={isAttachOpen}
            attachmentMenu={attachmentMenu}
            onToggleAttach={() => {
                setIsAttachOpen(!isAttachOpen);
                setIsModelOpen(false);
                setIsPromptBarEffortOpen(false);
            }}
            effort={effort}
            chooseEffort={chooseEffort}
            budgetMessage={budgetMessage}
            setBudgetMessage={setBudgetMessage}
            saveBudgetMessage={saveBudgetMessage}
            modelSlot={modelSlot}
            renderModelSelector={renderModelSelector}
            renderEffortControl={renderEffortControl}
            isStreaming={isStreaming}
            onStopStreaming={onStopStreaming}
            replaceInputText={replaceInputText}
            withBase={withBase}
            onVoiceTurn={handleVoiceTurn}
            isVoiceActive={isVoiceActive}
            setIsVoiceActive={setIsVoiceActive}
            setVoiceMode={setVoiceMode}
            setVoiceFrequency={setVoiceFrequency}
            inputValue={inputValue}
            onSendWithAttachments={handleSendWithAttachments}
        />
    );

    return (
        <div className={`group/composer w-full min-w-0 max-w-full @max-[300px]/chat:p-0.5 p-1 pb-0 flex-shrink-0 z-10 relative ${isFloating ? 'bg-transparent' : 'bg-[var(--bg-primary)]'}`}>
            {/* Top Fade-Out Shadow Effect */}


            <ChatComposerTabs
                pendingApprovals={pendingApprovals}
                editing={editing ?? null}
                replyingTo={replyingTo ?? null}
                pendingQueue={pendingQueue}
                onCancelEdit={() => { onCancelEdit?.(); replaceInputText(''); }}
                onCancelReply={() => setReplyingTo?.(null)}
                onJumpToReplyTarget={jumpToReplyTarget}
                onSteer={handleSteer}
                onEditQueued={handleEditQueued}
                onRemoveQueued={handleRemoveQueued}
            />

            <BorderGlow
                className="w-full min-w-0 max-w-full z-10"
                edgeSensitivity={0}
                glowColor="var(--accent-color-rgb)"
                backgroundColor="var(--bg-secondary)"
                borderRadius={20}
                glowRadius={isFloating ? 80 : 60}
                glowIntensity={1}
                coneSpread={20}
                animated={isFloating}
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
        </div>
    );
};

