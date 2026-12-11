import React from 'react';
import { ChevronDown, Plus, Cloud } from '../../../../packages/sdk/src/icons/animated/named';
import { toast } from '../../../components/ui/toast';
import { useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { ModelPickerList } from './ModelPickerList';
import { formatModelName } from './chatInputHelpers';
import { Button } from '../../../../packages/sdk/src/ui';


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

/** Local and cloud model picker button and dropdown in the chat composer / top bar. */
export const ChatModelSelector: React.FC<ChatModelSelectorProps> = ({
    modelRef,
    modelListRef,
    isModelOpen,
    onToggleOpen,
    onClose,
    modelSlot,
    currentModel,
    modelLogos,
    chatModels,
    cloudModels,
    onSelectCloudModel,
    onOpenModelsPage,
}) => (
    <div className="relative" ref={modelRef}>
        <Button variant="bare"
            type="button"
            onClick={onToggleOpen}
            className={`flex items-center gap-1 @lg/chat:gap-1.5 px-2 py-1.5 rounded-lg transition-colors text-px-11 @lg/chat:text-xs font-medium shrink min-w-0 max-w-[130px] @lg/chat:max-w-[160px] @2xl/chat:max-w-[200px] border border-transparent cursor-pointer ${isModelOpen ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
            title={currentModel.fullName}
        >
            {currentModel.isCloud
                ? modelLogos.cloud(currentModel.id, cloudModels.find(item => item.model === currentModel.id)?.provider ?? '')
                : modelLogos.local(chatModels.models.find(item => item.id === currentModel.id))}
            <span className="truncate min-w-0 block">{currentModel.shortName}</span>
            <ChevronDown className="w-3.5 h-3.5 ml-0.5 flex-shrink-0 opacity-70" />
        </Button>

        {isModelOpen && (
            <div className={`absolute left-0 w-72 max-w-[calc(100cqw-1rem)] bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col max-h-[min(30rem,70vh)] ${modelSlot ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
                <ModelPickerList
                    listRef={modelListRef}
                    rowText="text-px-11 @lg/chat:text-xs"
                    disabled={chatModels.selecting}
                    local={chatModels.models.map(entry => ({ id: entry.id, label: formatModelName(entry.id).fullName, entry }))}
                    cloud={cloudModels.map(model => ({ model: model.model, id: model.id, provider: model.provider }))}
                    selected={currentModel.id || null}
                    onPick={async (id, place) => {
                        if (place === 'cloud') { onSelectCloudModel(id); return; }
                        try {
                            useProvidersStore.getState().setChatModel(null);
                            if (await chatModels.select(id)) onClose();
                        } catch (e) {
                            toast.error(e instanceof Error ? e.message : 'Failed to select model');
                        }
                    }}
                    localNotice={<>
                        {chatModels.error && (
                            <Button variant="bare"
                                type="button"
                                onClick={chatModels.retry}
                                className="px-2 py-1 text-xs text-[var(--text-muted)] text-left"
                                title={chatModels.error}
                            >
                                Model list failed. Retry
                            </Button>
                        )}
                        {!chatModels.loading && !chatModels.error && chatModels.models.length === 0 && (
                            <p className="px-2 py-1 text-xs text-[var(--text-muted)]">No local models installed.</p>
                        )}
                    </>}
                    cloudNotice={cloudModels.length === 0 && (
                        <Button variant="bare"
                            type="button"
                            onClick={() => onOpenModelsPage('cloud')}
                            className="w-full px-2 py-1 text-xs text-left text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                            Add a provider in Toolkit → AI Models → Cloud
                        </Button>
                    )}
                />
                <div className="flex shrink-0 gap-1 border-t border-[var(--border-color)]/60 p-1.5">
                    <Button variant="bare"
                        type="button"
                        onClick={() => onOpenModelsPage('local')}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-px-11 font-medium text-[var(--text-secondary)] whitespace-nowrap hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" /> Install models
                    </Button>
                    <Button variant="bare"
                        type="button"
                        onClick={() => onOpenModelsPage('cloud')}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-px-11 font-medium text-[var(--text-secondary)] whitespace-nowrap hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                        <Cloud className="w-3.5 h-3.5 shrink-0" /> Add provider
                    </Button>
                </div>
            </div>
        )}
    </div>
);
