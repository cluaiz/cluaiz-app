import { useCallback, useEffect, useMemo } from 'react';
import type { ChatWindowComposerHandle, MentionItem } from '@cluaiz/ui/chat';
import { useChatStore } from '../../store/chat/useChatStore';
import { useChatControlsStore } from '../../store/chat/useChatControlsStore';
import type { ChatSession } from '../../store/chat/types';
import { ChatWorkspace } from '../chat/components/ChatWorkspace';
import { SideChats, type OpenSideChat } from '../chat/components/SideChats';
import { setDraftWidget } from '../chat/utils/draftChat';
import { useWidgetNavStore, type StudioTabId, type WidgetPageId } from './widgetNavStore';
import {
    buildWidgetSlashItems,
    buildWidgetStudioSkillPrompt,
    buildWidgetStudioSnapshot,
} from './studio/widgetStudioContext';

/** What was open when Menu was chosen, so that Chat goes on there */
let lastOpen: OpenSideChat;
const keepOpen = (open: OpenSideChat) => { lastOpen = open; };
const everyChat = () => true;

/**
 * The Chat tab of the sidebar: the App's normal chats, with those of this widget picked out. A chat that begins here
 * carries `widget` from its first save on.
 */
export function WidgetSidebarChat() {
    const widgetId = useWidgetNavStore(state => state.widgetId);
    const own = useCallback((chat: ChatSession) => chat.widget === widgetId, [widgetId]);
    return <SideChats belongs={everyChat} own={own} ownLabel="This widget" listFirst start={lastOpen} onOpen={keepOpen}><WidgetChat /></SideChats>;
}

/** The open chat: it knows the widget and the page that is open */
function WidgetChat() {
    const activeSessionId = useChatStore(state => state.activeSessionId);
    const page = useWidgetNavStore(state => state.page);
    const studioTab = useWidgetNavStore(state => state.studioTab);
    const widgetId = useWidgetNavStore(state => state.widgetId);
    const linkedProjectName = useWidgetNavStore(state => state.linkedProjectName);
    const liveConfig = useWidgetNavStore(state => state.liveConfig);
    const openStudioTab = useWidgetNavStore(state => state.openStudioTab);
    const setPage = useWidgetNavStore(state => state.setPage);

    const snapshot = useMemo(
        () => buildWidgetStudioSnapshot({ widgetId, page, studioTab, linkedProjectName, config: liveConfig }),
        [widgetId, page, studioTab, linkedProjectName, liveConfig],
    );
    const skillPrompt = useMemo(() => buildWidgetStudioSkillPrompt(snapshot), [snapshot]);
    const slashItems = useMemo(() => buildWidgetSlashItems(), []);

    // Keep the dedicated built-in widget skill + live sanitized JSON synced in real time on this session.
    useEffect(() => {
        const key = activeSessionId ?? '';
        const prev = useChatControlsStore.getState().byChat[key]?.systemPrompt;
        useChatControlsStore.getState().update(key, { systemPrompt: skillPrompt });
        return () => {
            if (prev === undefined) {
                useChatControlsStore.getState().update(key, { systemPrompt: undefined });
            } else {
                useChatControlsStore.getState().update(key, { systemPrompt: prev });
            }
        };
    }, [activeSessionId, skillPrompt]);

    useEffect(() => { setDraftWidget(widgetId); return () => setDraftWidget(undefined); }, [widgetId]);

    const onSlashPick = (item: MentionItem, composer: ChatWindowComposerHandle | null) => {
        if (item.id === 'widget:config-json') {
            composer?.insertPath('widget-config.json', false, item.name);
            return;
        }
        if (item.id.startsWith('widget:studio:')) {
            const target = item.id.replace('widget:studio:', '') as StudioTabId;
            openStudioTab(target);
            composer?.insertPath(`widget://studio/${target}`, false, item.name);
            return;
        }
        if (item.id.startsWith('widget:page:')) {
            const target = item.id.replace('widget:page:', '') as WidgetPageId;
            setPage(target);
            composer?.insertPath(`widget://${target}`, false, item.name);
        }
    };

    return <ChatWorkspace projectChat slashItems={slashItems} onSlashPick={onSlashPick} />;
}
