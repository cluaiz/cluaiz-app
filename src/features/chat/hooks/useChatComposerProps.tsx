import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { formatBytes, isCallRunning, type ChatSendExtra, type ChatWindowComposerHandle, type ChatWindowComposerProps, type ChatModelInputs } from '@cluaiz/ui/chat';
import { chatRequestModel, isProviderModel, providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useChatStore } from '../../../store/chat/useChatStore';
import { useUnsentMessages } from '../../../store/chat/useUnsentMessages';
import { controlsFor, useChatControlsStore } from '../../../store/chat/useChatControlsStore';
import { activeChatControls } from '../../../store/chat/activeChatControls';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useToolPackages, type ToolPackage } from '../../extensions/toolPackages';
import { catalogueImage } from '../../extensions/catalogueView';
import { componentsApi } from '../../../api/engine/tools/components/components.api';
import type { ToolKind } from '../../../api/engine/tools/catalog';
import { systemApi } from '../../../api/engine/system/system.api';
import { optimizationApi } from '../../../api';
import type { SendChatOptions } from '../../../core/engine';
import type { ChatMessagePart } from '../../../api/engine/chat/chat.types';
import { ContextChip } from '../../../components/connected/ContextChip';
import { decideChatApproval } from '../approvals';
import { usePendingApprovals } from './usePendingApprovals';
import { serializeStagedAttachments } from '../utils/attachmentSerializer';
import { chatComposerOptions } from '../utils/chatRequest';
import { attachmentByteLimit, cloudInputs } from '../utils/cloudAttachments';
import { checkModelVisionSupport, openToolkitSection } from '../components/chatInputHelpers';
import { useEngineReconnect } from './useEngineReconnect';
import { useVoiceInput } from './useVoiceInput';
import { speechTurns } from '../../../services/audio/speechTurns';
import { CHAT_CHANGED, freeToType, openChat } from '../call/freeToType';
import { useCallKeys } from './useCallKeys';
import { useVoiceCall } from './useVoiceCall';
import { useChatPreviewOptions, type ChatPreviewOptionsRef } from './useChatPreviewOptions';


interface Options {
    /** Extension chat: text only, no tools, files, settings or voice */
    textOnly: boolean;
    /** The open or new chat is private: no voice calls */
    privateChat: boolean;
    streaming: boolean;
    onStop(): void;
    send(text: string, options: SendChatOptions, onAccepted?: () => void, queued?: boolean): void | boolean | Promise<void>;
    /** The Context Details panel reads the options the next send would use */
    previewOptionsRef?: ChatPreviewOptionsRef;
    /** The composer handle (clear on a new chat, voice turns, "add to chat") */
    composerRef: React.RefObject<ChatWindowComposerHandle | null>;
}

type ToolList = { id: string; name: string; icon_svg?: string | null }[];

/**
 * The data and callbacks the App gives the SDK ChatWindow's composer: the Engine's tools with their logos, the
 * model's inputs, effort, thinking mode, approval and chat settings from the stores, the Engine voice, the
 * offline state, waiting approvals, and the send pipeline (attachments serialised into the request).
 * It draws nothing itself. `freeToType` is the call's check before a message, for the ones that skip the composer.
 */
