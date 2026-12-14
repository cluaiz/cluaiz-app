import React from 'react';
import { createRoot } from 'react-dom/client';
import { ChatWindow, useAppChat, type ChatConnection } from '@cluaiz/ui/chat';
import type { GuestExtensionSDK } from '@cluaiz/extension-sdk/guest';
import '@cluaiz/ui/styles.css';

// Enforce compatibility with the real guest type in a separately installed project.
export function Guest({ sdk, model }: { sdk: GuestExtensionSDK; model: string }) {
    const { props, issue } = useAppChat(sdk, model);
    return <><div role="status">{issue}</div><ChatWindow {...props} /></>;
}

const requests: unknown[] = [];
const state = { requests, cancelled: 0, fail: false };
const connection: ChatConnection = {
    grantedCapabilities: location.search === '?viewer' ? [] : ['ai.stream'],
    ai: { stream(request, emit) {
        requests.push(request);
        let finish!: () => void;
        const result = new Promise<void>((resolve, reject) => {
            finish = resolve;
            if (state.fail) { reject(new Error('Controlled service failure')); return; }
            emit({ type: 'reasoning', text: 'Reading input' });
            emit({ type: 'text', text: 'Received ' });
            if (request.input !== 'wait') {
                emit({ type: 'text', text: request.input });
                resolve();
            }
        });
        return { result, cancel: () => { state.cancelled++; finish(); } };
    } },
};
function Consumer() {
    const session = useAppChat(connection, 'test-model');
    Object.assign(window, { session, state });
    return <ChatWindow {...session.props} />;
}
createRoot(document.getElementById('root')!).render(<Consumer />);
