import React from 'react';
import { createPortal } from 'react-dom';
import { Plus as LucidePlus } from '@cluaiz/ui/icon';
import { BackButton } from '@cluaiz/ui/button';
import { StudioPaneTabs } from '../../features/automation/studio/studioPane';
import { Tooltip } from '@cluaiz/ui/feedback';
import { ChatContextMenu } from '../ui/context-menu/ChatContextMenu';
import { LabelModal } from '@cluaiz/ui/overlay';
import { CloseSidebarButton } from './SidebarButtons';
import { SidebarBodySwitch } from './SidebarBodySwitch';
import type { SidebarChatItem } from './sidebarChatGrouping';


interface SidebarFlyoutPortalProps {
    contextMenu: { chatId: string; x: number; y: number } | null;
    chats: SidebarChatItem[];
    chatReadOnly: (id: string) => boolean;
    onCloseContextMenu: () => void;
    onEditChat: (id: string) => void;
    onPinChat: (id: string) => void;
    onSelectMessages: (id: string) => void;
    onOpenLabelModal: (id: string) => void;
    onToggleFavourite: (id: string) => void;
    onArchiveChat: (id: string) => void;
    onToggleMute: (id: string) => void;
    isLabelModalOpen: boolean;
    onCloseLabelModal: () => void;
    poolRibbons: string[];
    targetChatTags: string[];
    onApplyLabel: (tagName: string, color: string) => void;
    onCreateLabel: (tagName: string, color: string) => void;
    onDeleteLabel: (tagName: string) => void;
    sidebarCollapsed: boolean;
    isFlyoutOpen: boolean;
    flyoutRef: React.RefObject<HTMLDivElement | null>;
    handleFlyoutOpen: () => void;
    handleFlyoutLeave: () => void;
    sidebarPosition: 'left' | 'right';
    activeView: string;
    toolkitShowHub: boolean;
    toolkitBackToHub: () => void;
    sidebarTitle: string;
    /** An open automation's Nodes | Chat tabs take the title's place */
    studioTabs?: boolean;
    appsView: boolean;
    filteredChatsCount: number;
    startSidebarChat: () => void;
    onCloseFlyout: () => void;
    projectChatsId?: string;
    automationFlyoutRef: (node: HTMLDivElement | null) => void;
    renderChatDirectory: (inFlyout: boolean) => React.ReactNode;
    renderAppsDirectory: () => React.ReactNode;
}

