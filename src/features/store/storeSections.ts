import { AppWindow, Bot, Boxes, Cloud, Code2, Cpu, Eye, FileText, Globe, HardDrive, MessageSquare, Volume2, Wrench, Zap, type IconComponent } from '@cluaiz/ui/icon';
import { TOO_LARGE } from '../extensions/hardwareRecommendation';
import type { StorePlace, StoreTab } from './storePlace';
import { isInstalled, sortItems, type StoreSort } from './storeSearch';
import type { StoreItem, StoreKind } from './storeTypes';
import connectorsArt from './pictures/connectors.webp';
import modelsArt from './pictures/models.webp';
import pluginsArt from './pictures/plugins.webp';
import widgetArt from './pictures/cluaiz.website-widget-1.webp';
import skillsArt from './pictures/skills.webp';

/** Every kind of item: its words and icon. The order is the order of search results. */
export const KINDS: Record<StoreKind, { one: string; many: string; icon: IconComponent }> = {
    family: { one: 'Model family', many: 'Model families', icon: Boxes },
    model: { one: 'Model', many: 'Models', icon: Boxes },
    skill: { one: 'Skill', many: 'Skills', icon: Zap },
    connector: { one: 'Connector', many: 'Connectors', icon: Cpu },
    plugin: { one: 'Plugin', many: 'Plugins', icon: Wrench },
    provider: { one: 'Cloud provider', many: 'Cloud providers', icon: Cloud },
    app: { one: 'App', many: 'Apps', icon: AppWindow },
};
export const KIND_ORDER = Object.keys(KINDS) as StoreKind[];

/** One list a person looks through: its kinds, filters (ids of `StoreItem.facets`), orders and words. Every shelf has the same bar. */
export interface Shelf {
    /** `place` in the address; the first shelf of a tab has none */
    id?: string;
    label: string; icon: IconComponent; text: string;
    /** One kind, or several the person switches between */
    lists: { label: string; kind: StoreKind }[];
    /** The kind counted and shown under Installed */
    owns: StoreKind;
    source: string;
    /** `min`: a value fewer items have is left out, for values nearly every item has its own of */
    filters: { id: string; label: string; min?: number }[];
    sorts: StoreSort[];
    /** What having an item is called here, and what stands there while nothing is */
    installed: { label: string; title: string; text: string };
}
/** A tab with its shelves; more than one makes a switch at the top of the page */
export interface StoreCategory { tab: StoreTab; title: string; text: string; icon: IconComponent; art?: string; shelves: Shelf[] }
const MAKER = { id: 'maker', label: 'Maker' }, CAPABILITY = { id: 'capability', label: 'Can do' }, TOPIC = { id: 'topic', label: 'Topic', min: 2 }, NET = { id: 'runs', label: 'Internet' };
const tools = (kind: StoreKind, label: string, icon: IconComponent, text: string, empty: string): Shelf => ({
    label, icon, text, lists: [{ label, kind }], owns: kind, source: 'packages', filters: [TOPIC, NET, MAKER], sorts: ['suggested', 'newest', 'name'],
    installed: { label: 'Installed', title: `No ${label.toLowerCase().slice(0, -1)} is installed yet`, text: empty },
});
export const CATEGORIES: StoreCategory[] = [
    { tab: 'Models', title: 'Models', text: 'The AI that answers: on your own computer, or from a provider with your key.', icon: Boxes, art: modelsArt, shelves: [
        { label: 'Local', icon: HardDrive, text: 'Download once, then it runs on this computer.', lists: [{ label: 'Families', kind: 'family' }, { label: 'All models', kind: 'model' }], owns: 'model', source: 'models',
            filters: [CAPABILITY, MAKER, { id: 'format', label: 'Format' }, { id: 'fit', label: 'This computer' }], sorts: ['suggested', 'popular', 'newest', 'name'],
            installed: { label: 'Installed', title: 'No model is installed yet', text: 'Download one that fits this computer, then chat with it without the internet.' } },
        { id: 'cloud', label: 'Cloud', icon: Cloud, text: 'Models of a provider, used with your own API key.', lists: [{ label: 'Providers', kind: 'provider' }], owns: 'provider', source: 'providers',
            filters: [CAPABILITY, { id: 'checked', label: 'Checked' }], sorts: ['suggested', 'name'],
            installed: { label: 'Connected', title: 'No provider is connected yet', text: 'Connect one with your API key; its models then stand beside the local ones in the chat.' } },
    ] },
    { tab: 'Plugins', title: 'Plugins', text: 'Small programs that give a model exact answers: maths, time, the web.', icon: Wrench, art: pluginsArt,
        shelves: [tools('plugin', 'Plugins', Wrench, 'Exact answers from small programs.', 'Install one and a model uses it by itself when a question needs it.')] },
    { tab: 'Skills', title: 'Skills', text: 'Ways of working a model follows for one kind of job.', icon: Zap, art: skillsArt,
        shelves: [tools('skill', 'Skills', Zap, 'Teach a model how to do a job.', 'Install one and a model follows it when you ask for that kind of work.')] },
    { tab: 'Connectors', title: 'Connectors', text: 'MCP servers that reach files, websites and other programs.', icon: Cpu, art: connectorsArt,
        shelves: [tools('connector', 'Connectors', Cpu, 'Let a model reach other programs.', 'Install one to let a model work with your files, a browser or another program.')] },
    { tab: 'Apps', title: 'Apps', text: 'Workspaces made with the Cluaiz SDK that open inside Cluaiz.', icon: AppWindow, shelves: [
        { label: 'Apps', icon: AppWindow, text: 'Open one and start.', lists: [{ label: 'Apps', kind: 'app' }], owns: 'app', source: 'apps', filters: [{ id: 'source', label: 'Source' }], sorts: ['suggested', 'newest', 'name'],
            installed: { label: 'Installed', title: 'No app is installed yet', text: 'Import an app from its package file below.' } },
    ] },
];
export const categoryOf = (tab: StoreTab) => CATEGORIES.find(category => category.tab === tab);
export const shelfOf = (category: StoreCategory, place?: string) => category.shelves.find(shelf => shelf.id === place) ?? category.shelves[0];
/** Up to this many items a list shows large cards that explain each item, and its filters as chips */
export const FEW = 8;

