import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { formatBytes, isCallRunning, modelAccepts, type ChatSendExtra, type ChatWindowComposerHandle, type ChatWindowComposerProps, type ChatModelInputs } from '@cluaiz/ui/chat';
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
import { isRecording, serializeForModel, SOUND_NOTE } from '../capture/clipParts';
import { clipFacts, soundForm, type ClipFacts } from '../capture/clipPlan';
import { useCapture } from '../capture/useCapture';
import { callModel } from '../utils/callRefusal';
import { chatComposerOptions } from '../utils/chatRequest';
import { sendOnce, whileOpen } from '../utils/sendOnce';
import { attachmentByteLimit, cloudInputs } from '../utils/cloudAttachments';
import { checkModelVisionSupport, openToolkitSection } from '../components/chatInputHelpers';
import { useEngineReconnect } from './useEngineReconnect';
import { useVoiceInput } from './useVoiceInput';
import { speechTurns } from '../../../services/audio/speechTurns';
import { answerInstead, CHAT_CHANGED, freeToType, openChat } from '../call/freeToType';
import { useCallKeys } from './useCallKeys';
import { useVoiceLookStore } from '../../../store/ui/useVoiceLookStore';
import { useJobStore } from '../jobs/jobStore';
import { useChatJobs } from '../jobs/useChatJobs';
import { useVoiceCall } from './useVoiceCall';
import { SUBJECT_APPROVAL, type ChatSubject } from '../utils/chatSubject';
import { useProfileAccess } from '../../profile/ProfileAccessState';
import { useChatPreviewOptions, type ChatPreviewOptionsRef } from './useChatPreviewOptions';


interface Options {
    /** Extension chat: text only, no tools, files, settings or voice */
    textOnly: boolean;
    /** The open or new chat is private: no voice calls */
    privateChat: boolean;
    streaming: boolean;
    onStop(): void;
    send(text: string, options: SendChatOptions, onAccepted?: () => void, queued?: boolean): void | boolean | Promise<void>;
    /** The answer whether the user may write here; it can take a moment after a start or another key */
    mayWrite(): Promise<boolean>;
    /** The Context Details panel reads the options the next send would use */
    previewOptionsRef?: ChatPreviewOptionsRef;
    /** The composer handle (clear on a new chat, voice turns, "add to chat") */
    composerRef: React.RefObject<ChatWindowComposerHandle | null>;
    /** What this chat is about; a call gets it at its start */
    subject?: ChatSubject;
}

const ACCESS_PENDING = 'Checking chat access…';

type ToolList = { id: string; name: string; icon_svg?: string | null }[];

/**
 * The data and callbacks the App gives the SDK ChatWindow's composer: the Engine's tools with their logos, the
 * model's inputs, effort, thinking mode, approval and chat settings from the stores, the Engine voice, the
 * offline state, waiting approvals, and the send pipeline (attachments serialised into the request).
 * It draws nothing itself. `freeToType` is the call's check before a message, for the ones that skip the composer,
 * `engineReady` starts an Engine that is off for them, and `allowed` waits until it is known that the user may write.
 */
