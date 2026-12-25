import { INITIAL_NOTIF_SIM, type NotifSimState } from './NotifBubble';
import { LauncherEditor } from './LauncherEditor';
import { WindowStudioEditor } from './WindowStudioEditor';
import { BehaviorTab } from './window/BehaviorTab';
import type { InlineCardKey, PreviewHighlightZone, WindowSubTabId } from './window/windowTypes';
import type { WidgetStudioConfig } from './types';

export type StudioTab = 'install' | 'knowledge' | 'launcher' | 'window' | 'behavior';

export function StudioEditor({
    tab,
    windowSubTab = 'theme',
    config,
    readOnly,
    saving,
    previewOpen = false,
    notifSim = INITIAL_NOTIF_SIM,
    notifPaused = false,
    onNotifHoverChange,
    onTriggerNow = () => {},
    onDismissPopup = () => {},
    onClearNotif = () => {},
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onFocusPage,
    selectedBlockId = null,
    onSelectBlock,
    onHighlight,
    onPatch,
}: {
    tab: StudioTab;
    windowSubTab?: WindowSubTabId;
    config: WidgetStudioConfig;
    readOnly: boolean;
    saving: boolean;
    previewOpen?: boolean;
    notifSim?: NotifSimState;
    notifPaused?: boolean;
    onNotifHoverChange?: (hovered: boolean) => void;
    onTriggerNow?: () => void;
    onDismissPopup?: () => void;
    onClearNotif?: () => void;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onFocusPage?: (pageId: string) => void;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string | null) => void;
    onHighlight?: (zone: PreviewHighlightZone, label: string, cardKey?: InlineCardKey) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const canEdit = !readOnly && !saving;
    const patch = onPatch;

    return (
        <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-lg pb-2xl">
                    {tab === 'launcher' && (
                        <LauncherEditor
                            config={config}
                            canEdit={canEdit}
                            notifSim={notifSim}
                            notifPaused={notifPaused}
                            onNotifHoverChange={onNotifHoverChange}
                            onTriggerNow={onTriggerNow}
                            onDismissPopup={onDismissPopup}
                            onClearNotif={onClearNotif}
                            onPatch={patch}
                        />
                    )}

                    {tab === 'window' && (
                        <WindowStudioEditor
                            subTab={windowSubTab}
                            config={config}
                            canEdit={canEdit}
                            previewOpen={previewOpen}
                            selectedBlockId={selectedBlockId}
                            onSelectBlock={onSelectBlock}
                            onPreviewOpenChange={onPreviewOpenChange}
                            onPreviewVisibleChange={onPreviewVisibleChange}
                            onFocusPage={onFocusPage}
                            onHighlight={onHighlight}
                            onPatch={patch}
                        />
                    )}

                    {tab === 'behavior' && (
                        <BehaviorTab
                            config={config}
                            canEdit={canEdit}
                            onPatch={patch}
                        />
                    )}
        </div>
    );
}
