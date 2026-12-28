import { pushChatRoute, pushViewRoute } from '../../../core/router';
import { useChatStore } from '../../../store/chat/useChatStore';
import { showPage, useLayoutStore } from '../../../store/ui/useLayoutStore';
import { leaveEditor } from '../../automation/chat/agentsChats';
import { originOf } from './chatOrigins';

/** The last chat that was asked for: a slow answer about an earlier one opens nothing */
let asked = 0;

async function openAtOrigin(chatId: string, replace: boolean, mine: number): Promise<boolean> {
    const chat = useChatStore.getState().sessions[chatId], origin = chat && originOf(chat);
    if (!origin?.open) return false;
    try { return await origin.open(chat, replace) || mine !== asked; } catch { return mine !== asked; }
}

/**
 * Opens a chat where it belongs: one that was started in a section or an app opens there, in that section's sidebar.
 * Every other chat, and one whose place is gone, opens in the normal chat window. An answer that is written goes on.
 * Unsaved changes of an open automation are asked about first.
 * `alone`: runs before the normal window opens.
 */
export async function openChat(chatId: string, alone?: () => void): Promise<void> {
    if (!leaveEditor.ask()) return;
    const mine = ++asked;
    if (await openAtOrigin(chatId, false, mine)) return;
    alone?.();
    useLayoutStore.getState().setActiveView('chat');
    pushViewRoute('chat');
    const opened = useChatStore.getState().switchSession(chatId);
    pushChatRoute(chatId);
    showPage();
    await opened;
}

/** The address named a chat of the normal window (a start of the App, Back): one that belongs elsewhere goes there, in place of this address */
export function sendToItsPlace(chatId: string): void {
    const mine = ++asked;
    void openAtOrigin(chatId, true, mine);
}
