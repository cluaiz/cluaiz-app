import React from 'react';
import { createPortal } from 'react-dom';
import { toast } from '@cluaiz/ui/feedback';
import { InlinePromptInput, InlinePromptInputHandle, type MentionItem } from '../../../components/ui/InlinePromptInput';
import { VoiceInputControl, VoiceInputHandle, type VoiceMode } from '../../../components/ui/VoiceInputControl';
import { AttachmentStagingDeck, type StagedAttachment } from './AttachmentStagingDeck';
import { EngineReconnectNotice } from './EngineReconnectNotice';
import { ChatSettingsDialog } from './ChatSettingsDialog';
import { ChatApprovalPicker } from './ChatApprovalPicker';
import { cloudAccepts } from '../utils/cloudAttachments';
import { BASE_DOC_AND_CODE_ACCEPT, VISION_MEDIA_ACCEPT } from './chatInputHelpers';
import { ComposerAttachButton, ComposerSendButton, ComposerToolbar } from '@cluaiz/ui/chat';


interface ChatInputContentProps {
    sparkCanvasRef: React.RefObject<HTMLCanvasElement | null>;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    inlineInputRef: React.RefObject<InlinePromptInputHandle | null>;
    voiceInputRef: React.RefObject<VoiceInputHandle | null>;
    attachButtonRef: React.RefObject<HTMLButtonElement | null>;
    typingEnergyRef: React.RefObject<{ energy: number; strokes: number }>;
    dictationBaseRef: React.RefObject<string>;
    cloudMetadata?: any;
    activeCloudInputs?: string[];
    isVisionSupported: boolean;
    stagedAttachments: StagedAttachment[];
    onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemoveAttachment: (id: string) => void;
    onExpandPastedText: (item: StagedAttachment) => void;
    onStageFiles: (files: FileList | any[] | any) => void;
    onPasteLargeText: (text: string, name?: string) => boolean;
    textOnly: boolean;
    isEngineOnline: boolean;
    mentionItems: MentionItem[];
    onToggleSkill: (name: string) => void;
    onInputChange: (val: string) => void;
    onPromptSubmit: (text: string, data: { files: any[]; skills: string[] }) => void;
    isAttachOpen: boolean;
    attachmentMenu: React.ReactNode;
    onToggleAttach: () => void;
    effort: string | number;
    chooseEffort: (value: string | number) => void;
    budgetMessage: string;
    setBudgetMessage: (value: string) => void;
    saveBudgetMessage: () => void;
    modelSlot: HTMLElement | null;
    renderModelSelector: () => React.ReactNode;
    renderEffortControl: () => React.ReactNode;
    isStreaming: boolean;
    onStopStreaming?: () => void;
    replaceInputText: (text: string) => void;
    withBase: (heard: string) => string;
    onVoiceTurn: (heard: string) => void;
    isVoiceActive: boolean;
    setIsVoiceActive: (active: boolean) => void;
    setVoiceMode: (mode: VoiceMode) => void;
    setVoiceFrequency: (freq: number) => void;
    inputValue: string;
    onSendWithAttachments: () => void;
}

/** Inner layout of the chat composer: staging deck, inline prompt box, and action toolbar. */
export const ChatInputContent: React.FC<ChatInputContentProps> = ({
    sparkCanvasRef, fileInputRef, inlineInputRef, voiceInputRef, attachButtonRef,
    typingEnergyRef, dictationBaseRef, cloudMetadata, activeCloudInputs, isVisionSupported,
    stagedAttachments, onFileSelect, onRemoveAttachment, onExpandPastedText, onStageFiles, onPasteLargeText,
    textOnly, isEngineOnline, mentionItems, onToggleSkill, onInputChange, onPromptSubmit,
    isAttachOpen, attachmentMenu, onToggleAttach, effort, chooseEffort, budgetMessage,
    setBudgetMessage, saveBudgetMessage, modelSlot, renderModelSelector, renderEffortControl,
    isStreaming, onStopStreaming, replaceInputText, withBase, onVoiceTurn, isVoiceActive,
    setIsVoiceActive, setVoiceMode, setVoiceFrequency, inputValue, onSendWithAttachments,
}) => (
    <>
        <div className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] overflow-hidden">
            <canvas ref={sparkCanvasRef} className="h-full w-full" aria-hidden="true" />
        </div>

        <input
            type="file"
            ref={fileInputRef}
            multiple
            accept={[
                BASE_DOC_AND_CODE_ACCEPT,
                (!cloudMetadata || cloudAccepts(activeCloudInputs, 'audio')) && 'audio/*',
                (cloudMetadata ? cloudAccepts(activeCloudInputs, 'image') : isVisionSupported) && VISION_MEDIA_ACCEPT,
                (cloudMetadata ? cloudAccepts(activeCloudInputs, 'video') : isVisionSupported) && 'video/*',
            ].filter(Boolean).join(',')}
            onChange={onFileSelect}
            className="hidden"
        />

        <AttachmentStagingDeck
            attachments={stagedAttachments}
            onRemove={onRemoveAttachment}
            onExpandPastedText={onExpandPastedText}
        />

        <div
            className="contents"
            data-chat-composer={!textOnly || undefined}
            onInput={() => voiceInputRef.current?.cancel()}
            onPaste={() => voiceInputRef.current?.cancel()}
        >
            {!isEngineOnline && <EngineReconnectNotice />}
            <InlinePromptInput
                ref={inlineInputRef}
                mentionItems={mentionItems}
                onMentionPick={item => onToggleSkill(item.name)}
                placeholder={isEngineOnline ? (textOnly ? "Ask AI (text only)..." : "Ask AI...") : ""}
                onTextChange={(val) => {
                    onInputChange(val);
                    typingEnergyRef.current.energy = Math.min(1.6, typingEnergyRef.current.energy + 0.25);
                    typingEnergyRef.current.strokes = Math.min(4, typingEnergyRef.current.strokes + 1);
                }}
                onSubmit={onPromptSubmit}
                onDropFiles={onStageFiles}
                onPasteLargeText={onPasteLargeText}
                onDropSnippet={(snippetId) => onRemoveAttachment(snippetId)}
                disabled={!isEngineOnline}
                minHeight={isEngineOnline ? '22px' : '0px'}
                maxHeight="160px"
            />
        </div>

        <ComposerToolbar
            left={<>
                <div className="relative">
                    {!textOnly && isAttachOpen && attachmentMenu}
                    <ComposerAttachButton ref={attachButtonRef} open={isAttachOpen} disabled={textOnly} onClick={onToggleAttach}
                        title={textOnly ? 'Files and tools are not connected to extension chat yet' : undefined} />
                </div>

                {!textOnly && <ChatSettingsDialog thinking={{
                    effort, chooseEffort, budgetMessage, setBudgetMessage, saveBudgetMessage,
                }} />}
                {modelSlot ? <>
                    {createPortal(renderModelSelector(), modelSlot)}
                    <ChatApprovalPicker />
                </> : renderModelSelector()}

                {!textOnly && renderEffortControl()}
            </>}
            right={<>
                {!textOnly && <VoiceInputControl
                    ref={voiceInputRef}
                    isAnswering={isStreaming}
                    onText={(heard) => replaceInputText(withBase(heard))}
                    dictationShortcut={isEngineOnline}
                    onTurnEnd={onVoiceTurn}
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

                <ComposerSendButton
                    streaming={isStreaming}
                    canSend={Boolean(inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0)}
                    disabled={!isEngineOnline}
                    onSend={onSendWithAttachments}
                    onStop={onStopStreaming}
                />
            </>}
        />
    </>
);
