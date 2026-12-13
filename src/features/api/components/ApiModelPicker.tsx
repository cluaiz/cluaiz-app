import { Dropdown } from '@cluaiz/ui/select';
import { ModelPickerList, type PickerCloudModel, type PickerExtra, type PickerLocalModel } from '../../chat/components/ModelPickerList';
import { useModelLogos } from '../../chat/components/ChatModelLogo';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';

interface Props {
    value: string;
    onChange: (value: string) => void;
    local: PickerLocalModel[];
    cloud: PickerCloudModel[];
    extras: PickerExtra[];
}

/**
 * The API explorer's model choice: the SDK Dropdown (button trigger at --control-h-sm, the chosen model's logo
 * and name) with the chat picker's list (Local and Cloud tabs, family groups) as its content.
 */
export function ApiModelPicker({ value, onChange, local, cloud, extras }: Props) {
    const logos = useModelLogos();
    const cloudModel = cloud.find(model => model.model === value);
    const localModel = local.find(model => model.id === value);
    const label = extras.find(extra => extra.value === value)?.label || cloudModel?.id || localModel?.label || value || 'Choose a model';
    const total = local.length + cloud.length + extras.length;
    const logo = cloudModel ? logos.cloud(cloudModel.model, cloudModel.provider)
        : localModel ? logos.local(localModel.entry ?? ({ id: localModel.id } as ModelRegistryEntry)) : null;

    return (
        <Dropdown size="sm" icon={logo} label={total === 0 ? 'No compatible models' : label} title={value} disabled={total === 0}
            className="max-w-[280px]" panelClassName="w-80 max-h-[min(28rem,70vh)]"
            footer={cloud.length > 0 && <p className="shrink-0 border-t border-[var(--border-color)] px-sm pt-sm text-2xs text-[var(--text-muted)]">A cloud model sends the request on to its provider.</p>}>
            {({ close }) => (
                <ModelPickerList local={local} cloud={cloud} extras={extras} selected={value}
                    onPick={next => { onChange(next); close(); }}
                    localNotice={local.length === 0 && <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No installed model fits this API.</p>}
                    cloudNotice={cloud.length === 0 && <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No cloud model of this kind. Add a provider in Toolkit → AI Models → Cloud.</p>} />
            )}
        </Dropdown>
    );
}
