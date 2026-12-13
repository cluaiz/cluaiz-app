import { ChatSettingsDialog as ChatSettingsDialogView, type ThinkingControls } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { controlsFor, useChatControlsStore } from '../../../store/chat/useChatControlsStore';

/** The SDK ChatSettingsDialog bound to the App's per-chat controls store. */
export function ChatSettingsDialog({ thinking }: { thinking: ThinkingControls }) {
    const open = useChatControlsStore(s => s.panelOpen), setOpen = useChatControlsStore(s => s.setPanelOpen);
    const chatId = useChatStore(s => s.activeSessionId);
    const byChat = useChatControlsStore(s => s.byChat), update = useChatControlsStore(s => s.update), reset = useChatControlsStore(s => s.reset);
    return <ChatSettingsDialogView open={open} onOpenChange={setOpen} controls={controlsFor(byChat, chatId)} forThisChat={Boolean(chatId)}
        onChange={patch => update(chatId, patch)} onReset={() => reset(chatId)} thinking={thinking} />;
}
