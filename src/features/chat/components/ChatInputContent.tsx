import React from 'react';
import { createPortal } from 'react-dom';
import { Send, Square, Plus } from '../../../../packages/sdk/src/icons/animated/named';
import { toast } from '@cluaiz/ui/feedback';
import { InlinePromptInput, InlinePromptInputHandle, type MentionItem } from '../../../components/ui/InlinePromptInput';
import { VoiceInputControl, VoiceInputHandle, type VoiceMode } from '../../../components/ui/VoiceInputControl';
import { AttachmentStagingDeck, type StagedAttachment } from './AttachmentStagingDeck';
import { EngineReconnectNotice } from './EngineReconnectNotice';
import { ChatSettingsDialog } from './ChatSettingsDialog';
import { ChatApprovalPicker } from './ChatApprovalPicker';
import { cloudAccepts } from '../utils/cloudAttachments';
import { BASE_DOC_AND_CODE_ACCEPT, VISION_MEDIA_ACCEPT } from './chatInputHelpers';
import { Button } from '@cluaiz/ui/button';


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

        <div className="flex items-center justify-between pt-xs">
            <div className="flex items-center gap-xs @lg/chat:gap-1.5 min-w-0">
                <div className="relative">
                    {!textOnly && isAttachOpen && attachmentMenu}
                    <Button variant="bare"
                        ref={attachButtonRef}
                        disabled={textOnly}
                        type="button"
                        onClick={onToggleAttach}
                        className={`transition-colors p-1.5 rounded-full cursor-pointer disabled:opacity-100 ${isAttachOpen ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--accent-color)]'}`}
                        title={textOnly ? 'Files and tools are not connected to extension chat yet' : 'Add context, files, or skills'}
                    >
                        <Plus className={`w-5 h-5 transition-transform duration-slow ${isAttachOpen ? 'rotate-45' : 'rotate-0'}`} />
                    </Button>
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

            <div className="flex items-center gap-1.5 flex-shrink-0">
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

                <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                    {isStreaming ? (
                        <Button variant="bare"
                            type="button"
                            onClick={onStopStreaming}
                            className="w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 shadow-[var(--shadow-sm)] transition-transform active:scale-95 cursor-pointer"
                            title="Stop generating"
                        >
                            <Square className="w-2.5 h-2.5 fill-current" />
                        </Button>
                    ) : (
                        <Button variant="bare"
                            type="button"
                            onClick={onSendWithAttachments}
                            disabled={!isEngineOnline || !(inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0)}
                            className={`w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center motion-safe:transition-transform motion-safe:duration-fast motion-safe:active:scale-95 ${
                                (inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0) && isEngineOnline
                                    ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] cursor-pointer shadow-[var(--shadow-sm)]'
                                    : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] opacity-35 border border-[var(--border-color)]/30 cursor-not-allowed'
                            }`}
                            title={(inputValue.trim() || !inlineInputRef.current?.isEmpty() || stagedAttachments.length > 0) ? "Send message" : "Type a message to send"}
                        >
                            <Send className="w-3 h-3 -ml-0.5" />
                        </Button>
                    )}
                </div>
            </div>
        </div>
    </>
);
