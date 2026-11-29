import React, { useEffect, useRef, useState } from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { ModelPickerList, type PickerCloudModel, type PickerExtra, type PickerLocalModel } from '../../chat/components/ModelPickerList';
import { useModelLogos } from '../../chat/components/ChatModelLogo';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';
const { ChevronDown } = AnimatedIcons;

interface Props {
    value: string;
    onChange: (value: string) => void;
    local: PickerLocalModel[];
    cloud: PickerCloudModel[];
    extras: PickerExtra[];
}

/** The API explorer's model choice: the chat picker's list (Local and Cloud tabs, family groups) under a button */
export function ApiModelPicker({ value, onChange, local, cloud, extras }: Props) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const logos = useModelLogos();
    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', close); document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
    }, [open]);

    const cloudModel = cloud.find(model => model.model === value);
    const localModel = local.find(model => model.id === value);
    const label = extras.find(extra => extra.value === value)?.label || cloudModel?.id || localModel?.label || value || 'Choose a model';
    const total = local.length + cloud.length + extras.length;

    return (
        <div ref={root} className="relative">
            <button type="button" disabled={total === 0} onClick={() => setOpen(!open)} title={value}
                className="h-8 max-w-[280px] px-3 flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[var(--accent-color)]/50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                {cloudModel ? logos.cloud(cloudModel.model, cloudModel.provider)
                    : localModel ? logos.local(localModel.entry ?? ({ id: localModel.id } as ModelRegistryEntry)) : null}
                <span className="truncate">{total === 0 ? 'No compatible models' : label}</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
            </button>
            {open && (
                <div className="absolute left-0 top-full mt-1.5 w-80 max-w-[calc(100vw-1rem)] max-h-[min(28rem,70vh)] flex flex-col bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden z-50">
                    <ModelPickerList local={local} cloud={cloud} extras={extras} selected={value}
                        onPick={next => { onChange(next); setOpen(false); }}
                        localNotice={local.length === 0 && <p className="px-2 py-1 text-xs text-[var(--text-muted)]">No installed model fits this API.</p>}
                        cloudNotice={cloud.length === 0 && <p className="px-2 py-1 text-xs text-[var(--text-muted)]">No cloud model of this kind. Add a provider in Toolkit → AI Models → Cloud.</p>} />
                    {cloud.length > 0 && <p className="shrink-0 border-t border-[var(--border-color)]/60 px-3 py-1.5 text-px-10 text-[var(--text-muted)]">A cloud model sends the request on to its provider.</p>}
                </div>
            )}
        </div>
    );
}
