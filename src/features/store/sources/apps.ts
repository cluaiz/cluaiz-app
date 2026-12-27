import { Blocks, Folder, Image, MessageSquare, type IconComponent } from '@cluaiz/ui/icon';
import { workspaceExtensions } from '../../../extensions/bundled';
import type { ExtensionManifest } from '../../../extensions/manifest';
import { openExtensionWorkspace, openInstalledExtensionWorkspace } from '../../../extensions/navigation';
import { installedExtensions } from '../../../extensions/packages/store';
import { showPage } from '../../../store/ui/useLayoutStore';
import { toast } from '@cluaiz/ui/feedback';
import { catalogueImage } from '../../extensions/catalogueView';
import type { StoreItem, StoreSource } from '../storeTypes';
import type { StoreData } from '../useStoreData';

/** What the Store says about the apps that ship with Cluaiz; an app without an entry still shows its name */
interface AppText { name?: string; summary: string; about: string[]; tags: string[]; glyph: IconComponent; tone: NonNullable<StoreItem['icon']['tone']> }
export const APP_TEXT: Record<string, AppText> = {
    'cluaiz.notebook': {
        name: 'Project', summary: 'Folders, files and chats of one piece of work, together.', tags: ['Projects', 'Files', 'Documents', 'Chat', 'Writing'], glyph: Folder, tone: 'violet',
        about: ['Create a project with its own folder, or link a folder you already have.', 'Read and edit its files beside the chat; text files save by themselves.',
            'Keep every chat of the project in one list and drag a file into a chat to use it.', 'Open the same project in the IDE.'],
    },
    'cluaiz.library': {
        summary: 'Everything the AI made and every file you sent, in one place.', tags: ['Files', 'Documents', 'Images'], glyph: Image, tone: 'teal',
        about: ['Find a page, document or picture again without looking for its chat.', 'Search and filter by type, and show the list as a grid or a table.',
            'Open the earlier versions of an item.', 'Files you sent are listed with the chat they belong to.'],
    },
    'cluaiz.website-widget': {
        summary: 'A chat for your website that answers visitors with your own knowledge.', tags: ['Website', 'Web', 'Chat', 'Support'], glyph: MessageSquare, tone: 'orange',
        about: ['Design the launcher and the chat window and see each change at once.', 'Give the AI the knowledge it answers from and set how it behaves.',
            'Read conversations in the inbox and keep the leads they bring.', 'Copy the code for HTML, React, Next.js, Vue, Angular or WordPress.'],
    },
};
const text = (id: string): AppText | undefined => Object.prototype.hasOwnProperty.call(APP_TEXT, id) ? APP_TEXT[id] : undefined;

export function openApp(id: string, viewId: string) { openExtensionWorkspace({ extensionId: id, viewId }); showPage(); }
async function openImported(id: string) {
    try {
        const view = (await installedExtensions.read(id))?.document.contract.contributes.views[0];
        if (!view) throw new Error('This app has no page to open.');
        await openInstalledExtensionWorkspace({ extensionId: id, viewId: view.id });
        showPage();
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : String(reason)); }
}

function bundledItem(manifest: ExtensionManifest): StoreItem {
    const known = text(manifest.id), [view] = manifest.contributes.views;
    return {
        key: `app:${manifest.id}`, kind: 'app', id: manifest.id, name: known?.name ?? manifest.name, maker: 'Cluaiz', summary: known?.summary ?? '',
        tags: known?.tags ?? [], icon: { glyph: known?.glyph ?? Blocks, tone: known?.tone }, state: 'installed', stateLabel: 'Included', fact: `v${manifest.version}`,
        facets: { source: ['Included'] }, place: { store: 'Apps', app: manifest.id }, launch: () => openApp(manifest.id, view.id),
    };
}
function importedItems(data: StoreData): StoreItem[] {
    return data.imported.records.map(record => ({
        key: `app:${record.id}`, kind: 'app', id: record.id, name: record.name, maker: record.id.split('.')[0], summary: 'Imported from a package file on this computer.',
        tags: [], icon: { glyph: Blocks }, state: 'installed', stateLabel: record.enabled ? 'Installed' : 'Installed, off', fact: `v${record.version}`,
        created: new Date(record.updatedAt).toISOString(), facets: { source: ['Imported'] }, place: { store: 'Apps', app: record.id },
        launch: record.enabled ? () => void openImported(record.id) : undefined,
    }));
}
/** App extensions the public registry lists; their package file is imported on the Apps page */
function publishedItems(data: StoreData, taken: Set<string>): StoreItem[] {
    return data.tools.packages.filter(item => item.tool?.kind === 'extension' && !taken.has(item.id)).map(item => ({
        key: `app:${item.id}`, kind: 'app', id: item.id, name: item.name, maker: item.details?.author ?? '', summary: item.details?.description ?? '',
        tags: item.details?.tags ?? [], icon: { url: catalogueImage(item.details?.icon ?? '', item.tool!.manifest), glyph: Blocks }, state: 'available',
        fact: item.details?.version && `v${item.details.version}`, created: item.details?.updated, facets: { source: ['Published'] },
        place: { store: 'Apps', package: item.id },
    }));
}

export const appSource: StoreSource = {
    id: 'apps',
    read: data => {
        const here = [...workspaceExtensions.list().map(bundledItem), ...importedItems(data)];
        return { items: [...here, ...publishedItems(data, new Set(here.map(item => item.id)))], loading: false,
            error: data.imported.error ? 'The imported apps could not be read.' : undefined, retry: data.imported.read };
    },
};
