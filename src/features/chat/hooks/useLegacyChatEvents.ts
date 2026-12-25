import { useEffect } from 'react';

/** Boots the Engine with the main chat when the settings say so. The words of an answer come to `useChatSend`, which owns its request. */
export function useLegacyChatEvents(enabled: boolean, launchOnStartup: boolean) {
    useEffect(() => {
        if (!enabled || !launchOnStartup) return;
        void import('../../../core/engine').then(({ cluaizEngine }) => cluaizEngine.boot()).catch(console.error);
    }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
}
