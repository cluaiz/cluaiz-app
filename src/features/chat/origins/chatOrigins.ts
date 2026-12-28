import { useEffect, useMemo, useState } from 'react';
import { workspaceExtensions } from '../../../extensions/bundled';
import { installedExtensions } from '../../../extensions/packages/store';
import type { ChatSession } from '../../../store/chat/types';
import { agentsChats } from '../../automation/chat/agentsChats';

/** Where a chat was started, when that is not the Chats page: a section of the App or an app */
export interface ChatOrigin {
    id: string; name: string;
    /** Opens the chat there; false: it cannot be opened there (its automation is gone). Without it the chat has no other place than Chats */
    open?: (chat: ChatSession, replace: boolean) => Promise<boolean>;
}
type InstalledName = { id: string; name: string };

/** Read from the marks a chat was saved with, never from its title. An app that is not there gives no origin. */
export function originOf(chat: ChatSession, installed: readonly InstalledName[] = []): ChatOrigin | undefined {
    if (agentsChats?.owns(chat)) return agentsChats;
    const owner = workspaceExtensions.chatOwner(chat);
    if (owner) return { id: owner.manifest.id, name: owner.manifest.name, open: owner.chats.open };
    if (!chat.extensionId) return undefined;
    const name = workspaceExtensions.get(chat.extensionId)?.manifest.name ?? installed.find(app => app.id === chat.extensionId)?.name;
    // An installed app picks its chat itself: the App has no way to name one to it
    return name ? { id: chat.extensionId, name } : undefined;
}

/** The places whose tab the Chats list always shows: the sections and apps of the App itself */
export const ownOrigins: readonly InstalledName[] = [...(agentsChats ? [{ id: agentsChats.id, name: agentsChats.name }] : []), ...workspaceExtensions.withChats().map(({ id, name }) => ({ id, name }))];

/** `originOf` with the apps that are installed now */
export function useChatOrigins(): (chat: ChatSession) => ChatOrigin | undefined {
    const [installed, setInstalled] = useState<InstalledName[]>([]);
    useEffect(() => {
        let active = true;
        const read = () => void installedExtensions.list().then(records => { if (active) setInstalled(records.map(({ id, name }) => ({ id, name }))); }, () => undefined);
        const stop = installedExtensions.subscribe(read);
        read();
        return () => { active = false; stop(); };
    }, []);
    return useMemo(() => (chat: ChatSession) => originOf(chat, installed), [installed]);
}
