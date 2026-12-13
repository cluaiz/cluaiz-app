import { EmbeddingRoomSection } from './EngineMaintenance';
import { EngineContractSettings } from './EngineContractSettings';

// The embedding model's GPU layers and batch size are the shared GGUF settings on the Inference page;
// ONNX settings are on the Inference page too. "Vectorize User Input" and "Vectorize AI Responses" are
// not shown here: the Engine lists them as unused fields (cluaiz security/src/permission_schema.rs
// UNUSED_FIELDS), and Settings > Security & Access already shows them as not used yet.
export function VectorSettings() {
    return (
        <div className="space-y-2xl select-none">
            <EmbeddingRoomSection />
            <EngineContractSettings section="embeddings" />
        </div>
    );
}
