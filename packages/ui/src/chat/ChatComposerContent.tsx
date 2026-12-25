import React from 'react';
import { ComposerAttachButton, ComposerSendButton } from './ComposerToolbar';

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
    /** After them: how full the context is (ChatContextRing), and the agents at work. They never split the composer. */
    context?: React.ReactNode;
    agents?: React.ReactNode;
    /** Right toolbar part before Send: the voice input control. It never splits the composer. */
    voice?: React.ReactNode;

    showSend?: boolean;
    streaming?: boolean;
    canSend?: boolean;
    sendDisabled?: boolean;
    onSend?: () => void;
    onStop?: () => void;
    /** Starts a voice call: the round button is Call while there is nothing to send. */
    onCall?: () => void;
    callDisabled?: boolean;
}

/** One text line of the prompt field (InlinePromptInput uses a 24px line height). */
const ONE_LINE_PX = 24;

/**
 * The inside of the chat composer, as the App draws it: spark canvas, staged attachments, prompt field and the
 * toolbar (+ menu, settings, model, approvals, effort on the left; voice and Send on the right). It goes inside
 * ComposerFrame. Every part is a prop, so a page shows only the parts it passes; the App passes all of them.
 *
 * Layout (owner, 2026-12-13): without left toolbar parts the composer is one row, [+] [field] [voice] [Send], so a
 * widget or a phone does not lose a whole toolbar row. The right side (voice, Send) never splits it. It splits into
 * two rows (field on top, toolbar under it) when a left part is passed (settings, model, approval, effort), or when
 * the text grows past one line. Once the text has split it, the composer stays split until the text is cleared (canSend false), so the
 * wider field does not flip it back and forth.
 */
export const ChatComposerContent: React.FC<ChatComposerContentProps> = ({
    sparkCanvasRef, staging, notice, input, inputAreaProps,
    showAttach = true, attachButtonRef, attachOpen = false, attachDisabled, attachTitle, onToggleAttach, attachMenu,
    settings, modelSelector, approval, effort, context, agents, voice,
    showSend = true, streaming = false, canSend = false, sendDisabled, onSend, onStop, onCall, callDisabled,
}) => {
    const hasExtras = Boolean(settings || modelSelector || approval || effort);
    const fieldRef = React.useRef<HTMLDivElement>(null);
    const [textSplit, setTextSplit] = React.useState(false);

    React.useEffect(() => { if (!canSend) setTextSplit(false); }, [canSend]);
    React.useLayoutEffect(() => {
        const el = fieldRef.current;
        if (!el || hasExtras || typeof ResizeObserver === 'undefined') return;
        const check = () => { if (el.getBoundingClientRect().height > ONE_LINE_PX * 1.5) setTextSplit(true); };
        check();
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => ro.disconnect();
    }, [hasExtras]);

    const split = hasExtras || textSplit;

    const attach = showAttach && <div className="relative flex-shrink-0">
        {!attachDisabled && attachOpen && attachMenu}
        <ComposerAttachButton ref={attachButtonRef} open={attachOpen} disabled={attachDisabled} onClick={onToggleAttach}
            title={attachTitle} />
    </div>;
    const send = showSend && <ComposerSendButton
        streaming={streaming}
        canSend={canSend}
        disabled={sendDisabled}
        onSend={onSend ?? (() => {})}
        onStop={onStop}
        onCall={onCall}
        callDisabled={callDisabled}
    />;
    // One grid for both layouts: only the template changes, so the prompt field is never remounted (a remount
    // would drop the typed text). Single row: "left field right"; split: the field on top, the toolbar under it.
    const grid: React.CSSProperties = split
        ? { gridTemplateColumns: 'minmax(0,1fr) auto', gridTemplateAreas: '"field field" "left right"' }
        : { gridTemplateColumns: 'auto minmax(0,1fr) auto', gridTemplateAreas: '"left field right"', alignItems: 'center' };

    return (
        <>
            <div className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] overflow-hidden">
                <canvas ref={sparkCanvasRef} className="h-full w-full" aria-hidden="true" />
            </div>

            {staging}

            <div className={`grid ${split ? 'gap-y-xs' : 'gap-x-xs'}`} style={grid} data-composer-layout={split ? 'split' : 'single'}>
                <div ref={fieldRef} className="min-w-0" style={{ gridArea: 'field' }} {...inputAreaProps}>
                    {notice}
                    {input}
                </div>
                <div data-composer-tools="left" className="flex items-center gap-0.5 min-w-0" style={{ gridArea: 'left' }}>
                    {attach}{settings}{modelSelector}{approval}{effort}{context}{agents}
                </div>
                <div data-composer-tools="send" className="flex items-center justify-end gap-1.5 flex-shrink-0" style={{ gridArea: 'right' }}>
                    {voice}{send}
                </div>
            </div>
        </>
    );
};
