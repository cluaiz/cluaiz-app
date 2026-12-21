import React from 'react';
import { ApiSidebar } from '../../features/api/components/ApiSidebar';
import { ToolkitSidebar } from '../../features/extensions/ToolkitSidebar';
import { ProfileNavigation } from '../../features/profile/ProfileNavigation';
import { WorkSidebar } from '../../features/notebook/components/WorkSidebar';

interface SidebarBodySwitchProps {
    activeView: string;
    appsView: boolean;
    inFlyout: boolean;
    projectChatsId?: string;
    automationRef: (node: HTMLDivElement | null) => void;
    renderChatDirectory: (inFlyout: boolean) => React.ReactNode;
    renderAppsDirectory: () => React.ReactNode;
    onCloseFlyout?: () => void;
}

/** Renders the active view's sidebar body inside either the docked panel or the flyout drawer. */
export const SidebarBodySwitch: React.FC<SidebarBodySwitchProps> = ({
    activeView,
    appsView,
    inFlyout,
    projectChatsId,
    automationRef,
    renderChatDirectory,
    renderAppsDirectory,
    onCloseFlyout,
}) => {
    if (activeView === 'apis') {
        return <div className="flex-1 overflow-hidden flex flex-col min-h-0"><ApiSidebar /></div>;
    }
    if (activeView === 'toolkit') {
        return <div className="flex-1 overflow-hidden flex flex-col min-h-0"><ToolkitSidebar /></div>;
    }
    if (activeView === 'notebook') {
        return projectChatsId
            ? <>{renderChatDirectory(inFlyout)}</>
            : <div className="flex-1 overflow-y-auto min-h-0"><WorkSidebar /></div>;
    }
    if (activeView === 'automation') {
        return <div ref={automationRef} className="flex min-h-0 flex-1 flex-col overflow-hidden" />;
    }
    if (activeView === 'profile') {
        return <ProfileNavigation sidebar onNavigate={onCloseFlyout} />;
    }
    return <>{appsView ? renderAppsDirectory() : renderChatDirectory(inFlyout)}</>;
};