/** Portaled context menu, label modal, and collapsed-sidebar floating flyout drawer. */
export const SidebarFlyoutPortal: React.FC<SidebarFlyoutPortalProps> = (props) => {
    if (typeof document === 'undefined') return null;
    const {
        contextMenu, chats, chatReadOnly, onCloseContextMenu, onEditChat, onPinChat,
        onSelectMessages, onOpenLabelModal, onToggleFavourite, onArchiveChat, onToggleMute,
        isLabelModalOpen, onCloseLabelModal, poolRibbons, targetChatTags, onApplyLabel,
        onCreateLabel, onDeleteLabel, sidebarCollapsed, isFlyoutOpen, flyoutRef,
        handleFlyoutOpen, handleFlyoutLeave, sidebarPosition, activeView, toolkitShowHub,
        toolkitBackToHub, sidebarTitle, studioTabs, appsView, filteredChatsCount, startSidebarChat,
        onCloseFlyout, projectChatsId, automationFlyoutRef, renderChatDirectory, renderAppsDirectory,
    } = props;
    const menuChat = chats.find(c => c.id === contextMenu?.chatId);

    return createPortal(
        <>
            <ChatContextMenu
                x={contextMenu?.x || 0}
                y={contextMenu?.y || 0}
                isOpen={!!contextMenu && !chatReadOnly(contextMenu.chatId)}
                isPinned={menuChat?.pinned || false}
                isFavourite={menuChat?.favourite || false}
                isMuted={menuChat?.muted || false}
                status={menuChat?.archived ? 'archived' : 'active'}
                onClose={onCloseContextMenu}
                onEdit={() => { if (contextMenu?.chatId) { onEditChat(contextMenu.chatId); onCloseContextMenu(); } }}
                onPin={() => { if (contextMenu?.chatId) onPinChat(contextMenu.chatId); }}
                onSelectMessages={() => { if (contextMenu?.chatId) onSelectMessages(contextMenu.chatId); }}
                onAddLabel={() => { if (contextMenu?.chatId) onOpenLabelModal(contextMenu.chatId); }}
                onToggleFavourite={() => { if (contextMenu?.chatId) onToggleFavourite(contextMenu.chatId); }}
                onArchive={() => { if (contextMenu?.chatId) onArchiveChat(contextMenu.chatId); }}
                onToggleMute={() => { if (contextMenu?.chatId) onToggleMute(contextMenu.chatId); }}
                chatId={contextMenu?.chatId || ''}
            />

            <LabelModal
                isOpen={isLabelModalOpen}
                onClose={onCloseLabelModal}
                existingTags={poolRibbons}
                activeTags={targetChatTags}
                onApply={onApplyLabel}
                onCreate={onCreateLabel}
                onDelete={onDeleteLabel}
            />

            {sidebarCollapsed && isFlyoutOpen && (
                <div
                    ref={flyoutRef}
                    data-sidebar-surface
                    onMouseEnter={handleFlyoutOpen}
                    onMouseLeave={handleFlyoutLeave}
                    className="fixed top-3 bottom-3 w-80 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] z-toast flex flex-col overflow-hidden backdrop-blur-2xl animate-fade"
                    style={{
                        left: sidebarPosition === 'left' ? '60px' : 'auto',
                        right: sidebarPosition === 'right' ? '60px' : 'auto',
                        borderStyle: 'var(--border-style)'
                    }}
                >
                    <div className="p-3.5 pb-2.5 flex items-center justify-between border-b border-[var(--border-color)]" style={{ borderStyle: 'var(--border-style)' }}>
                        <div className="flex items-center gap-sm">
                            {activeView === 'toolkit' && !toolkitShowHub ? (
                                <div className="flex min-w-0 items-center gap-sm">
                                    <BackButton label="Back to Models & Tools" onClick={() => toolkitBackToHub()} />
                                    <h3 className="truncate text-base font-extrabold tracking-wide text-[var(--text-primary)]">Models & Tools</h3>
                                </div>
                            ) : studioTabs ? <StudioPaneTabs /> : (
                                <h3 className="text-base font-extrabold tracking-wide text-[var(--text-primary)]">
                                    {sidebarTitle}
                                </h3>
                            )}
                            {!appsView && activeView !== 'automation' && activeView !== 'notebook' && activeView !== 'profile' && (
                                <span className="text-2xs px-sm py-0.5 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-color)]">
                                    {activeView === 'apis' || activeView === 'toolkit' ? '' : filteredChatsCount}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-xs">
                            {!appsView && activeView !== 'apis' && activeView !== 'toolkit' && activeView !== 'automation' && activeView !== 'notebook' && activeView !== 'profile' && (
                                <Tooltip title="New Chat" position="bottom">
                                    <button
                                        onClick={startSidebarChat}
                                        className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                                    >
                                        <LucidePlus className="w-4 h-4 text-[var(--text-primary)]" strokeWidth={2.2} />
                                    </button>
                                </Tooltip>
                            )}
                            <CloseSidebarButton sidebarPosition={sidebarPosition} onClick={onCloseFlyout} />
                        </div>
                    </div>

                    <SidebarBodySwitch
                        activeView={activeView}
                        appsView={appsView}
                        inFlyout
                        projectChatsId={projectChatsId}
                        automationRef={automationFlyoutRef}
                        renderChatDirectory={renderChatDirectory}
                        renderAppsDirectory={renderAppsDirectory}
                        onCloseFlyout={onCloseFlyout}
                    />
                </div>
            )}
        </>,
        document.body
    );
};
