import { useState } from 'react';
import { Button, HoldButton } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Boxes, HardDrive, Pause, Play, X } from '@cluaiz/ui/icon';
import { Card } from '@cluaiz/ui/display';
import { catalogueImage } from '../extensions/catalogueView';
import { downloadRepo } from '../extensions/modelDownloadStore';
import { ModelNotes } from '../extensions/ModelPages';
import { canChat, chatAction } from './storeActions';
import { useStore } from './storeContext';
import { StoreIcon } from './StoreIcon';
import { StoreActionButton, StoreGrid, StoreSection, StoreState, meta } from './StoreItemCard';
import { isInstalled, sortItems } from './storeSearch';
import { KIND_ORDER, KINDS } from './storeSections';
import { isKnown } from './useStoreData';
import type { StoreItem, StoreKind } from './storeTypes';

/** What a person has, as lines: updates first, then the rest by name. A model has one line for each downloaded size. */
export function InstalledRows({ items }: { items: StoreItem[] }) {
    const { open } = useStore(), sorted = [...items].sort((a, b) => Number(b.state === 'update') - Number(a.state === 'update'));
    return <div className="store-rows">{sorted.flatMap(item => (item.entries?.length ? item.entries : [undefined]).map(entry => <Card key={entry?.id ?? item.key} padding="sm" className="store-row" role="group" aria-label={entry?.name || item.name}>
        <StoreIcon size="sm" icon={item.icon} />
        <div className="min-w-0 flex-1">
            {item.place ? <Button variant="bare" className="store-row-name" onClick={() => open(item)}>{item.name}</Button> : <p className="store-row-name">{item.name}</p>}
            <p className="store-quiet break-all">{entry ? entry.id : meta(item)}</p>
        </div>
        {(item.activity || (item.state === 'installed' && item.stateLabel)) && <StoreState item={item} />}
        <StoreActionButton item={item} action={entry && !item.activity && canChat(item) ? chatAction(entry) : undefined} />
    </Card>))}</div>;
}

/** The running download and the paused ones, with the same actions as the model's page */
export function Downloads() {
    const { data } = useStore(), { models: tasks, download, paused } = data, targets = Object.keys(paused);
    if (!download && !targets.length) return null;
    const known = (target: string) => data.catalogue.reply?.data.find(model => model.repo === downloadRepo(target));
    const line = (target: string, detail: string) => <><StoreIcon size="sm" icon={{ url: catalogueImage(known(target)?.logo ?? ''), glyph: Boxes, tone: 'blue' }} />
        <div className="min-w-0 flex-1"><p className="store-row-name">{known(target)?.name ?? downloadRepo(target)}</p><p className="store-quiet">{detail}</p></div></>;
    return <div className="store-rows" role="group" aria-label="Downloads">
        {download && <Card padding="sm" className="store-row" role="group" aria-label={downloadRepo(download.target)}>{line(download.target, download.percent === undefined ? 'Downloading…' : `Downloading · ${download.percent}%`)}
            <Button size="sm" variant="secondary" onClick={() => void tasks.pause()}><Pause size={14} /> Pause</Button>
            <HoldButton tone="danger" size="sm" icon={<X size={14} />} doneLabel="Cancelling…" onHold={() => void tasks.cancel()}>Hold to cancel</HoldButton></Card>}
        {targets.map(target => <Card key={target} padding="sm" className="store-row" role="group" aria-label={downloadRepo(target)}>{line(target, paused[target] === null ? 'Paused' : `Paused · ${paused[target]}%`)}
            <Button size="sm" disabled={Boolean(download) || !tasks.inventoryReady || !tasks.canStart} onClick={() => void tasks.start(target)}><Play size={14} /> Continue</Button>
            <HoldButton tone="danger" size="sm" icon={<X size={14} />} doneLabel="Deleting…" onHold={() => void tasks.discard(target)}>Hold to delete</HoldButton></Card>)}
    </div>;
}

/** Everything a person has, on this computer and on the connected Engine, in one place; the chips show one kind alone */
export function StoreInstalled() {
    const { data, shelf, go } = useStore(), [only, setOnly] = useState<StoreKind | ''>('');
    const kinds = KIND_ORDER.filter(kind => kind !== 'family').map(kind => ({ kind, items: sortItems(shelf.items.filter(item => item.kind === kind && isInstalled(item)), 'name') })).filter(row => row.items.length);
    const shown = kinds.some(row => row.kind === only) ? kinds.filter(row => row.kind === only) : kinds, updates = shown.flatMap(row => row.items).filter(item => item.state === 'update');
    const total = kinds.reduce((sum, row) => sum + row.items.length, 0);
    return <div className="store-stack">
        <header className="space-y-md"><h2 className="store-title">Installed</h2><p className="text-base text-[var(--text-secondary)]">What this App and your connected Engine have.</p>
            {kinds.length > 1 && <div className="store-chips" role="group" aria-label="Kinds">
                {[{ kind: '' as const, label: 'All', count: total }, ...kinds.map(({ kind, items }) => ({ kind, label: KINDS[kind].many, count: items.length }))].map(({ kind, label, count }) =>
                    <Button key={kind} size="sm" variant={kind === only ? 'default' : 'outline'} aria-pressed={kind === only} onClick={() => setOnly(kind)}>{label} {isKnown(data, kind || undefined) && <span className="opacity-60">{count}</span>}</Button>)}</div>}
        </header>
        <Downloads />
        {(!only || only === 'model') && <ModelNotes tasks={data.models} />}
        {data.tools.engineError && !data.models.engineError && <p role="alert" className="text-base text-[var(--text-secondary)]">Installed tools could not be read from the Engine.</p>}
        {updates.length > 0 && <StoreSection title="Updates" text="A newer version is published."><InstalledRows items={updates} /></StoreSection>}
        {shown.map(({ kind, items }) => ({ kind, items: items.filter(item => item.state !== 'update') })).filter(row => row.items.length)
            .map(({ kind, items }) => <StoreSection key={kind} title={KINDS[kind].many}><InstalledRows items={items} /></StoreSection>)}
        {!only && data.models.inventoryReady && !data.models.installed.length && <><EmptyState icon={<HardDrive />} title="No model is installed yet" description="Pick one that fits this computer."
            action={<Button size="sm" onClick={() => go({ store: 'Models' })}>Browse models</Button>} />
            <StoreGrid items={sortItems(shelf.items.filter(item => item.kind === 'family'), 'suggested').slice(0, 3)} label="Models to start with" /></>}
    </div>;
}
