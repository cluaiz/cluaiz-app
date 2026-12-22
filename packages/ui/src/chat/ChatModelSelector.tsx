import React from 'react';
import { ChevronDown, Plus, Cloud } from '../icon/lucide';
import { Button } from '../button';
import { Dropdown, DropdownItem } from '../select';
import { ModelPickerList, type ModelPickerLogos, type PickerCloudModel, type PickerLocalModel } from './ModelPickerList';

export interface ChatModelSelectorProps {
    modelRef?: React.Ref<HTMLDivElement>;
    modelListRef?: React.Ref<HTMLDivElement>;
    isModelOpen: boolean;
    onToggleOpen: () => void;
    onClose: () => void;
    /** 'bottom' when the picker sits in the top bar, 'top' (default) when it sits in the composer. */
    side?: 'top' | 'bottom';
    currentModel: { id: string; fullName: string; shortName: string; isCloud: boolean };
    /** The logo shown on the trigger next to the model name. */
    currentLogo?: React.ReactNode;
    local: PickerLocalModel[];
    cloud: PickerCloudModel[];
    logos?: ModelPickerLogos;
    /** The trigger does not open (ChatWindow sets it when there is no model to pick). */
    disabled?: boolean;
    /** True while the Engine switches the model: rows do not react. */
    selecting?: boolean;
    loading?: boolean;
    /** The model list failed to load; with onRetry a "Retry" row is shown. */
    error?: string | null;
    onRetry?: () => void;
    onPick: (id: string, place: 'local' | 'cloud') => void;
    /** "Install models" / "Add provider" footer buttons; hidden without it. */
    onOpenModelsPage?: (place: 'local' | 'cloud') => void;
}

/**
 * Local and cloud model picker of the chat composer / top bar: the Dropdown with the composer's own trigger button
 * and the model list (Local and Cloud tabs, family groups) as its content. It opens down from the top bar slot and
 * up from the composer.
 */
export const ChatModelSelector: React.FC<ChatModelSelectorProps> = ({
    modelRef, modelListRef, isModelOpen, onToggleOpen, onClose, side = 'top', currentModel, currentLogo,
    local, cloud, logos, disabled = false, selecting, loading, error, onRetry, onPick, onOpenModelsPage,
}) => (
    <div className="relative" ref={modelRef}>
        <Dropdown open={isModelOpen && !disabled} onOpenChange={open => (open && !disabled ? onToggleOpen() : onClose())} side={side} align="start"
            panelClassName="!border-0 w-72 max-w-[calc(100cqw-1rem)] max-h-[min(30rem,70vh)] overflow-x-hidden" trigger={<Button variant="bare"
            type="button"
            disabled={disabled}
            className={`ui-chat-chip disabled:opacity-disabled disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors font-medium shrink min-w-0 max-w-[130px] @lg/chat:max-w-[160px] @2xl/chat:max-w-[200px] cursor-pointer ${isModelOpen ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
            title={currentModel.fullName}
        >
            {currentLogo}
            <span className="truncate min-w-0 block">{currentModel.shortName}</span>
            <ChevronDown className="w-3.5 h-3.5 ml-0.5 flex-shrink-0 opacity-70" />
        </Button>} footer={onOpenModelsPage && <>
            <div role="separator" className="ui-dd-separator" />
            <div className="flex shrink-0 gap-xs">
                <DropdownItem icon={Plus} className="justify-center whitespace-nowrap" onClick={() => onOpenModelsPage('local')}>Install models</DropdownItem>
                <DropdownItem icon={Cloud} className="justify-center whitespace-nowrap" onClick={() => onOpenModelsPage('cloud')}>Add provider</DropdownItem>
            </div>
        </>}>
                <ModelPickerList
                    listRef={modelListRef}
                    logos={logos}
                    rowText="text-xs @lg/chat:text-sm"
                    disabled={selecting}
                    local={local}
                    cloud={cloud}
                    selected={currentModel.id || null}
                    onPick={(id, place) => onPick(id, place === 'cloud' ? 'cloud' : 'local')}
                    localNotice={<>
                        {error && onRetry && (
                            <Button variant="bare"
                                type="button"
                                onClick={onRetry}
                                className="px-sm py-xs text-sm text-[var(--text-muted)] text-left"
                                title={error}
                            >
                                Model list failed. Retry
                            </Button>
                        )}
                        {!loading && !error && local.length === 0 && (
                            <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No local models installed.</p>
                        )}
                    </>}
                    cloudNotice={cloud.length === 0 && onOpenModelsPage && (
                        <Button variant="bare"
                            type="button"
                            onClick={() => onOpenModelsPage('cloud')}
                            className="w-full px-sm py-xs text-sm text-left text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                            Add a provider in Toolkit → AI Models → Cloud
                        </Button>
                    )}
                />
        </Dropdown>
    </div>
);
