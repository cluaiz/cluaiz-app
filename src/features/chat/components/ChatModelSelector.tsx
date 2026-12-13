import React from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { ChatModelSelector as ChatModelSelectorView } from '@cluaiz/ui/chat';
import { useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useModelLogos } from './ChatModelLogo';
import { formatModelName } from './chatInputHelpers';

interface ChatModelSelectorProps {
    modelRef: React.RefObject<HTMLDivElement | null>;
    modelListRef: React.RefObject<HTMLDivElement | null>;
    isModelOpen: boolean;
    onToggleOpen: () => void;
    onClose: () => void;
    modelSlot: HTMLElement | null;
    currentModel: { id: string; fullName: string; shortName: string; isCloud: boolean };
    modelLogos: { cloud: (id: string, provider: string) => React.ReactNode; local: (entry: any) => React.ReactNode };
    chatModels: { models: any[]; selecting: boolean; loading: boolean; error: string | null; select: (id: string) => Promise<boolean>; retry: () => void };
    cloudModels: Array<{ model: string; id: string; provider: string }>;
    onSelectCloudModel: (id: string) => void;
    onOpenModelsPage: (place: 'local' | 'cloud') => void;
}

/**
 * The model picker in the App: the @cluaiz/ui ChatModelSelector (the same one the component showcase draws) fed
 * with the Engine's local models, the cloud providers' models and the catalogue logos.
 */
export const ChatModelSelector: React.FC<ChatModelSelectorProps> = ({
    modelRef, modelListRef, isModelOpen, onToggleOpen, onClose, modelSlot, currentModel, modelLogos,
    chatModels, cloudModels, onSelectCloudModel, onOpenModelsPage,
}) => {
    const logos = useModelLogos();
    return (
        <ChatModelSelectorView
            modelRef={modelRef}
            modelListRef={modelListRef}
            isModelOpen={isModelOpen}
            onToggleOpen={onToggleOpen}
            onClose={onClose}
            side={modelSlot ? 'bottom' : 'top'}
            currentModel={currentModel}
            currentLogo={currentModel.isCloud
                ? modelLogos.cloud(currentModel.id, cloudModels.find(item => item.model === currentModel.id)?.provider ?? '')
                : modelLogos.local(chatModels.models.find(item => item.id === currentModel.id))}
            local={chatModels.models.map(entry => ({ id: entry.id, label: formatModelName(entry.id).fullName, entry }))}
            cloud={cloudModels.map(model => ({ model: model.model, id: model.id, provider: model.provider }))}
            logos={logos}
            selecting={chatModels.selecting}
            loading={chatModels.loading}
            error={chatModels.error}
            onRetry={chatModels.retry}
            onPick={async (id, place) => {
                if (place === 'cloud') { onSelectCloudModel(id); return; }
                try {
                    useProvidersStore.getState().setChatModel(null);
                    if (await chatModels.select(id)) onClose();
                } catch (e) {
                    toast.error(e instanceof Error ? e.message : 'Failed to select model');
                }
            }}
            onOpenModelsPage={onOpenModelsPage}
        />
    );
};
