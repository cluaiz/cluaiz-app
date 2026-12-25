import { useEngineStore } from './useEngineStore';
import { useSystemEventsStore } from './useSystemEventsStore';

/**
 * Keeps "the Engine is off" true. The settings are read once, so without this an Engine that ended later still looked
 * connected. The reader of the Engine's events notices the end (`lost`). When an Engine answers again, whoever started
 * it, the settings are read again. Returns the unsubscribe.
 */
export function watchEngine(): () => void {
    return useSystemEventsStore.subscribe(({ lost }, previous) => {
        if (lost === previous.lost) return;
        const { fetchStatus, initEngineSettings } = useEngineStore.getState();
        if (lost && fetchStatus === 'success') useEngineStore.setState({ fetchStatus: 'error' });
        else if (!lost && fetchStatus === 'error') void initEngineSettings();
    });
}
