import { Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { StoreGrid, StoreSection } from './StoreItemCard';
import type { StorePlace } from './storePlace';
import { featuredItems, forPurpose, homeSections, KINDS, PURPOSES } from './storeSections';
import type { StoreShelf } from './sources';
import type { StoreItem } from './storeTypes';

/** Three picked items: the first one large. The text stands on the card, beside its picture. */
function Featured({ items, onOpen }: { items: StoreItem[]; onOpen: (item: StoreItem) => void }) {
    return <section className="store-featured" aria-label="Featured">
        {featuredItems(items).map(({ slot, item, line }) => <Card key={slot.key} role="article" padding="none" className="store-feature" aria-label={item.name}>
            <img src={slot.art} alt="" />
            <div className="store-feature-text">
                <p className="store-quiet">{KINDS[item.kind].one}</p>
                <h2><Button variant="bare" className="store-card-name" onClick={() => onOpen(item)}>{item.name}</Button></h2>
                <p className="store-feature-line">{line}</p>
                {item.launch && <Button className="store-card-action" aria-label={`Open ${item.name}`} onClick={item.launch}>Open</Button>}
            </div>
        </Card>)}
    </section>;
}

/** The front page: featured items, what a person wants to do, then one row per section of `HOME_SECTIONS` */
export function StoreHome({ shelf, onOpen, go }: { shelf: StoreShelf; onOpen: (item: StoreItem) => void; go: (place: StorePlace) => void }) {
    const purposes = PURPOSES.map(purpose => ({ purpose, count: forPurpose(shelf.items, purpose).length })).filter(entry => entry.count);
    return <div className="store-stack">
        <Featured items={shelf.items} onOpen={onOpen} />
        <StoreSection title="What do you want to do?">
            <div className="store-purposes">{purposes.map(({ purpose: { id, title, icon: Icon }, count }) =>
                <Button key={id} variant="outline" className="store-purpose" onClick={() => go({ purpose: id })}>
                    <Icon size={16} aria-hidden="true" /><span>{title}</span><span className="store-quiet" aria-label={`${count} items`}>{count}</span>
                </Button>)}</div>
        </StoreSection>
        {homeSections(shelf.items, shelf.loading).map(({ section, items, loading }) =>
            <StoreSection key={section.id} title={section.title} text={section.text} all={section.tab && (() => go({ store: section.tab }))}>
                <StoreGrid items={items} loading={loading} label={section.title} onOpen={onOpen} />
            </StoreSection>)}
    </div>;
}