export function useChatComposerProps({ textOnly, privateChat, streaming, onStop, send, mayWrite, previewOptionsRef, composerRef, subject }: Options) {
    const permissions = useEngineStore(s => s.permissions);
    const isEngineOnline = useEngineStore(s => Boolean(s.permissions) && s.fetchStatus !== 'error');
    const { ready, ...offline } = useEngineReconnect();
    const booster = useEngineStore(s => s.booster);
    const updateBooster = useEngineStore(s => s.updateBooster);
    const installedModelsMap = useEngineStore(s => s.installedModelsMap);

    // Installed tools come through the shared components API facade
    const toolConnection = useConnectionStore(state => `${state.protocol}:${state.getBaseUrl()}`);
    // The Engine may start after this page: its list is asked for each time it is ready
    const engineReady = useEngineStore(state => state.fetchStatus === 'success');
    const [tools, setTools] = useState<{ skills: ToolList; plugins: ToolList; mcp: ToolList }>({ skills: [], plugins: [], mcp: [] });
    useEffect(() => setTools({ skills: [], plugins: [], mcp: [] }), [toolConnection]);
    useEffect(() => {
        if (!engineReady) return;
        const controller = new AbortController();
        componentsApi.listComponents(undefined, controller.signal).then(data => {
            if (controller.signal.aborted) return;
            const items = (kind: ToolKind) => data.rich[kind].map(item => ({ id: item.id, name: item.name, icon_svg: item.icon_svg ?? null }));
            setTools({ skills: items('skill'), plugins: items('plugin'), mcp: items('mcp') });
        }).catch(err => { if (!controller.signal.aborted) console.warn('[Chat] Tool catalog unavailable:', err); });
        return () => controller.abort();
    }, [toolConnection, engineReady]);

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
    /** It is known that the user may write. After a start or another key that can take a moment. */
    const allowed = async () => {
        const slow = setTimeout(() => toast.info(ACCESS_PENDING), 1500);
        try { return await mayWrite(); } finally { clearTimeout(slow); }
    };
    /** These settings are the Engine's, for all its chats. While it is not known who the user is, a change waits for the answer. */
    const change = (save: () => void) => {
        if (useProfileAccess.getState().identityPending) void allowed().then(yes => yes && save()); else save();
    };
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
    const [plan, setPlan] = useState<ClipFacts>({ videoFormats: [], sound: false });
    useEffect(() => {
        let current = true;
        setPlan({ videoFormats: [], sound: false });
        if (cloudModel || !localModel) return;
        setVision(checkModelVisionSupport(localModel, installedModelsMap));
        systemApi.planExecution({ model: localModel }).then(plan => {
            const image = (plan as { model_info?: { inputs?: { type: string; available?: boolean }[] } } | null)?.model_info?.inputs?.find(i => i.type === 'image');
            if (current && image) setVision(Boolean(image.available));
            if (current) setPlan(clipFacts(plan));
        }).catch(() => { });
        return () => { current = false; };
    }, [localModel, Boolean(cloudModel), installedModelsMap]); // eslint-disable-line react-hooks/exhaustive-deps
    const maxFileBytes = attachmentByteLimit(permissions?.max_attachment_bytes);
    const modelName = cloudMetadata?.name || cloudModel?.id || localModel || 'Selected model';
    // The kinds a connection lists count only when it lists them: sound it might refuse is turned into words instead
    const cloudKinds = cloudMetadata && cloudInputs(cloudMetadata);
    const takesSound = cloudModel ? Boolean(cloudKinds?.includes('audio')) : plan.sound;
    const speechToText = Boolean(permissions?.stt_models?.audio || permissions?.available_stt_models?.length);
    const modelInputs: ChatModelInputs = cloudMetadata
        ? { isCloud: true, inputs: cloudKinds, maxFileBytes, pdfLimitBytes: cloudMetadata.pdfLimitBytes, fileInputDocs: cloudMetadata.fileInputDocs, docs: cloudMetadata.docs }
        : { vision, maxFileBytes };

    // A screen recording goes to the model in the form it can use
    const clipModel = { pictures: modelAccepts(modelInputs, 'image'), maxFileBytes, videoFormats: plan.videoFormats, context: cloudModel ? cloudModel.context : plan.context,
        sound: takesSound, speechToText };
    const captureRows = useCapture(composerRef, clipModel);

    const pendingApprovals = usePendingApprovals();
    // The agents that work for this chat; the one whose conversation is open is known by its session
    const jobs = useChatJobs(chatId, isEngineOnline && !textOnly && !privateChat, text => toast.error(text), controls.approvalMode);
    const openAgent = useJobStore(state => state.open), setOpenAgent = (open: string | null) => useJobStore.setState({ open });
    useEffect(() => setOpenAgent(null), [chatId]);

    const handleSend = (text: string, extra: ChatSendExtra) => sendOnce(openChat(), extra.attachments, notice => toast.info(notice), () => sendNow(text, extra));
    const sendNow = async (text: string, extra: ChatSendExtra) => {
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
        // The message waits in the box
        if (!await allowed() || !await free()) return keep();
        let parts: ChatMessagePart[] | undefined;
        let attachments: SendChatOptions['attachments'];
        if (extra.attachments.length) {
            // Speech recognition can take some seconds
            const slow = extra.attachments.some(isRecording) ? setTimeout(() => toast.info('Preparing your recording...'), 1500) : undefined;
            try {
                const serialized = await whileOpen(chat, serializeForModel(extra.attachments, text, clipModel));
                if (!serialized) { toast.info(CHAT_CHANGED); return keep(); }
                if (serialized.notice) toast.info(serialized.notice);
                parts = serialized.parts;
                attachments = serialized.attachmentsMeta || extra.attachments.map(a => ({ name: a.name, size: a.size, type: a.type, previewUrl: a.previewUrl }));
            } catch (err) {
                console.error('[Chat] Attachment serialization error:', err);
                toast.error('Failed to prepare attachments.');
                return false;
            } finally {
                clearTimeout(slow);
            }
        }
        // The words of a call or a recording can take long, and the App may ask again meanwhile
        if (!await allowed()) return keep();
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

    /** A browser lets a page play sound only from the press itself, so a call cannot wait for the answer. */
    const mayCall = () => {
        const pending = useProfileAccess.getState().identityPending;
        if (pending) toast.info(ACCESS_PENDING);
        return !pending;
    };
    /** Spoken words behind what stands in the message box. They are not sent. */
    const addWords = (words: string) => { const box = composerRef.current; box?.setText([box.getText().trim(), words].filter(Boolean).join(' ')); };
    const voiceCall = useVoiceCall({ chatId, mayStart: mayCall, deaf: streaming, onJob: jobs.poke, approvalMode: subject ? SUBJECT_APPROVAL : controls.approvalMode, tell: text => toast.info(text), onUnsent: addWords, setup: {
        privateChat, chatModel: cloudModel?.model || callModel(localModel, permissions?.available_chat_models),
        sttModel: callModel(permissions?.stt_models?.audio, permissions?.available_stt_models),
        ttsModel: callModel(permissions?.tts_models?.audio, permissions?.available_tts_models),
        isCloud: id => isProviderModel(id, providers), instruction: subject?.spoken,
    } });
    // A typed message is answered in the chat: the Engine speaks the answers to spoken words only
    const call = !streaming ? voiceCall : { ...voiceCall,
        note: voiceCall.phase === 'ready' ? { title: 'Answering your message', hint: 'Typed messages are answered in the chat, not aloud' } : voiceCall.note };
    useCallKeys(call);
    const { look, setLook } = useVoiceLookStore();
    const latestCall = useRef(voiceCall);
    latestCall.current = voiceCall;
    // Spoken words, then results of agents: the Engine's log has both before the message that is sent now
    const latestJobs = useRef(jobs);
    latestJobs.current = jobs;
    const free = async () => { await answerInstead(() => latestCall.current); return freeToType(() => ({ phase: latestCall.current.phase, writing: () => latestCall.current.writing(),
        settled: async () => { await latestCall.current.settled(); await latestJobs.current.settled(); } }), text => toast.info(text)); };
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
        if (!mayCall()) return;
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
        recordingNote: sound => SOUND_NOTE[sound ? soundForm(clipModel) : 'silent'],
        attachMenuItems: textOnly ? undefined : captureRows,
        onFilesRejected: (files, reason) => {
            const names = files.map(f => f.name).join(', ');
            if (reason === 'blocked') toast.error('Archive and executable files (.zip, .exe, etc.) are not supported. Only documents and supported model media can be attached.', { duration: 4500 });
            else if (reason === 'size') toast.error(`${names} is over the App's ${formatBytes(maxFileBytes ?? 0)} per file limit.`);
            else if (cloudMetadata) toast.error(`"${modelName}" does not accept these file types: ${names}.`, { duration: 4500 });
            else toast.error(`"${modelName}" does not support visual attachments. Select a vision model (e.g. Gemma with mmproj) to process images.`, { duration: 4500 });
        },
        onPreviewAttachment: asset => useLayoutStore.getState().setPreviewModalAsset(asset),
        thinkMode: textOnly ? undefined : thinkMode,
        onThinkModeChange: textOnly ? undefined : mode => change(() => { setThinkMode(mode); updateBooster?.('think_mode', mode); }),
        showSettings: !textOnly,
        settingsOpen: panelOpen,
        onSettingsOpenChange: setPanelOpen,
        chatSettings: controls,
        onChatSettingsChange: patch => updateControls(chatId, patch),
        onResetChatSettings: () => resetControls(chatId),
        chatSettingsForThisChat: Boolean(chatId),
        budgetMessage: (booster?.reasoning_budget_message ?? '').trim(),
        // Saved setting; empty = nothing is written when the thinking budget runs out
        onBudgetMessageChange: text => change(() => updateBooster?.('reasoning_budget_message', text === '' ? null : ` ${text}`)),
        showApproval: !textOnly && !subject,
        approval: controls.approvalMode ?? '',
        onApprovalChange: mode => updateControls(chatId, { approvalMode: mode || undefined }),
        showEffort: !textOnly,
        effort,
        onEffortChange: value => change(() => chooseEffort(value)),
        showVoice: !textOnly,
        ...voice,
        call: textOnly ? undefined : { ...call, onStart: startCall, look, onLookChange: setLook },
        jobs: jobs.cards,
        onOpenJob: id => setOpenAgent(jobs.list.find(job => job.task_id === id)?.session_id ?? null),
        onStopJob: id => void jobs.stop(id),
        loadJobSteps: jobs.steps,
        pendingApprovals: [...jobs.approvals, ...pendingApprovals.map(a => ({ id: a.requestId, toolName: a.toolName, parameters: a.parameters }))],
        onDecideApproval: async (card, approved, reason, remember) => {
            if (!await allowed()) return;
            if (await jobs.decide(card.id, approved, reason, remember)) return;
            const approval = pendingApprovals.find(a => a.requestId === card.id);
            if (approval) await decideChatApproval(approval, approved, reason, remember);
        },
    };
    /** The profile of an agent has a message box and questions of its own. */
    const agentJobs: typeof jobs = { ...jobs, decide: async (...answer) => await allowed() && jobs.decide(...answer),
        goOn: async (job, message) => { if (!await allowed()) throw new Error('Viewer access · Read only'); await jobs.goOn(job, message); } };
    const agent = openAgent ? jobs.list.find(job => job.session_id === openAgent) : undefined;
    return { composerProps, engineReady: ready, freeToType: free, allowed, agentView: agent ? { job: agent, jobs: agentJobs, onClose: () => setOpenAgent(null) } : null };
}
