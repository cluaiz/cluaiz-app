import type { WidgetStudioConfig } from './types';
import { AdvancedTab } from './window/AdvancedTab';
import { ChatTab } from './window/ChatTab';
import { PagesBuilderTab } from './window/PagesBuilderTab';
import { ThemeTab } from './window/ThemeTab';
import type { WindowSubTabId } from './window/windowTypes';

export const WINDOW_BUILDER_TABS: Array<{ id: WindowSubTabId; label: string }> = [
    { id: 'theme', label: 'Theme' },
    { id: 'pages', label: 'Pages' },
    { id: 'chat', label: 'Chat UI' },
    { id: 'advanced', label: 'Advanced' },
];

export function WindowStudioEditor({
    subTab,
    config,
    canEdit,
    previewOpen,
    selectedBlockId = null,
    onSelectBlock,
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onFocusPage,
    onPatch,
}: {
    subTab: WindowSubTabId;
    config: WidgetStudioConfig;
    canEdit: boolean;
    previewOpen: boolean;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string | null) => void;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onFocusPage?: (pageId: string) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    return (
        <div className="flex flex-col gap-lg">
            {subTab === 'theme' && (
                <ThemeTab
                    config={config}
                    canEdit={canEdit}
                    previewOpen={previewOpen}
                    onPreviewOpenChange={onPreviewOpenChange}
                    onPreviewVisibleChange={onPreviewVisibleChange}
                    onPatch={onPatch}
                />
            )}
            {subTab === 'pages' && (
                <PagesBuilderTab
                    config={config}
                    canEdit={canEdit}
                    selectedBlockId={selectedBlockId}
                    onSelectBlock={onSelectBlock}
                    onPatch={onPatch}
                    onFocusPage={onFocusPage}
                />
            )}
            {subTab === 'chat' && <ChatTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'advanced' && <AdvancedTab config={config} canEdit={canEdit} onPatch={onPatch} />}
        </div>
    );
}
