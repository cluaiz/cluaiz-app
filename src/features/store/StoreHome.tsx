import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { ArrowRight, Code2, RefreshCw } from '@cluaiz/ui/icon';
import { openDeveloper } from '../developer/openDeveloper';
import { useStore } from './storeContext';
import { Downloads } from './StoreInstalled';
import { StoreIcon } from './StoreIcon';
import { StoreActionButton, StoreGrid, StoreItemCard, StoreSection } from './StoreItemCard';
import { featuredItems, forPurpose, homeSections, KINDS, PURPOSES, recommended, type HomeSection } from './storeSections';
import type { StoreItem } from './storeTypes';

/** What waits for the person: a slim line for updates, and the downloads that run. Nothing waits, nothing is shown. */
function Waiting() {
    const { shelf, go } = useStore(), updates = shelf.items.filter(item => item.state === 'update');
    return <>
        <Downloads />
        {updates.length > 0 && <div className="store-note" role="status"><RefreshCw size={16} aria-hidden="true" />
            <p className="min-w-0 flex-1"><strong>{updates.length === 1 ? '1 update' : `${updates.length} updates`}</strong> <span className="store-quiet">{updates.map(item => item.name).join(', ')}</span></p>
            {updates.length === 1 ? <StoreActionButton item={updates[0]} /> : <Button size="sm" variant="secondary" onClick={() => go({ store: 'Installed' })}>See updates</Button>}</div>}
    </>;
}

/** The picked items: the first one large with its picture, beside it what suits this computer, the others below */
function Featured() {
    const { data, shelf, open } = useStore(), { hardware } = data, picks = featuredItems(shelf.items), best = recommended(shelf.items);
    const computer = hardware && [`${hardware.ramGb} GB memory`, hardware.vramGb > 0 && `${hardware.vramGb} GB graphics memory`].filter(Boolean).join(', ');
    return <section className="store-featured" aria-label="Featured">
        {picks.map(({ slot, item, line }, at) => <Card key={slot.key} role="article" padding="none" className="store-feature" data-first={!at || undefined} data-tone={item.icon.tone} aria-label={item.name}>
            <div className="store-feature-text">
                <p className="store-quiet">{KINDS[item.kind].one}</p>
                <h2><Button variant="bare" className="store-card-name" onClick={() => open(item)}>{item.name}</Button></h2>
                <p className="store-feature-line">{line}</p>
                <StoreActionButton item={item} size={at ? 'sm' : 'lg'} />
            </div>
            <img src={slot.art} alt="" />
        </Card>)}
        {best && <StoreItemCard item={best} size="large" note={<p className="store-pick">{computer ? `For this computer: ${computer}` : 'A model to start with'}</p>} />}
    </section>;
}

function Tiles({ items }: { items: StoreItem[] }) {
    const { open } = useStore();
    return <div className="store-tiles">{items.map(item => <Card key={item.key} role="article" className="store-tile" aria-label={item.name}>
        <StoreIcon icon={item.icon} /><h3><Button variant="bare" className="store-card-name" onClick={() => open(item)}>{item.name}</Button></h3>
        <p className="store-quiet">{item.state === 'installed' ? item.stateLabel : item.fact}</p></Card>)}</div>;
}

function Section({ section, items, loading }: { section: HomeSection; items: StoreItem[]; loading: boolean }) {
    const { go } = useStore(), all = () => go(section.go), { title, text, look } = section;
    if (look === 'band' && items.length) return <section className="store-band" data-tone={items[0].icon.tone} aria-label={title}>
        <div className="store-band-text"><img src={section.art} alt="" /><div className="space-y-xs"><h2 className="store-title">{title}</h2><p className="text-base text-[var(--text-secondary)]">{text}</p></div>
            <Button variant="outline" size="sm" aria-label={`See all: ${title}`} onClick={all}>See all <ArrowRight size={14} /></Button></div>
        <StoreGrid items={items} label={title} />
    </section>;
    return <StoreSection title={title} text={text} all={all}>
        {look === 'tiles' && items.length ? <Tiles items={items} /> : <StoreGrid items={items} loading={loading} label={title} size={look === 'rows' ? 'row' : 'card'} />}
        {section.id === 'apps' && <div className="store-note"><Code2 size={16} aria-hidden="true" /><p className="min-w-0 flex-1">Make your own app with the Cluaiz SDK.</p><Button size="sm" variant="secondary" onClick={() => openDeveloper('sdk')}>Open the SDK</Button></div>}
    </StoreSection>;
}

/** The front page: what waits, featured items, what a person wants to do, then the rows of `HOME_SECTIONS` */
export function StoreHome() {
    const { shelf, go } = useStore(), purposes = PURPOSES.map(purpose => ({ purpose, count: forPurpose(shelf.items, purpose).length })).filter(entry => entry.count);
    return <div className="store-stack">
        <div className="space-y-lg"><Waiting /><Featured /></div>
        {purposes.length > 0 && <StoreSection title="What do you want to do?">
            <div className="store-purposes">{purposes.map(({ purpose: { id, title, icon: Icon }, count }) =>
                <Button key={id} variant="outline" className="store-purpose" onClick={() => go({ purpose: id })}>
                    <Icon size={18} aria-hidden="true" /><span>{title}</span><span className="store-quiet" aria-label={`${count} items`}>{count}</span>
                </Button>)}</div>
        </StoreSection>}
        {homeSections(shelf.items, shelf.loading).map(row => <Section key={row.section.id} {...row} />)}
    </div>;
}
