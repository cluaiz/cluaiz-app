import { useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { ArrowRight, Code2, Pause, Play, RefreshCw } from '@cluaiz/ui/icon';
import { openDeveloper } from '../developer/openDeveloper';
import { useStore } from './storeContext';
import { Downloads } from './StoreInstalled';
import { StoreIcon } from './StoreIcon';
import { PreviewPicture } from './StorePreview';
import { StoreActionButton, StoreGrid, StoreItemCard, StoreSection } from './StoreItemCard';
import { appPictures } from './appPictures';
import { lessMotion, StoreSlides, type StoreSlide } from './StoreSlides';
import { FEATURED, forPurpose, homeSections, keptPicks, KINDS, PURPOSES, type FeaturedCard, type HomeSection, type Pick } from './storeSections';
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

/** What each card shows; its order stays while a list is read again or an item is being installed */
function usePicks(): Pick[][] {
    const { shelf } = useStore(), kept = useRef<Pick[][]>([]);
    return (kept.current = FEATURED.map((card, at) => keptPicks(kept.current[at] ?? [], shelf.items, card.kind, shelf.loading.size > 0)));
}

/** The picture of a card: the package's own first one, or its kind's while it has none that can be loaded */
function FeaturePicture({ item, art }: { item: StoreItem; art: string }) {
    const own = item.preview?.images[0]?.url, [failed, setFailed] = useState('');
    return own && own !== failed ? <PreviewPicture url={own} onFail={() => setFailed(own)} /> : <img src={art} alt="" />;
}

/** The grid at the top: each card slides through the best items of its kind. An app shows each of its pictures. */
function Featured() {
    const { data: { hardware }, shelf, open } = useStore(), picks = usePicks(), [stopped, setStopped] = useState(lessMotion);
    const computer = hardware && [`${hardware.ramGb} GB memory`, hardware.vramGb > 0 && `${hardware.vramGb} GB graphics memory`].filter(Boolean).join(', ');
    const picture = ({ item, line, because }: Pick, { look }: FeaturedCard, art: string) => <Card role="article" padding="none" className="store-feature" data-first={look === 'large' || undefined} data-kind={item.kind} data-tone={item.icon.tone} aria-label={item.name}>
        <div className="store-feature-text">
            <p className="store-quiet">{KINDS[item.kind].one}</p>
            <h2><Button variant="bare" className="store-card-name" onClick={() => open(item)}>{item.name}</Button></h2>
            <p className="store-feature-line">{line}</p>
            {because && <p className="store-pick">Goes with {because}, which you have</p>}
            <StoreActionButton item={item} size={look === 'large' ? 'lg' : 'sm'} />
        </div>
        <FeaturePicture item={item} art={art} />
    </Card>;
    const slidesOf = (pick: Pick, card: FeaturedCard): StoreSlide[] => {
        const { item } = pick, one = { key: item.key, name: item.name };
        if (card.look === 'side') return [{ ...one, content: <StoreItemCard item={item} size="large" note={<p className="store-pick">{computer ? `For this computer: ${computer}` : 'A model to start with'}</p>} /> }];
        const pictures = item.kind === 'app' ? appPictures(item.id) : [];
        return pictures.length ? pictures.map(({ src, text }, at) => ({ key: `${item.key}-${at}`, name: text || item.name, content: picture(at && text ? { ...pick, line: text } : pick, card, src) })) : [{ ...one, content: picture(pick, card, card.art) }];
    };
    // The one button that stops all stands on the first card that moves
    const slides = FEATURED.map((card, at) => picks[at].flatMap(pick => slidesOf(pick, card))), first = slides.findIndex(row => row.length > 1);
    if (!FEATURED.some((card, at) => slides[at].length || shelf.loading.has(card.source))) return null;
    return <section className="store-featured" aria-label="Recommended for you">
        {FEATURED.map((card, at) => !picks[at].length ? shelf.loading.has(card.source) && <div key={card.kind} className="store-slides" data-look={card.look} aria-hidden="true" /> : <StoreSlides key={card.kind} label={card.label} look={card.look} tone={picks[at][0].item.icon.tone} turn={at} stopped={stopped} slides={slides[at]}>
            {at === first && <IconButton size="sm" aria-label={stopped ? 'Play all' : 'Pause all'} title={stopped ? 'Move on by itself' : 'Stop all cards'} onClick={() => setStopped(!stopped)}>{stopped ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</IconButton>}
        </StoreSlides>)}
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

/** The front page: what waits, the grid of recommendations, what a person wants to do, then the rows of `HOME_SECTIONS` */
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
