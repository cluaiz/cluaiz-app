import { useEffect, useState, type RefCallback, type RefObject } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ChatWindowComposer, type ChatWindowComposerHandle, type MentionItem } from '@cluaiz/ui/chat';
import { AudioLines, Sparkles } from '@cluaiz/ui/icon/lucide';
import { useEngineStore } from '../../../../store/engine/useEngineStore';
import { useVoiceInput } from '../../../chat/hooks/useVoiceInput';
import { dictationProblem } from './dictationProblem.ts';
import { WRITING_AREA } from './inboxKeys.ts';

export interface ReplyHelp {
    /** The chat with the AI is open beside this one */
    open: boolean;
    /** A call with the AI has the microphone */
    calling: boolean;
    onAsk(): void;
    onTalk(): void;
    /** The last draft of the AI for this chat, as it was put into the box */
    draft?: string;
    /** A draft that waits, because the box has words of the person */
    offer?: string;
    onTakeOffer(): void;
    onDropOffer(): void;
    /** What the box holds now */
    onText(text: string): void;
}

/** The message box of the App for a reply. What is sent here goes to the visitor and nowhere else. */
export function ReplyBox({ to, box, setBox, saved, onSaved, onSend, onText, help }: {
    to: string;
    box: RefObject<ChatWindowComposerHandle | null>;
    setBox: RefCallback<ChatWindowComposerHandle>;
    saved: MentionItem[];
    onSaved(item: MentionItem): void;
    onSend(text: string): void;
    onText(text: string): void;
    help: ReplyHelp;
}) {
    const [text, setText] = useState(''), [problem, setProblem] = useState<string | null>(null), online = useEngineStore(state => Boolean(state.permissions) && state.fetchStatus !== 'error');
    const hears = useEngineStore(state => Boolean(state.permissions?.stt_models?.audio || state.permissions?.available_stt_models?.length));
    const voice = useVoiceInput({ isAnswering: false, onlyText: true, shortcut: online && hears && !help.open, refusal: () => (!online ? 'offline' : !hears ? 'model' : help.calling ? 'call' : null), onTurnEnd: () => {}, onInterrupt: () => {}, onError: message => setProblem(dictationProblem(message)) });
    // One use of the microphone at a time; what was said until now stays in the box
    useEffect(() => { if (help.calling && voice.voiceActive) voice.onVoiceStop('tap'); }, [help.calling]); // eslint-disable-line react-hooks/exhaustive-deps
    const fromAi = Boolean(help.draft) && text.trim() === help.draft?.trim();
    return <div {...{ [WRITING_AREA]: '' }}>
        {help.offer && <div role="status" className="mb-xs flex flex-wrap items-center gap-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-xs text-[var(--text-secondary)]">
            <span dir="auto" className="max-h-24 min-w-0 flex-1 basis-48 overflow-y-auto whitespace-pre-wrap"><b className="font-semibold text-[var(--text-primary)]">Draft by the AI: </b>{help.offer}</span>
            <span className="flex items-center gap-xs"><Button size="sm" variant="outline" onClick={help.onTakeOffer}>Replace my text</Button><Button size="sm" variant="ghost" onClick={help.onDropOffer}>Keep mine</Button></span></div>}
        {/* Here and not in a toast, which would lie over this box */}
        {problem && <div role="alert" className="mb-xs flex items-center gap-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-xs text-[var(--text-primary)]">
            <span className="min-w-0 flex-1">{problem}</span><Button size="sm" variant="ghost" onClick={() => setProblem(null)}>Close</Button></div>}
        <div className="mb-xs flex min-h-[var(--control-h-sm)] items-center gap-xs px-xs text-xs text-[var(--text-secondary)]">
            <span role="status" className="min-w-0 flex-1 truncate" title={fromAi ? undefined : `What you send here goes to ${to}`}>{fromAi ? 'Draft by the AI. Read it, then press Send.' : <>Reply to <span dir="auto" className="font-semibold text-[var(--text-primary)]">{to}</span></>}</span>
            {!help.open && <><Button size="sm" variant="ghost" title="Write with the AI about this chat. The visitor does not see it." onClick={help.onAsk}><Sparkles size={14} aria-hidden="true" />Ask AI</Button>
                <Button size="sm" variant="ghost" title="Talk with the AI about this chat. The visitor does not hear it." onClick={help.onTalk}><AudioLines size={14} aria-hidden="true" />Talk with AI</Button></>}
        </div>
        <ChatWindowComposer composerRef={setBox} placeholderOnFocus placeholder="Write a reply, or / for a saved one"
            onSend={sent => { if (voice.voiceActive) voice.onVoiceCancel(); if (sent.trim()) onSend(sent.trim()); }} onTextChange={now => { setText(now); onText(now); help.onText(now); }}
            slashItems={saved} onSlashPick={item => { onSaved(item); box.current?.focus(); }}
            textOnly showAttach={false} showEffort={false} showApproval={false} showSettings={false}
            showVoice {...voice} onVoiceStart={() => { setProblem(null); voice.onVoiceStart(); }} />
    </div>;
}
