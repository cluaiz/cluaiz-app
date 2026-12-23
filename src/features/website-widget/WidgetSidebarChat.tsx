import { useEffect, useMemo, useState } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import type { ChatWindowComposerHandle, MentionItem } from '@cluaiz/ui/chat';
import { chatRecordsApi } from '../../api/engine/chat/chatHistory.api';
import { useChatStore } from '../../store/chat/useChatStore';
import { useChatControlsStore } from '../../store/chat/useChatControlsStore';
import { ChatWorkspace } from '../chat/components/ChatWorkspace';
import { useWidgetNavStore, type StudioTabId, type WidgetPageId } from './widgetNavStore';
import {
    buildWidgetSlashItems,
    buildWidgetStudioSkillPrompt,
    buildWidgetStudioSnapshot,
} from './studio/widgetStudioContext';

/**
 * Reuses the App's existing ChatWorkspace right inside the Website Widget sidebar.
 * Sessions are isolated via `header.app.scope = 'widget_studio'` so they stay hidden
 * from the main chat list without requiring an Engine rebuild.
 */
export function WidgetSidebarChat() {
    const hydrated = useChatStore(state => state.isHydrated);
    const activeSessionId = useChatStore(state => state.activeSessionId);
    const page = useWidgetNavStore(state => state.page);
    const studioTab = useWidgetNavStore(state => state.studioTab);
    const widgetId = useWidgetNavStore(state => state.widgetId);
    const linkedProjectName = useWidgetNavStore(state => state.linkedProjectName);
    const liveConfig = useWidgetNavStore(state => state.liveConfig);
    const openStudioTab = useWidgetNavStore(state => state.openStudioTab);
    const setPage = useWidgetNavStore(state => state.setPage);
    const [ready, setReady] = useState(false);

    const snapshot = useMemo(
        () => buildWidgetStudioSnapshot({ widgetId, page, studioTab, linkedProjectName, config: liveConfig }),
        [widgetId, page, studioTab, linkedProjectName, liveConfig],
    );
    const skillPrompt = useMemo(() => buildWidgetStudioSkillPrompt(snapshot), [snapshot]);
    const slashItems = useMemo(() => buildWidgetSlashItems(), []);

    // Keep the dedicated built-in widget skill + live sanitized JSON synced in real time on this session.
    useEffect(() => {
        if (!ready) return;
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
    }, [ready, activeSessionId, skillPrompt]);

    // Prepare a clean draft session for this widget when the sidebar Chat opens.
    useEffect(() => {
        if (!hydrated) return;
        let active = true;
        void useChatStore.getState().switchSession(null, false).then(() => {
            if (active) setReady(true);
        });
        return () => { active = false; };
    }, [hydrated, widgetId]);

    // Tag newly created session header with widget_studio scope so it stays hidden from normal chat list.
    useEffect(() => {
        if (!ready || !activeSessionId) return;
        void chatRecordsApi
            .saveHeader(activeSessionId, `Widget Studio · ${widgetId}`, undefined, {
                scope: 'widget_studio',
                widgetId,
            })
            .catch(() => { /* offline or read-only */ });
    }, [ready, activeSessionId, widgetId]);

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

    if (!hydrated || !ready) {
        return <PageSkeleton variant="chat" label="Loading widget chat" />;
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <ChatWorkspace
                projectChat
                slashItems={slashItems}
                onSlashPick={onSlashPick}
            />
        </div>
    );
}
