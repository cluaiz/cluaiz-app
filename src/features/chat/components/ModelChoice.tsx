import { useState, type ReactNode } from 'react';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { ModelPickerList, type PickerCloudModel, type PickerExtra, type PickerLocalModel } from './ModelPickerList';
import { useModelLogos } from './ChatModelLogo';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';

interface Props {
    value: string;
    onChange: (value: string) => void;
    local: PickerLocalModel[];
    cloud: PickerCloudModel[];
    /** Rows above the lists, such as "The default chat model" */
    extras?: PickerExtra[];
    /** The button's text when nothing is chosen */
    placeholder?: string;
    /** Said in the Local tab when it is empty */
    localNotice?: ReactNode;
    /** Said in the Cloud tab when it is empty */
    cloudNotice?: ReactNode;
    className?: string;
    /** A row to type a model id the lists do not have (a provider set up on another machine), as `<provider>/<model>` */
    typed?: boolean;
}

/**
 * One model choice for a form: the SDK Dropdown (button trigger at --control-h-sm, the chosen model's logo and name)
 * with the chat picker's list (Local and Cloud tabs, family groups) as its content. The API Explorer and the
 * automation steps use it, so a model is picked the same way everywhere. A cloud model's value is `<provider>/<model>`.
 */
export function ModelChoice({ value, onChange, local, cloud, extras = [], placeholder = 'Choose a model', localNotice, cloudNotice, className = 'max-w-[280px]', typed = false }: Props) {
    const logos = useModelLogos();
    const [draft, setDraft] = useState('');
    const cloudModel = cloud.find(model => model.model === value);
    const localModel = local.find(model => model.id === value);
    const label = extras.find(extra => extra.value === value)?.label || cloudModel?.id || localModel?.label || value || placeholder;
    const total = local.length + cloud.length + extras.length;
    const logo = cloudModel ? logos.cloud(cloudModel.model, cloudModel.provider)
        : localModel ? logos.local(localModel.entry ?? ({ id: localModel.id } as ModelRegistryEntry)) : null;

    return (
        <Dropdown size="sm" icon={logo} label={total === 0 ? 'No compatible models' : label} title={value} disabled={total === 0 && !typed}
            className={className} panelClassName="w-80 max-h-[min(28rem,70vh)]"
            footer={cloud.length > 0 && <p className="shrink-0 border-t border-[var(--border-color)] px-sm pt-sm text-2xs text-[var(--text-muted)]">A cloud model sends the request on to its provider.</p>}>
            {({ close }) => <>
                {typed && <div className="px-sm pt-sm">
                    <Input sizeVariant="sm" aria-label="Type a model id" placeholder="Type a model id, as groq/llama-3.3-70b" value={draft}
                        onChange={event => setDraft(event.target.value)}
                        onKeyDown={event => { if (event.key !== 'Enter' || !draft.trim()) return; event.preventDefault(); onChange(draft.trim()); setDraft(''); close(); }} />
                </div>}
                <ModelPickerList local={local} cloud={cloud} extras={extras} selected={value}
                    onPick={next => { onChange(next); close(); }}
                    localNotice={local.length === 0 && (localNotice ?? <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No installed model fits here.</p>)}
                    cloudNotice={cloud.length === 0 && (cloudNotice ?? <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No cloud model of this kind. Add a provider in the Cluaiz Store under Models, Cloud.</p>)} />
            </>}
        </Dropdown>
    );
}
