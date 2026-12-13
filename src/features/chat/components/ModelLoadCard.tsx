import { ModelLoadCard as ModelLoadCardView } from '@cluaiz/ui/chat';
import type { ChatModelLoadState } from '../../../store/chat/types';
import { useEngineStore } from '../../../store/engine/useEngineStore';

/** The SDK ModelLoadCard with the installed model's facts from the Engine store */
export function ModelLoadCard({ modelLoad }: { modelLoad?: ChatModelLoadState }) {
    const modelId = modelLoad?.plan?.model_id ?? modelLoad?.model ?? modelLoad?.steps.find(step => step.model)?.model;
    const installed = useEngineStore(state => modelId ? state.installedModelsMap[modelId] : undefined);
    return <ModelLoadCardView modelLoad={modelLoad} installed={installed} />;
}