export function useChatComposerProps({ textOnly, privateChat, streaming, onStop, send, previewOptionsRef, composerRef }: Options) {
    const permissions = useEngineStore(s => s.permissions);
    const isEngineOnline = Boolean(permissions);
    const offline = useEngineReconnect();
    const booster = useEngineStore(s => s.booster);
    const updateBooster = useEngineStore(s => s.updateBooster);
    const installedModelsMap = useEngineStore(s => s.installedModelsMap);

    // Installed tools come through the shared components API facade
    const toolConnection = useConnectionStore(state => `${state.protocol}:${state.getBaseUrl()}`);
    const [tools, setTools] = useState<{ skills: ToolList; plugins: ToolList; mcp: ToolList }>({ skills: [], plugins: [], mcp: [] });
    useEffect(() => {
        const controller = new AbortController();
        setTools({ skills: [], plugins: [], mcp: [] });
        componentsApi.listComponents(undefined, controller.signal).then(data => {
            if (controller.signal.aborted) return;
            const items = (kind: ToolKind) => data.rich[kind].map(item => ({ id: item.id, name: item.name, icon_svg: item.icon_svg ?? null }));
            setTools({ skills: items('skill'), plugins: items('plugin'), mcp: items('mcp') });
        }).catch(err => { if (!controller.signal.aborted) console.warn('[Chat] Tool catalog unavailable:', err); });
        return () => controller.abort();
    }, [toolConnection]);

    // Logos: the Engine's list has no icon for most tools, so the published package's logo (as on the Toolkit cards)
    // goes with each tool as icon_url; the SDK's ToolIcon draws the SVG, else that logo, else the name's first letter
    const packages = useToolPackages();
    const packageById = useMemo(() => new Map<string, ToolPackage>(packages.packages.filter(item => item.tool).map(item => [item.id, item])), [packages.packages]);
    const toolsWithLogos = useMemo(() => {
        const withLogo = (list: ToolList) => list.map(t => {
            const item = packageById.get(t.id);
            return { ...t, icon_url: item?.tool ? catalogueImage(item.details?.icon ?? '', item.tool.manifest) || null : null };
        });
        return { skills: withLogo(tools.skills), plugins: withLogo(tools.plugins), mcp: withLogo(tools.mcp) };
    }, [tools, packageById]);

    // Effort, thinking mode and the budget text start from the saved defaults (Engine settings)
    const [thinkMode, setThinkMode] = useState<'auto' | 'on' | 'off'>('auto');
    const [effort, setEffort] = useState<string | number>('auto');
    useEffect(() => {
        if (booster?.reasoning_effort !== undefined) setEffort(booster.reasoning_effort);
        const saved = String(booster?.think_mode || '').toLowerCase();
        if (saved === 'auto' || saved === 'on' || saved === 'off') setThinkMode(saved);
    }, [booster?.reasoning_effort, booster?.think_mode]);
    const chooseEffort = (value: string) => {
        setEffort(value);
        useEngineStore.setState(state => ({ booster: state.booster ? { ...state.booster, reasoning_effort: value } : null }));
        optimizationApi.updateBooster({ reasoning_effort: value }).catch(err => console.warn('[Chat] Silent effort sync failed:', err));
    };

    // The chat's approval mode and run settings live per chat in the controls store
    const chatId = useChatStore(s => s.activeSessionId);
    const byChat = useChatControlsStore(s => s.byChat), updateControls = useChatControlsStore(s => s.update), resetControls = useChatControlsStore(s => s.reset);
    const panelOpen = useChatControlsStore(s => s.panelOpen), setPanelOpen = useChatControlsStore(s => s.setPanelOpen);
    const controls = controlsFor(byChat, chatId);

    // What the chosen model takes: a provider model lists its inputs; a local model reads images and video with a vision projector
    const providers = useProvidersStore(state => state.providers);
    const catalogue = useProvidersStore(state => state.catalogue);
    const chosenCloud = useProvidersStore(state => state.chatModel);
    const cloudModel = providerChatModels(providers, catalogue).find(m => m.model === chosenCloud);
    const cloudMetadata = cloudModel?.metadata;
    const localModel = permissions?.chat_models?.text || '';
    const [vision, setVision] = useState(() => checkModelVisionSupport(localModel, installedModelsMap));
    useEffect(() => {
        let current = true;
        if (cloudModel || !localModel) return;
        setVision(checkModelVisionSupport(localModel, installedModelsMap));
        systemApi.planExecution({ model: localModel }).then(plan => {
            const image = (plan as { model_info?: { inputs?: { type: string; available?: boolean }[] } } | null)?.model_info?.inputs?.find(i => i.type === 'image');
            if (current && image) setVision(Boolean(image.available));
        }).catch(() => { });
        return () => { current = false; };
    }, [localModel, Boolean(cloudModel), installedModelsMap]); // eslint-disable-line react-hooks/exhaustive-deps
    const maxFileBytes = attachmentByteLimit(permissions?.max_attachment_bytes);
    const modelName = cloudMetadata?.name || cloudModel?.id || localModel || 'Selected model';
    const modelInputs: ChatModelInputs = cloudMetadata
        ? { isCloud: true, inputs: cloudInputs(cloudMetadata), maxFileBytes, pdfLimitBytes: cloudMetadata.pdfLimitBytes, fileInputDocs: cloudMetadata.fileInputDocs, docs: cloudMetadata.docs }
        : { vision, maxFileBytes };

    const pendingApprovals = usePendingApprovals();

    const handleSend = async (text: string, extra: ChatSendExtra) => {
        if (textOnly && (extra.files.length || extra.skills.length || extra.attachments.length)) {
            toast.info('Extension shared chat currently accepts text only.');
            return false;
        }
        if (!isEngineOnline) { toast.error('Cluaiz Engine is offline. Start engine to chat.'); return false; }
        const chat = openChat();
        // The message box keeps the message. It is told only after React has replaced the view, when the open chat has
        // one of its own: a box that is gone then hands the message to the next one (onUnsent)
        const keep = async () => { await new Promise(done => setTimeout(done)); return false; };
        // A queued prompt goes only into the chat it was written for
        if (extra.queuedFor !== undefined && extra.queuedFor !== chat) { toast.info(CHAT_CHANGED); return keep(); }
        if (!await free()) return keep();
        let parts: ChatMessagePart[] | undefined;
        let attachments: SendChatOptions['attachments'];
        if (extra.attachments.length) {
            try {
                const serialized = await serializeStagedAttachments(extra.attachments, text);
                parts = serialized.parts;
                attachments = serialized.attachmentsMeta || extra.attachments.map(a => ({ name: a.name, size: a.size, type: a.type, previewUrl: a.previewUrl }));
            } catch (err) {
                console.error('[Chat] Attachment serialization error:', err);
                toast.error('Failed to prepare attachments.');
                return false;
            }
        }
        if (openChat() !== chat) { toast.info(CHAT_CHANGED); return keep(); }
        const options: SendChatOptions = {
            ...chatComposerOptions(chatRequestModel(permissions?.chat_models?.text), thinkMode, effort, extra.skills, activeChatControls()),
            parts, attachments,
        };
        if (textOnly) return send(text, options) !== false;
        // The field clears once the chat has taken the message (a failed send keeps it)
        // (one it did not take, e.g. while another chat is answering, is not sent)
        return new Promise<boolean>(resolve => {
            let accepted = false;
            void Promise.resolve(send(text, options, () => { accepted = true; resolve(true); }, extra.queuedFor !== undefined)).finally(() => { if (!accepted) resolve(keep()); });
        });
    };

    const unsent = useUnsentMessages(state => state.messages);
    // After every render: the message box may be there later than the message
    useEffect(() => {
        if (!unsent.length || textOnly || !composerRef.current) return;
        for (const message of useUnsentMessages.getState().take()) composerRef.current.restore(message.text, message.extra);
    });

    // The Context Details panel asks for the options the next send would use
    useChatPreviewOptions(previewOptionsRef, composerRef, chatRequestModel(permissions?.chat_models?.text), thinkMode, effort);

    const voiceCall = useVoiceCall({ chatId, setup: {
        privateChat, chatModel: localModel, cloudChatModel: cloudModel ? modelName : null,
        sttModel: permissions?.stt_models?.audio, ttsModel: permissions?.tts_models?.audio,
        isCloud: id => isProviderModel(id, providers),
    } });
    // A typed message is answered in the chat: the Engine speaks the answers to spoken words only
    const call = !streaming ? voiceCall : { ...voiceCall, onTalk: undefined,
        note: voiceCall.phase === 'ready' ? { title: 'Answering your message', hint: 'Typed messages are answered in the chat, not aloud' } : voiceCall.note };
    useCallKeys(call);
    const latestCall = useRef(voiceCall);
    latestCall.current = voiceCall;
    const free = () => freeToType(() => latestCall.current, text => toast.info(text));
    const calling = call.phase === 'starting' || isCallRunning(call.phase);

    // Voice: a turn spoken while an answer is written replaces that answer once it stops
    const pendingTurn = useRef<string | null>(null);
    const voice = useVoiceInput({
        isAnswering: streaming,
        shortcut: isEngineOnline && !textOnly && !calling,
        onTurnEnd: heard => {
            const text = [composerRef.current?.getText().trim(), heard.trim()].filter(Boolean).join(' ');
            if (!text) return;
            if (streaming) { pendingTurn.current = text; onStop(); return; }
            composerRef.current?.send(text);
        },
        onInterrupt: () => { if (streaming) onStop(); },
        onError: message => toast.error(message),
    });
    useEffect(() => {
        if (streaming || !pendingTurn.current) return;
        const text = pendingTurn.current;
        pendingTurn.current = null;
        composerRef.current?.send(text);
    }, [streaming]);

    // One use of the microphone and the speaker at a time
    const startCall = () => {
        if (voice.voiceActive) voice.onVoiceCancel();
        speechTurns.stopAll();
        call.onStart();
    };

    // "Add to chat" from the workspace and file views: text becomes a card, a path a chip
    useEffect(() => {
        if (textOnly) return;
        const insert = (event: Event) => {
            const detail = (event as CustomEvent<{ text?: string; name?: string; path?: string; isFolder?: boolean; lineRange?: string }>).detail;
            if (!detail) return;
            if (typeof detail.text === 'string') composerRef.current?.stageText(detail.text, detail.name);
            else if (detail.path) composerRef.current?.insertPath(detail.path, Boolean(detail.isFolder), detail.name, detail.lineRange);
            composerRef.current?.focus();
        };
        document.addEventListener('insert-chat-context', insert);
        return () => document.removeEventListener('insert-chat-context', insert);
    }, [textOnly]);

    const composerProps: ChatWindowComposerProps = {
        composerRef,
        placeholder: textOnly ? 'Ask AI (text only)...' : 'Ask AI...',
        onSend: handleSend,
        onUnsent: textOnly ? undefined : (text, extra) => useUnsentMessages.getState().add({ text, extra }),
        queueFor: chatId,
        onStop,
        textOnly: textOnly ? 'Files and tools are not connected to extension chat yet' : undefined,
        offline: isEngineOnline ? null : offline,
        renderChip: ({ id, data, onRemove }) => <ContextChip id={id} type={data.type} name={data.name} rawPath={data.rawPath}
            lineRange={data.lineRange} icon={data.icon} onRemove={onRemove} />,
        tools: toolsWithLogos,
        onBrowseTools: openToolkitSection,
        modelInputs,
        onFilesRejected: (files, reason) => {
            const names = files.map(f => f.name).join(', ');
            if (reason === 'blocked') toast.error('Archive and executable files (.zip, .exe, etc.) are not supported. Only documents and supported model media can be attached.', { duration: 4500 });
            else if (reason === 'size') toast.error(`${names} is over the App's ${formatBytes(maxFileBytes ?? 0)} per file limit.`);
            else if (cloudMetadata) toast.error(`"${modelName}" does not accept these file types: ${names}.`, { duration: 4500 });
            else toast.error(`"${modelName}" does not support visual attachments. Select a vision model (e.g. Gemma with mmproj) to process images.`, { duration: 4500 });
        },
        onPreviewAttachment: asset => useLayoutStore.getState().setPreviewModalAsset(asset),
        thinkMode: textOnly ? undefined : thinkMode,
        onThinkModeChange: textOnly ? undefined : mode => { setThinkMode(mode); updateBooster?.('think_mode', mode); },
        showSettings: !textOnly,
        settingsOpen: panelOpen,
        onSettingsOpenChange: setPanelOpen,
        chatSettings: controls,
        onChatSettingsChange: patch => updateControls(chatId, patch),
        onResetChatSettings: () => resetControls(chatId),
        chatSettingsForThisChat: Boolean(chatId),
        budgetMessage: (booster?.reasoning_budget_message ?? '').trim(),
        // Saved setting; empty = nothing is written when the thinking budget runs out
        onBudgetMessageChange: text => updateBooster?.('reasoning_budget_message', text === '' ? null : ` ${text}`),
        showApproval: !textOnly,
        approval: controls.approvalMode ?? '',
        onApprovalChange: mode => updateControls(chatId, { approvalMode: mode || undefined }),
        showEffort: !textOnly,
        effort,
        onEffortChange: chooseEffort,
        showVoice: !textOnly,
        ...voice,
        call: textOnly ? undefined : { ...call, onStart: startCall },
        pendingApprovals: pendingApprovals.map(a => ({ id: a.requestId, toolName: a.toolName, parameters: a.parameters })),
        onDecideApproval: async (card, approved, reason, remember) => {
            const approval = pendingApprovals.find(a => a.requestId === card.id);
            if (approval) await decideChatApproval(approval, approved, reason, remember);
        },
    };
    return { composerProps, freeToType: free };
}
