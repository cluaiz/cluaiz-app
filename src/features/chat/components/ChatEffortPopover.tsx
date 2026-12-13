import React from 'react';
import { ChatEffortPopover as ChatEffortPopoverView, type ChatEffortPopoverProps } from '@cluaiz/ui/chat';
import { useChatControlsStore } from '../../../store/chat/useChatControlsStore';

/**
 * The reasoning effort control in the App: the @cluaiz/ui ChatEffortPopover (the same one the component showcase
 * draws); its sliders button opens the App's chat settings panel.
 */
export const ChatEffortPopover: React.FC<Omit<ChatEffortPopoverProps, 'onOpenSettings'>> = props => (
    <ChatEffortPopoverView {...props} onOpenSettings={() => useChatControlsStore.getState().setPanelOpen(true)} />
);
