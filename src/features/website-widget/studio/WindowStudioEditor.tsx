import { useState } from 'react';
import { AppWindow, FileText, HelpCircle, Home, Info, LayoutGrid, MessageSquare } from 'lucide-react';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetStudioConfig } from './types';
import { AboutTab, FaqTab, FormTab } from './window/FaqFormAboutTabs';
import { ChatTab } from './window/ChatTab';
import { HomeTab } from './window/HomeTab';
import { LayoutTab } from './window/LayoutTab';
import { NavigationTab } from './window/NavigationTab';
import type { WindowSubTabId } from './window/windowTypes';

const SUB_TABS: Array<{ id: WindowSubTabId; label: string; Icon: typeof AppWindow }> = [
    { id: 'layout', label: 'Layout', Icon: AppWindow },
    { id: 'nav', label: 'Navigation', Icon: LayoutGrid },
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'chat', label: 'Chat', Icon: MessageSquare },
    { id: 'faq', label: 'FAQ', Icon: HelpCircle },
    { id: 'form', label: 'Form', Icon: FileText },
    { id: 'about', label: 'About', Icon: Info },
];

export function WindowStudioEditor({
    config,
    canEdit,
    previewOpen,
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    previewOpen: boolean;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const [subTab, setSubTab] = useState<WindowSubTabId>('layout');

    return (
        <div className="flex flex-col gap-lg">
            <div className="overflow-x-auto">
                <Tabs
                    variant="segment"
                    size="md"
                    fullWidth
                    value={subTab}
                    onChange={val => setSubTab(val as WindowSubTabId)}
                    aria-label="Chat window studio sections"
                    items={SUB_TABS.map(({ id, label, Icon }) => ({
                        id,
                        label,
                        icon: <Icon style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />,
                    }))}
                />
            </div>

            {subTab === 'layout' && (
                <LayoutTab
                    config={config}
                    canEdit={canEdit}
                    previewOpen={previewOpen}
                    onPreviewOpenChange={onPreviewOpenChange}
                    onPreviewVisibleChange={onPreviewVisibleChange}
                    onPatch={onPatch}
                />
            )}
            {subTab === 'nav' && <NavigationTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'home' && <HomeTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'chat' && <ChatTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'faq' && <FaqTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'form' && <FormTab config={config} canEdit={canEdit} onPatch={onPatch} />}
            {subTab === 'about' && <AboutTab config={config} canEdit={canEdit} onPatch={onPatch} />}
        </div>
    );
}
