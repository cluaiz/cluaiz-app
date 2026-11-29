import type { SystemEventRecord } from '../../../api/engine/system/events';
import type { ModelLoadEvent, ModelLoadEventKind } from '../../../api/engine/models/models.types';
import type { ChatModelLoadState } from '../../../store/chat/types';
import { reduceChatModelLoading } from './chatRequest';

const kinds: Readonly<Record<string, ModelLoadEventKind>> = {
    'model.load_started': 'started',
    'model.load_step': 'step',
    'model.load_retry': 'retry',
    'model.loaded': 'loaded',
    'model.load_failed': 'failed',
    'model.load_refused': 'refused',
};

export function appendChatLoadActivity(
    current: ChatModelLoadState | undefined, model: string, events: readonly SystemEventRecord[],
): ChatModelLoadState | undefined {
    for (const event of events) {
        const kind = kinds[event.name];
        if (!kind || event.data.model !== model) continue;
        const load = { ...event.data, model, kind } as ModelLoadEvent;
        current = reduceChatModelLoading(current, {
            stage: 'model_loading',
            state: kind === 'loaded' ? 'completed' : kind === 'failed' || kind === 'refused' ? 'failed' : 'running',
            load,
        }, model);
    }
    return current;
}