/** What a person wants to do. An item belongs to a purpose when one of its tags matches. */
export interface StorePurpose { id: string; title: string; icon: IconComponent; match: RegExp }
export const PURPOSES: StorePurpose[] = [
    { id: 'chat', title: 'Chat and write', icon: MessageSquare, match: /^(chat|text-generation|conversational|writing|support)$/i },
    { id: 'code', title: 'Write code', icon: Code2, match: /code|git|developer|engineering|frontend|testing|tdd|scripting|librar/i },
    { id: 'web', title: 'Research the web', icon: Globe, match: /^(web|web search|internet|research|deep research|browser|fetch|live data)$/i },
    { id: 'documents', title: 'Work with documents', icon: FileText, match: /document|pdf|office|files|ocr|markdown|embedding/i },
    { id: 'voice', title: 'Voice and audio', icon: Volume2, match: /speech|audio|transcription|voice/i },
    { id: 'images', title: 'See images', icon: Eye, match: /image|vision/i },
    { id: 'automate', title: 'Plan and automate', icon: Bot, match: /workflow|automation|agent|orchestration|projects/i },
];
/** Single models and providers are left out: their family and the Cloud page already lead to them */
export const forPurpose = (items: StoreItem[], purpose: StorePurpose) =>
    items.filter(item => item.kind !== 'model' && item.kind !== 'provider' && item.tags.some(tag => purpose.match.test(tag.trim())));

/** What fits this computer best and is not here yet, for the large recommendation; without the computer's facts, the most used */
export const recommended = (items: StoreItem[]): StoreItem | undefined => sortItems(items.filter(item => item.kind === 'family' && !item.entries?.length
    && item.fit?.label !== TOO_LARGE && item.abilities?.includes('Chat')), 'suggested')[0];

/**
 * A row of the front page: which items, how they stand there, and where "See all" goes.
 * `rows`: compact lines in columns. `band`: a picture with what the kind is for, and cards beside it. `tiles`: logos. `cards`: cards.
 */
export interface HomeSection { id: string; title: string; text: string; go: StorePlace; source: string; limit: number; look: 'rows' | 'band' | 'tiles' | 'cards'; art?: string; pick: (items: StoreItem[]) => StoreItem[] }
const all = (name: StoreKind) => (items: StoreItem[]) => sortItems(items.filter(item => item.kind === name), 'suggested');
/** New things first: what a person has already is one click away under Installed */
const fresh = (name: StoreKind) => (items: StoreItem[]) => {
    const sorted = all(name)(items);
    return [...sorted.filter(item => !isInstalled(item)), ...sorted.filter(isInstalled)];
};
export const HOME_SECTIONS: HomeSection[] = [
    { id: 'models', title: 'Models for this computer', text: 'In the order they fit its memory.', go: { store: 'Models' }, source: 'models', limit: 6, look: 'rows', pick: fresh('family') },
    { id: 'skills', title: 'Skills', text: 'Teach a model how to do a job.', go: { store: 'Skills' }, source: 'packages', limit: 4, look: 'band', art: skillsArt, pick: fresh('skill') },
    { id: 'cloud', title: 'Cloud models', text: 'Bring your own API key.', go: { store: 'Models', place: 'cloud' }, source: 'providers', limit: 8, look: 'tiles', pick: fresh('provider') },
    { id: 'connectors', title: 'Connectors', text: 'Let a model reach other programs.', go: { store: 'Connectors' }, source: 'packages', limit: 6, look: 'rows', pick: fresh('connector') },
    { id: 'plugins', title: 'Plugins', text: 'Exact answers from small programs.', go: { store: 'Plugins' }, source: 'packages', limit: 4, look: 'band', art: pluginsArt, pick: fresh('plugin') },
    { id: 'apps', title: 'Apps', text: 'Workspaces that open inside Cluaiz.', go: { store: 'Apps' }, source: 'apps', limit: 3, look: 'cards', pick: all('app') },
];
/** The rows that have something to show, or are still loading */
export const homeSections = (items: StoreItem[], loading: Set<string>, sections = HOME_SECTIONS) => sections
    .map(section => ({ section, items: section.pick(items).slice(0, section.limit), loading: loading.has(section.source) }))
    .filter(row => row.items.length || row.loading);

/** The featured area: the item by its key, else the first of the kind; without either the place stays empty */
export interface FeaturedSlot { key: string; kind: StoreKind; line: string; art: string }
export const FEATURED: FeaturedSlot[] = [
    { key: 'app:cluaiz.website-widget', kind: 'app', line: 'Put a chat on your website that answers from your own knowledge.', art: widgetArt },
    { key: 'skill:deep-research', kind: 'skill', line: 'A cited report from a research question', art: skillsArt },
    { key: 'connector:documents', kind: 'connector', line: 'Answers from PDF, Word and Excel files', art: connectorsArt },
];
export const featuredItems = (items: StoreItem[], slots = FEATURED) => slots.flatMap(slot => {
    const exact = items.find(item => item.key === slot.key), item = exact ?? items.find(entry => entry.kind === slot.kind && entry.state !== 'sample');
    return item ? [{ slot, item, line: exact ? slot.line : item.summary }] : [];
});
