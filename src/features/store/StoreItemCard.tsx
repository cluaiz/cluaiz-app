import { Badge, Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { CheckCircle2, Download, RefreshCw } from '@cluaiz/ui/icon';
import { StoreIcon } from './StoreIcon';
import type { StoreItem } from './storeTypes';

/** What a person has of this item: running, a newer version, installed, or a sample. Nothing for an item they can get. */
export function StoreState({ item }: { item: StoreItem }) {
    if (item.activity) return <Badge tone="accent" icon={<Download />}>{item.activity}</Badge>;
    if (item.state === 'update') return <Badge tone="accent" icon={<RefreshCw />}>Update</Badge>;
    if (item.state === 'installed') return <Badge tone="success" icon={<CheckCircle2 />}>{item.stateLabel ?? 'Installed'}</Badge>;
    return item.state === 'sample' ? <Badge tone="warning" variant="outline">Sample</Badge> : null;
}

/**
 * One item in a row, a list or the results. The whole card opens its page; its name is the real button, so the
 * keyboard and a screen reader have one target, and an app's Open button is a second one beside it.
 */
export function StoreItemCard({ item, onOpen }: { item: StoreItem; onOpen: (item: StoreItem) => void }) {
    return <Card role="article" className="store-card" aria-label={item.name}>
        <div className="store-card-head">
            <StoreIcon icon={item.icon} />
            <div className="min-w-0 flex-1">
                <h3><Button variant="bare" className="store-card-name" onClick={() => onOpen(item)}>{item.name}</Button></h3>
                <p className="store-quiet truncate">{[item.maker, item.fact].filter(Boolean).join(' · ')}</p>
            </div>
            {item.launch && <Button variant="secondary" size="sm" className="store-card-action" aria-label={`Open ${item.name}`} onClick={item.launch}>Open</Button>}
        </div>
        <p className="store-card-text">{item.summary}</p>
        <div className="store-card-foot"><StoreState item={item} />{item.fit && <span className="store-quiet">{item.fit.label}</span>}</div>
    </Card>;
}

export function StoreGrid({ items, onOpen, loading, label }: { items: StoreItem[]; onOpen: (item: StoreItem) => void; loading?: boolean; label: string }) {
    if (loading && !items.length) return <PageSkeleton variant="cards" count={3} label={`Loading ${label.toLowerCase()}`} />;
    return <div className="store-grid" role="group" aria-label={label}>{items.map(item => <StoreItemCard key={item.key} item={item} onOpen={onOpen} />)}</div>;
}

/** A titled row of cards with a way to the full list */
export function StoreSection({ title, text, all, children }: { title: string; text?: string; all?: () => void; children: React.ReactNode }) {
    return <section className="space-y-md" aria-label={title}>
        <div className="flex items-end justify-between gap-md">
            <div className="min-w-0"><h2 className="store-heading">{title}</h2>{text && <p className="store-quiet">{text}</p>}</div>
            {all && <Button variant="ghost" size="sm" aria-label={`See all: ${title}`} onClick={all}>See all</Button>}
        </div>
        {children}
    </section>;
}
