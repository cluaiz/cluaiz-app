import React from 'react';
import { ChatAttachMenu as ChatAttachMenuView, type ChatAttachMenuProps as ViewProps } from '@cluaiz/ui/chat';
import { useChatControlsStore } from '../../../store/chat/useChatControlsStore';
import { openToolkitSection } from './chatInputHelpers';

type Props = Omit<ViewProps, 'onUpload' | 'onBrowse' | 'onOpenSettings'> & {
    fileInputRef: React.RefObject<HTMLInputElement | null>;
};

/**
 * The composer "+" menu in the App: the @cluaiz/ui ChatAttachMenu (the same one the component showcase draws)
 * wired to the App's file input, Toolkit navigation and chat settings panel.
 */
export const ChatAttachMenu: React.FC<Props> = ({ fileInputRef, ...props }) => (
    <ChatAttachMenuView
        {...props}
        onUpload={() => fileInputRef.current?.click()}
        onBrowse={openToolkitSection}
        onOpenSettings={() => useChatControlsStore.getState().setPanelOpen(true)}
    />
);
