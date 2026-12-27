import { Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { ShieldCheck } from '@cluaiz/ui/icon';
import { workspaceExtensions } from '../../extensions/bundled';
import type { ExtensionCapability } from '../../extensions/manifest';
import { CatalogueHero, DetailRows } from '../extensions/CatalogueUI';
import { InstalledExtension } from '../extensions/InstalledExtensions';
import { appPictures } from './appPictures';
import { APP_TEXT } from './sources/apps';
import { StoreIcon } from './StoreIcon';
import { StoreState } from './StoreItemCard';
import type { StoreItem } from './storeTypes';

/** What each permission of an app means */
const PERMISSIONS: Record<ExtensionCapability, string> = {
    'storage.read': 'Read what it saved on this computer', 'storage.write': 'Save its own data on this computer', 'models.list': 'See which models are installed',
    'ai.generate': 'Ask a model for an answer', 'ai.stream': 'Ask a model and show the answer as it is written', 'audio.speech': 'Turn text into speech', 'audio.transcribe': 'Turn speech into text',
    'chat.sessions': 'See your chats', 'chat.send': 'Send messages in a chat', 'cep.call': 'Use the Engine features you allow', 'ui.notify': 'Show notifications', 'ui.open-external': 'Open links in your browser',
    'clipboard.write': 'Copy text to the clipboard', 'dialog.pick-file': 'Ask you to choose a file', 'dialog.save-file': 'Ask you where to save a file',
};

/** An app's page: Open, pictures, what it does, what it may use and its version */
export function StoreAppPage({ item }: { item: StoreItem }) {
    const manifest = workspaceExtensions.get(item.id)?.manifest, about = manifest ? APP_TEXT[item.id]?.about ?? [] : [], pictures = appPictures(item.id);
    return <div className="space-y-xl">
        <CatalogueHero title={item.name} by={[item.maker, item.fact].filter(Boolean).join(' · ')} description={item.summary} tags={item.tags} logo={<StoreIcon size="lg" icon={item.icon} />}>
            <StoreState item={item} />
            {item.launch && <Button size="lg" onClick={item.launch}>Open</Button>}
        </CatalogueHero>
        {item.state === 'sample' && <p role="note" className="text-base text-[var(--text-secondary)]">This is sample data for development. It is not an app and cannot be installed.</p>}
        {pictures.length > 0 && <section className="store-pictures" aria-label="Pictures">{pictures.map(picture => <figure key={picture.src}>
            <img src={picture.src} alt={picture.text} loading="lazy" /><figcaption className="store-quiet">{picture.text}</figcaption>
        </figure>)}</section>}
        <div className="store-app-facts">{about.length > 0 && <section className="space-y-md"><h2 className="store-heading">What it does</h2>
            <ul className="store-points">{about.map(line => <li key={line}>{line}</li>)}</ul></section>}
        {manifest && <section className="space-y-md"><h2 className="store-heading">Permissions</h2>
            {manifest.capabilities.length ? <ul className="flex flex-wrap gap-sm">{manifest.capabilities.map(name => <li key={name}><Badge icon={<ShieldCheck />} title={name}>{PERMISSIONS[name]}</Badge></li>)}</ul>
                : <p className="text-base text-[var(--text-secondary)]">It is part of Cluaiz and asks for no extra permission.</p>}</section>}</div>
        {manifest && <section><h2 className="store-heading">Information</h2>
            <DetailRows rows={[['Version', manifest.version], ['Maker', item.maker], ['Comes with', 'The Cluaiz App'], ['App ID', manifest.id]]} /></section>}
        {!manifest && item.state === 'installed' && <InstalledExtension id={item.id} />}
    </div>;
}
