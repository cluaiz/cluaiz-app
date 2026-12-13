import React, { useEffect, useState } from 'react';
import { Check, Cloud, HardDrive } from '../../../../packages/sdk/src/icons/animated/named';
import type { ModelRegistryEntry } from '../../../api/engine/models/models.types';
import { groupByFamily, useModelLogos, type ModelFamily } from './ChatModelLogo';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';

export interface PickerLocalModel { id: string; label: string; entry?: ModelRegistryEntry }
export interface PickerCloudModel { model: string; id: string; provider: string }
/** A row above the tabs that is neither local nor cloud ("Model: Auto", "Native extraction") */
export interface PickerExtra { value: string; label: string }

interface Props {
    local: PickerLocalModel[];
    cloud: PickerCloudModel[];
    /** The chosen value: a local id, a cloud `<provider>/<model>` or an extra's value */
    selected: string | null;
    onPick: (value: string, place: 'local' | 'cloud' | 'extra') => void;
    extras?: PickerExtra[];
    disabled?: boolean;
    /** Shown in the Local tab instead of the list: a retry button, "No local models installed." */
    localNotice?: React.ReactNode;
    cloudNotice?: React.ReactNode;
    listRef?: React.Ref<HTMLDivElement>;
    /** Text size of the rows; the chat input shrinks it in a narrow chat */
    rowText?: string;
}

/**
 * The model list of the chat picker and the API explorer (one UI, owner 2026-11-29): Local and Cloud tabs on
 * top, a search box once a tab holds more than 6 models, and each tab grouped by model family. Not taken: one
 * long list with a Local and a Cloud section, where a long local list pushed the cloud models out of sight.
 */
export function ModelPickerList({ local, cloud, selected, onPick, extras = [], disabled, localNotice, cloudNotice, listRef, rowText = 'text-sm' }: Props) {
    const logos = useModelLogos();
    const selectedCloud = !!selected && cloud.some(model => model.model === selected);
    const [tab, setTab] = useState<'local' | 'cloud'>(selectedCloud || (!local.length && cloud.length) ? 'cloud' : 'local');
    const [query, setQuery] = useState('');
    // The tab follows the chosen model when it changes from outside (another chat, a payload edit)
    useEffect(() => { if (selectedCloud) setTab('cloud'); }, [selectedCloud]);
    useEffect(() => setQuery(''), [tab]);

    const q = query.trim().toLowerCase();
    const row = (key: string, chosen: boolean, logo: React.ReactNode, name: string, note: string | undefined, pick: () => void) => (
        <Button variant="bare" type="button" key={key} data-chosen-model={chosen} disabled={disabled} onClick={pick} title={name}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 ${rowText} font-medium rounded-lg transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-100 ${chosen ? 'bg-[var(--bg-tertiary)] text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}>
            <span className="flex items-center gap-1.5 truncate min-w-0">
                {logo}
                <span className="truncate">{name}</span>
                {note && <span className="text-2xs text-[var(--text-muted)] truncate">{note}</span>}
            </span>
            {chosen && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)]" />}
        </Button>
    );
    const grouped = <T,>(items: T[], familyOf: (item: T) => ModelFamily, draw: (item: T) => React.ReactNode) =>
        groupByFamily(items, familyOf).flatMap((group, _index, groups) => [
            groups.length > 1 ? <FamilyLabel key={`family-${group.family.key}`} family={group.family} count={group.items.length} /> : null,
            ...group.items.map(draw),
        ]);

    const localShown = local.filter(model => !q || `${model.label} ${model.id}`.toLowerCase().includes(q));
    const cloudShown = cloud.filter(model => !q || `${model.model} ${model.provider}`.toLowerCase().includes(q));
    const tabButton = (id: 'local' | 'cloud', label: string, count: number, Icon: typeof Cloud) => (
        <Button variant="bare" type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-sm py-xs text-xs font-semibold transition-colors cursor-pointer ${tab === id ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
            <Icon className="w-3.5 h-3.5 shrink-0" size={14} />
            {label}
            <span className="font-mono text-px-9 text-[var(--accent-color)]">{count}</span>
        </Button>
    );

    return (
        <div ref={listRef} className="flex flex-col gap-xs p-1.5 overflow-y-auto custom-scrollbar min-h-0">
            {extras.map(extra => row(`extra-${extra.value}`, selected === extra.value, null, extra.label, undefined, () => onPick(extra.value, 'extra')))}
            <div role="tablist" aria-label="Model place" className="flex gap-xs rounded-lg bg-[var(--bg-tertiary)] p-0.5 mb-0.5 shrink-0">
                {tabButton('local', 'Local', local.length, HardDrive)}
                {tabButton('cloud', 'Cloud', cloud.length, Cloud)}
            </div>
            {(tab === 'local' ? local.length : cloud.length) > 6 && (
                <Input variant="bare" wrapperClassName="!w-auto mx-xs mb-xs" autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={`Search ${tab} models`} aria-label="Search models"
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] outline-none placeholder-[var(--text-muted)] focus:border-[var(--accent-color)]" />
            )}
            {tab === 'local' ? <>
                {localNotice}
                {grouped(localShown, model => logos.localFamily(model.entry ?? ({ id: model.id } as ModelRegistryEntry)),
                    model => row(model.id, selected === model.id, logos.local(model.entry ?? ({ id: model.id } as ModelRegistryEntry)), model.label, undefined, () => onPick(model.id, 'local')))}
            </> : <>
                {cloudNotice}
                {grouped(cloudShown, model => logos.cloudFamily(model.model),
                    model => row(model.model, selected === model.model, logos.cloud(model.model, model.provider), model.id, model.provider, () => onPick(model.model, 'cloud')))}
            </>}
            {q && (tab === 'local' ? localShown : cloudShown).length === 0 && <p className="px-sm py-xs text-sm text-[var(--text-muted)]">No model matches.</p>}
        </div>
    );
}

/** Small family heading inside the model picker ('QWEN  2'), shown when a tab holds more than one family */
function FamilyLabel({ family, count }: { family: ModelFamily; count: number }) {
    return (
        <div className="px-2.5 pt-1.5 pb-0.5 flex items-center justify-between text-px-9 font-semibold uppercase tracking-wider text-[var(--text-muted)]/80 select-none">
            <span className="truncate">{family.label}</span>
            <span className="font-mono">{count}</span>
        </div>
    );
}
