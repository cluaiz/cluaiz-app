import type { ReactNode } from 'react';
import { Button, HoldButton } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { HardDrive, MessageSquare, Pause, Play, X, Boxes } from '@cluaiz/ui/icon';
import type { PublicModel } from '../../api/catalogue/models';
import { catalogueImage, groupInstalled } from '../extensions/catalogueView';
import { chatWithModel } from '../extensions/chatWithModel';
import { downloadRepo } from '../extensions/modelDownloadStore';
import { ModelNotes } from '../extensions/ModelPages';
import type { StoreShelf } from './sources';
import { StoreIcon } from './StoreIcon';
import { StoreGrid, StoreSection } from './StoreItemCard';
import type { StorePlace } from './storePlace';
import { KIND_ORDER, KINDS } from './storeSections';
import type { StoreItem } from './storeTypes';
import type { StoreData } from './useStoreData';

const OTHER = 'Other installed models';

/** A line of the Installed page: icon, name, detail and its buttons */
function Row({ logo, name, detail, open, children }: { logo?: string; name: string; detail: string; open?: () => void; children: ReactNode }) {
    return <Card padding="sm" className="store-row" role="group" aria-label={name}>
        <StoreIcon size="sm" icon={{ url: catalogueImage(logo ?? ''), glyph: Boxes }} />
        <div className="min-w-0 flex-1">
            {open ? <Button variant="bare" className="store-row-name" onClick={open}>{name}</Button> : <p className="store-row-name">{name}</p>}
            <p className="store-quiet break-all">{detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-sm">{children}</div>
    </Card>;
}

/** The running download and the paused ones, with the same actions as the model's page */
function Downloads({ data, models }: { data: StoreData; models: PublicModel[] }) {
    const { models: tasks, download, paused } = data, targets = Object.keys(paused);
    if (!download && !targets.length) return null;
    const known = (target: string) => models.find(model => model.repo === downloadRepo(target));
    const line = (target: string) => ({ logo: known(target)?.logo, name: known(target)?.name ?? downloadRepo(target) });
    return <StoreSection title="Downloads"><div className="store-rows">
        {download && <Row {...line(download.target)} detail={download.percent === undefined ? 'Downloading…' : `Downloading · ${download.percent}%`}>
            <Button size="sm" variant="secondary" onClick={() => void tasks.pause()}><Pause size={14} /> Pause</Button>
            <HoldButton tone="danger" size="sm" icon={<X size={14} />} doneLabel="Cancelling…" onHold={() => void tasks.cancel()}>Hold to cancel</HoldButton>
        </Row>}
        {targets.map(target => <Row key={target} {...line(target)} detail={paused[target] === null ? 'Paused' : `Paused · ${paused[target]}%`}>
            <Button size="sm" disabled={Boolean(download) || !tasks.inventoryReady || !tasks.canStart} onClick={() => void tasks.start(target)}><Play size={14} /> Continue</Button>
            <HoldButton tone="danger" size="sm" icon={<X size={14} />} doneLabel="Deleting…" onHold={() => void tasks.discard(target)}>Hold to delete</HoldButton>
        </Row>)}
    </div></StoreSection>;
}

/** What is on this computer and on the connected Engine: downloads, updates, apps, models by family, tools and providers */
export function StoreInstalled({ data, shelf, onOpen, go }: { data: StoreData; shelf: StoreShelf; onOpen: (item: StoreItem) => void; go: (place: StorePlace) => void }) {
    const models = data.catalogue.reply?.data ?? [], updates = shelf.items.filter(item => item.state === 'update');
    const groups = shelf.loading.has('models') ? [] : groupInstalled(data.models.installed, models, OTHER);
    const kinds = KIND_ORDER.filter(kind => kind !== 'family' && kind !== 'model')
        .map(kind => ({ kind, items: shelf.items.filter(item => item.kind === kind && item.state === 'installed') })).filter(row => row.items.length);
    const [apps, tools] = [kinds.filter(row => row.kind === 'app'), kinds.filter(row => row.kind !== 'app')];
    const rows = (list: typeof kinds) => list.map(({ kind, items }) => <StoreSection key={kind} title={KINDS[kind].many}><StoreGrid items={items} label={KINDS[kind].many} onOpen={onOpen} /></StoreSection>);
    return <div className="store-stack">
        <header><h2 className="store-title">Installed</h2><p className="text-base text-[var(--text-secondary)]">What this App and your connected Engine have.</p></header>
        <Downloads data={data} models={models} />
        <ModelNotes tasks={data.models} />
        {updates.length > 0 && <StoreSection title="Updates" text="Open one to update it."><StoreGrid items={updates} label="Updates" onOpen={onOpen} /></StoreSection>}
        {rows(apps)}
        {groups.map(group => <StoreSection key={group.family} title={group.family} all={group.family === OTHER ? undefined : () => go({ store: 'Installed', family: group.family, show: 'installed' })}>
            <div className="store-rows">{group.entries.map(({ entry, model }) => <Row key={entry.id} logo={group.logo} name={model?.name ?? (entry.name || entry.id)} detail={entry.id}
                open={model && (() => go({ store: 'Installed', family: model.family, model: model.id }))}>
                <Button size="sm" variant="secondary" title="Select model and open Chat" onClick={() => void chatWithModel(entry)}><MessageSquare size={14} /> Chat</Button>
            </Row>)}</div>
        </StoreSection>)}
        {data.models.inventoryReady && !data.models.installed.length && <EmptyState icon={<HardDrive />} title="No model is installed yet"
            description="Pick one that fits this computer." action={<Button size="sm" onClick={() => go({ store: 'Models' })}>Browse models</Button>} />}
        {data.tools.engineError && <p role="alert" className="text-base text-[var(--text-secondary)]">Installed tools could not be read from the Engine.</p>}
        {rows(tools)}
    </div>;
}
