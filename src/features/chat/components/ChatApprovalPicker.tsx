import { ChatApprovalPicker as ChatApprovalPickerView } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { controlsFor, useChatControlsStore } from '../../../store/chat/useChatControlsStore';

/**
 * This chat's approval mode in the App: the @cluaiz/ui ChatApprovalPicker (the same one the component showcase
 * draws) reading and writing the active chat's controls.
 */
export function ChatApprovalPicker() {
    const chatId = useChatStore(s => s.activeSessionId);
    const byChat = useChatControlsStore(s => s.byChat), update = useChatControlsStore(s => s.update);
    return <ChatApprovalPickerView value={controlsFor(byChat, chatId).approvalMode ?? ''}
        onChange={mode => update(chatId, { approvalMode: mode || undefined })} />;
}
