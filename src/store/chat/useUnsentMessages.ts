import { create } from 'zustand';
import type { ChatSendExtra } from '@cluaiz/ui/chat';
import { useProfileAccess } from '../../features/profile/ProfileAccessState';

interface UnsentMessage { text: string; extra: ChatSendExtra }
interface UnsentMessages {
    messages: (UnsentMessage & { signIn: number })[];
    add(message: UnsentMessage): void;
    /** All of them, once. One that was written under another sign-in is dropped. */
    take(): UnsentMessage[];
}

const signIn = () => useProfileAccess.getState().credentialEpoch;

/**
 * Messages that were not sent and whose message box is gone, because another chat replaced the whole view. The next
 * message box takes them. In memory only, like the text of a message box.
 */
export const useUnsentMessages = create<UnsentMessages>((set, get) => ({
    messages: [],
    add: message => set({ messages: [...get().messages, { ...message, signIn: signIn() }] }),
    take: () => {
        const messages = get().messages.filter(message => message.signIn === signIn());
        set({ messages: [] });
        return messages;
    },
}));
