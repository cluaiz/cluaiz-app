import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ChatWorkspace } from '../features/chat/components/ChatWorkspace';
import { Showcase } from '../../packages/sdk-showcase/src/Showcase';
import { useSdkComponentId } from '../features/extensions/SdkShowcaseNav';

export function ComponentShowcase() {
    const id = useSdkComponentId() || 'foundations-colors';
    return id === 'chat-window' ? <ChatPreview /> : <Showcase hideSidebar activeId={id} />;
}

function ChatPreview() {
    const [live, setLive] = useState(false);
    return <div className="flex flex-col h-full min-h-0">
        <div className="flex items-center flex-wrap gap-sm px-lg py-sm">
            <Button size="sm" variant={live ? 'ghost' : 'secondary'} aria-pressed={!live} onClick={() => setLive(false)}>Sample data</Button>
            <Button size="sm" variant={live ? 'secondary' : 'ghost'} aria-pressed={live} onClick={() => setLive(true)}>Current App chat</Button>
            <span className="text-xs text-[var(--text-secondary)]">{live
                ? 'Live chat. Messages and changes apply to your current conversation.'
                : 'Sample responses. Switch to Current App chat to use your model and microphone.'}</span>
        </div>
        <div className="flex-1 min-h-0 flex flex-col">
            {live ? <ChatWorkspace /> : <Showcase hideSidebar activeId="chat-window" />}
        </div>
    </div>;
}
