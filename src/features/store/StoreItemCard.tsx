import type { ReactNode } from 'react';
import { Badge, Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { CheckCircle2, Download, Globe, KeyRound, ShieldCheck } from '@cluaiz/ui/icon';
import { DownloadingButton } from '../extensions/ModelPackagePanel';
import { actionOf, type StoreAction } from './storeActions';
import { useStore } from './storeContext';
import { StoreIcon } from './StoreIcon';
import { isInstalled } from './storeSearch';
import type { StoreItem } from './storeTypes';

/** What a person has of this item: running, installed, or a sample. A newer version is said by its button. Nothing for an item they can get. */
export function StoreState({ item }: { item: StoreItem }) {
    if (item.activity) return <Badge tone="accent" icon={<Download />}>{item.activity}</Badge>;
    if (isInstalled(item)) return <Badge tone="success" icon={<CheckCircle2 />}>{item.stateLabel ?? 'Installed'}</Badge>;
    return item.state === 'sample' ? <Badge tone="warning" variant="outline">Sample</Badge> : null;
}

/** An item's main button, or its progress while it runs */
export function StoreActionButton({ item, action: given, size = 'sm' }: { item: StoreItem; action?: StoreAction; size?: 'sm' | 'lg' }) {
    const { data, go } = useStore(), action = given ?? actionOf(item, data, go);
    if (!action) return null;
    const { busy, icon: Icon } = action;
    return <span className="store-card-action">{busy
        ? <DownloadingButton label={busy.label} percent={busy.percent} progressText={busy.progressText} onCancel={busy.cancel} onPause={busy.pause} cancel={busy.pause ? 'hold' : 'click'} />
        : <Button size={size} variant={action.quiet ? 'ghost' : size === 'lg' ? 'default' : 'secondary'} disabled={action.disabled} title={action.hint} aria-label={`${action.hint ?? action.label}${action.hint ? '' : ` ${item.name}`}`}
            onClick={action.run}>{Icon && <Icon size={14} />}{action.label}</Button>}</span>;
}

const USE_ICONS = { internet: Globe, key: KeyRound, nothing: ShieldCheck };
/** The name opens the page; its hit area is the whole card, and the main button lies above it */
const Name = ({ item }: { item: StoreItem }) => {
    const { open } = useStore();
    return <h3>{item.place ? <Button variant="bare" className="store-card-name" onClick={() => open(item)}>{item.name}</Button> : <span className="store-card-name">{item.name}</span>}</h3>;
};
/** Its maker and what there is of it; a provider's number of models is worth more than its address */
export const meta = (item: StoreItem) => (item.kind === 'provider' ? [item.fact, item.maker] : [item.maker, item.fact]).filter(Boolean).join(' · ');

/**
 * One item. `row`: a line in a column, for looking over many. `card`: what it is and an example.
 * `large`: also what it reaches and can do, for lists of a few items and for a recommendation.
 */
export function StoreItemCard({ item, size = 'card', note }: { item: StoreItem; size?: 'row' | 'card' | 'large'; note?: ReactNode }) {
    const { data, go } = useStore(), action = actionOf(item, data, go), gets = item.kind === 'family' && !item.activity && action?.detail;
    const row = size === 'row', asks = item.asks?.slice(0, size === 'large' ? 2 : 1) ?? [], abilities = item.abilities?.slice(0, row ? 3 : 6) ?? [];
    return <Card role="article" padding={row ? 'none' : undefined} className="store-card" data-size={size} data-tone={item.icon.tone} aria-label={item.name}>
        <div className="store-card-head">
            <StoreIcon icon={item.icon} size={size === 'large' ? 'ml' : 'md'} />
            <div className="min-w-0 flex-1">
                <Name item={item} />
                <p className="store-quiet truncate">{row ? item.summary || meta(item) : meta(item)}</p>
                {row && <div className="store-card-foot">{!action?.busy && <StoreState item={item} />}{!item.activity && <span className="store-quiet">{gets || (item.fit?.label ?? item.uses?.[0].text ?? item.fact)}</span>}</div>}
            </div>
            <StoreActionButton item={item} action={action} />
        </div>
        {note}
        {!row && item.summary && <p className="store-card-text">{item.summary}</p>}
        {!row && asks.length > 0 && <div className="store-asks" aria-label="Ask for it like this">{asks.map(ask => <span key={ask}>“{ask}”</span>)}</div>}
        {!row && abilities.length > 0 && <ul className="store-marks" aria-label="Can do">{abilities.map(name => <li key={name}>{name}</li>)}</ul>}
        {!row && <div className="store-card-foot">{!action?.busy && <StoreState item={item} />}{item.fit && <span className="store-quiet">{item.fit.label}</span>}{gets && <span className="store-quiet">{gets}</span>}
            {size === 'large' && item.uses?.map(({ kind, text }) => { const Icon = USE_ICONS[kind]; return <span key={kind} className="store-use"><Icon size={14} aria-hidden="true" />{text}</span>; })}</div>}
    </Card>;
}

export function StoreGrid({ items, loading, label, size = 'card' }: { items: StoreItem[]; loading?: boolean; label: string; size?: 'row' | 'card' | 'large' }) {
    if (loading && !items.length) return <PageSkeleton variant="cards" count={3} label={`Loading ${label.toLowerCase()}`} />;
    return <div className="store-grid" data-size={size} role="group" aria-label={label}>{items.map(item => <StoreItemCard key={item.key} item={item} size={size} />)}</div>;
}

/** A titled part of a page with a way to the full list */
export function StoreSection({ title, text, all, children }: { title: string; text?: string; all?: () => void; children: ReactNode }) {
    return <section className="space-y-md" aria-label={title}>
        <div className="flex items-end justify-between gap-md">
            <div className="min-w-0"><h2 className="store-heading">{title}</h2>{text && <p className="store-quiet">{text}</p>}</div>
            {all && <Button variant="ghost" size="sm" aria-label={`See all: ${title}`} onClick={all}>See all</Button>}
        </div>
        {children}
    </section>;
}
