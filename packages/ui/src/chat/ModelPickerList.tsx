import React, { useEffect, useState } from 'react';
import { Cloud, HardDrive } from '../icon/lucide';
import { DropdownItem } from '../select';
import { Input } from '../input';
import { Tabs } from '../navigation';

/** A model family: its rows sit together under one small heading ('QWEN  2'). */
export interface ModelFamily { key: string; label: string; logo: string; }

/**
 * How the picker draws logos and finds families. The App passes its catalogue lookup (useModelLogos); without it a
 * model's family is the leading word of its name and there is no logo.
 */
export interface ModelPickerLogos {
    local: (entry: any) => React.ReactNode;
    localFamily: (entry: any) => ModelFamily;
    cloud: (model: string, provider: string) => React.ReactNode;
    cloudFamily: (model: string) => ModelFamily;
}

const leadFamily = (name: string): ModelFamily => {
    const lead = (String(name).slice(String(name).lastIndexOf('/') + 1).toLowerCase().match(/[a-z]+/g) ?? [])[0] ?? '';
    return { key: lead || 'other', label: lead ? lead[0].toUpperCase() + lead.slice(1) : 'Other', logo: '' };
};
const plainLogos: ModelPickerLogos = {
    local: () => null, cloud: () => null,
    localFamily: entry => leadFamily(entry?.id ?? ''), cloudFamily: leadFamily,
};

/** Puts models of one family next to each other (first-seen family order, list order inside a family). */
export function groupByFamily<T>(items: T[], familyOf: (item: T) => ModelFamily): { family: ModelFamily; items: T[] }[] {
    const groups = new Map<string, { family: ModelFamily; items: T[] }>();
    for (const item of items) {
        const family = familyOf(item);
        const group = groups.get(family.key) ?? { family, items: [] };
        group.items.push(item);
        groups.set(family.key, group);
    }
    return [...groups.values()];
}

/** A local model row; `entry` is the Engine's model record, handed to the logo lookup. */
export interface PickerLocalModel { id: string; label: string; entry?: any }
export interface PickerCloudModel { model: string; id: string; provider: string }
/** A row above the tabs that is neither local nor cloud ("Model: Auto", "Native extraction") */
export interface PickerExtra { value: string; label: string }

export interface ModelPickerListProps {
    logos?: ModelPickerLogos;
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
export function ModelPickerList({ logos = plainLogos, local, cloud, selected, onPick, extras = [], disabled, localNotice, cloudNotice, listRef, rowText = 'text-sm' }: ModelPickerListProps) {
    const selectedCloud = !!selected && cloud.some(model => model.model === selected);
    const [tab, setTab] = useState<'local' | 'cloud'>(selectedCloud || (!local.length && cloud.length) ? 'cloud' : 'local');
    const [query, setQuery] = useState('');
    // The tab follows the chosen model when it changes from outside (another chat, a payload edit)
    useEffect(() => { if (selectedCloud) setTab('cloud'); }, [selectedCloud]);
    useEffect(() => setQuery(''), [tab]);

    const q = query.trim().toLowerCase();
    // The Dropdown row (one height, radius, hover and selected look for every menu); keepOpen, because the picker
    // closes only once the Engine has switched the model.
    const row = (key: string, chosen: boolean, logo: React.ReactNode, name: string, note: string | undefined, pick: () => void) => (
        <DropdownItem key={key} role="menuitemradio" keepOpen data-chosen-model={chosen} aria-busy={disabled || undefined} selected={chosen}
            icon={logo} hint={note} title={name} className={rowText} onClick={() => { if (!disabled) pick(); }}>
            {name}
        </DropdownItem>
    );
    const grouped = <T,>(items: T[], familyOf: (item: T) => ModelFamily, draw: (item: T) => React.ReactNode) =>
        groupByFamily(items, familyOf).flatMap((group, _index, groups) => [
            groups.length > 1 ? <FamilyLabel key={`family-${group.family.key}`} family={group.family} count={group.items.length} /> : null,
            ...group.items.map(draw),
        ]);

    const localShown = local.filter(model => !q || `${model.label} ${model.id}`.toLowerCase().includes(q));
    const cloudShown = cloud.filter(model => !q || `${model.model} ${model.provider}`.toLowerCase().includes(q));
    return (
        <div ref={listRef} className="flex flex-col gap-0.5 overflow-y-auto custom-scrollbar min-h-0">
            {extras.map(extra => row(`extra-${extra.value}`, selected === extra.value, null, extra.label, undefined, () => onPick(extra.value, 'extra')))}
            <Tabs variant="segment" size="sm" fullWidth aria-label="Model place" className="shrink-0" value={tab} onChange={setTab} items={[
                { id: 'local', label: 'Local', icon: HardDrive, badge: local.length },
                { id: 'cloud', label: 'Cloud', icon: Cloud, badge: cloud.length },
            ]} />
            {(tab === 'local' ? local.length : cloud.length) > 6 && (
                <Input sizeVariant="sm" wrapperClassName="!w-auto mx-xs mb-xs" autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={`Search ${tab} models`} aria-label="Search models"
                    clearable onClear={() => setQuery('')} />
            )}
            {tab === 'local' ? <>
                {localNotice}
                {grouped(localShown, model => logos.localFamily(model.entry ?? { id: model.id }),
                    model => row(model.id, selected === model.id, logos.local(model.entry ?? { id: model.id }), model.label, undefined, () => onPick(model.id, 'local')))}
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
        <div role="presentation" className="ui-dd-section">
            <span className="truncate">{family.label}</span>
            <span className="font-mono">{count}</span>
        </div>
    );
}
