import React from 'react';
import { ComposerToolbar, ComposerAttachButton, ComposerSendButton } from './ComposerToolbar';

export interface ChatComposerContentProps {
    /** The effort spark canvas behind the box (the App draws particles on it). */
    sparkCanvasRef?: React.Ref<HTMLCanvasElement>;
    /** Above the prompt field: the hidden file input and the staged attachments. */
    staging?: React.ReactNode;
    /** Shown above the prompt field, e.g. "Engine offline, reconnecting". */
    notice?: React.ReactNode;
    /** The prompt field (InlinePromptInput). */
    input: React.ReactNode;
    /** Marks the field area for the App's drag and drop and voice cancel. */
    inputAreaProps?: React.HTMLAttributes<HTMLDivElement> & { [key: `data-${string}`]: unknown };

    showAttach?: boolean;
    attachButtonRef?: React.Ref<HTMLButtonElement>;
    attachOpen?: boolean;
    attachDisabled?: boolean;
    attachTitle?: string;
    onToggleAttach?: () => void;
    /** The + menu (ChatAttachMenu), drawn while attachOpen. */
    attachMenu?: React.ReactNode;

    /** Left toolbar parts, in this order: settings, model selector, approval picker, effort. Leave one out to hide it. */
    settings?: React.ReactNode;
    modelSelector?: React.ReactNode;
    approval?: React.ReactNode;
    effort?: React.ReactNode;
    /** Right toolbar part before Send: the voice input control. */
    voice?: React.ReactNode;

    showSend?: boolean;
    streaming?: boolean;
    canSend?: boolean;
    sendDisabled?: boolean;
    onSend?: () => void;
    onStop?: () => void;
}

/**
 * The inside of the chat composer, as the App draws it: spark canvas, staged attachments, prompt field and the
 * toolbar (+ menu, settings, model, approvals, effort on the left; voice and Send on the right). It goes inside
 * ComposerFrame. Every part is a prop, so a page shows only the parts it passes; the App passes all of them.
 */
export const ChatComposerContent: React.FC<ChatComposerContentProps> = ({
    sparkCanvasRef, staging, notice, input, inputAreaProps,
    showAttach = true, attachButtonRef, attachOpen = false, attachDisabled, attachTitle, onToggleAttach, attachMenu,
    settings, modelSelector, approval, effort, voice,
    showSend = true, streaming = false, canSend = false, sendDisabled, onSend, onStop,
}) => (
    <>
        <div className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] overflow-hidden">
            <canvas ref={sparkCanvasRef} className="h-full w-full" aria-hidden="true" />
        </div>

        {staging}

        <div className="contents" {...inputAreaProps}>
            {notice}
            {input}
        </div>

        <ComposerToolbar
            left={<>
                {showAttach && <div className="relative">
                    {!attachDisabled && attachOpen && attachMenu}
                    <ComposerAttachButton ref={attachButtonRef} open={attachOpen} disabled={attachDisabled} onClick={onToggleAttach}
                        title={attachTitle} />
                </div>}
                {settings}
                {modelSelector}
                {approval}
                {effort}
            </>}
            right={<>
                {voice}
                {showSend && <ComposerSendButton
                    streaming={streaming}
                    canSend={canSend}
                    disabled={sendDisabled}
                    onSend={onSend ?? (() => {})}
                    onStop={onStop}
                />}
            </>}
        />
    </>
);
