import { AppWindow, Bot, Boxes, Cloud, Code2, Cpu, Eye, FileText, Globe, MessageSquare, Volume2, Wrench, Zap, type IconComponent } from '@cluaiz/ui/icon';
import type { StoreTab } from './storePlace';
import { sortItems, type StoreSort } from './storeSearch';
import type { StoreItem, StoreKind } from './storeTypes';
import connectorsArt from './pictures/connectors.webp';
import modelsArt from './pictures/models.webp';
import pluginsArt from './pictures/plugins.webp';
import projectArt from './pictures/project.webp';
import skillsArt from './pictures/skills.webp';

/** Every kind of item: its words and icon. The order is the order of search results. */
export const KINDS: Record<StoreKind, { one: string; many: string; icon: IconComponent }> = {
    app: { one: 'App', many: 'Apps', icon: AppWindow },
    family: { one: 'Model family', many: 'Model families', icon: Boxes },
    model: { one: 'Model', many: 'Models', icon: Boxes },
    skill: { one: 'Skill', many: 'Skills', icon: Zap },
    connector: { one: 'Connector', many: 'Connectors', icon: Cpu },
    plugin: { one: 'Plugin', many: 'Plugins', icon: Wrench },
    provider: { one: 'Cloud provider', many: 'Cloud providers', icon: Cloud },
};
export const KIND_ORDER = Object.keys(KINDS) as StoreKind[];

/** A category page: which kinds it lists, its filters (ids of `StoreItem.facets`) and its picture */
export interface StoreCategory {
    tab: StoreTab; title: string; text: string; icon: IconComponent; art?: string;
    /** One list, or several the person switches between */
    lists: { label: string; kind: StoreKind }[];
    filters: { id: string; label: string }[];
    sorts: StoreSort[];
}
const MAKER = { id: 'maker', label: 'Maker' }, CAPABILITY = { id: 'capability', label: 'Can do' }, TOPIC = { id: 'topic', label: 'Topic' }, NET = { id: 'runs', label: 'Internet' };
export const CATEGORIES: StoreCategory[] = [
    { tab: 'Apps', title: 'Apps', text: 'Whole workspaces that open inside Cluaiz.', icon: AppWindow, lists: [{ label: 'Apps', kind: 'app' }],
        filters: [{ id: 'source', label: 'Source' }], sorts: ['suggested', 'newest', 'name'] },
    { tab: 'Models', title: 'Models', text: 'Download a model once and run it on your own computer.', icon: Boxes, art: modelsArt,
        lists: [{ label: 'Families', kind: 'family' }, { label: 'All models', kind: 'model' }],
        filters: [MAKER, CAPABILITY, { id: 'format', label: 'Format' }], sorts: ['suggested', 'popular', 'newest', 'name'] },
    { tab: 'Cloud', title: 'Cloud models', text: 'Models of a provider, used with your own API key.', icon: Cloud, lists: [{ label: 'Providers', kind: 'provider' }],
        filters: [CAPABILITY, { id: 'checked', label: 'Checked' }], sorts: ['suggested', 'name'] },
    { tab: 'Plugins', title: 'Plugins', text: 'Small programs that give a model exact answers: maths, time, the web.', icon: Wrench, art: pluginsArt,
        lists: [{ label: 'Plugins', kind: 'plugin' }], filters: [TOPIC, NET, MAKER], sorts: ['suggested', 'newest', 'name'] },
    { tab: 'Skills', title: 'Skills', text: 'Ways of working a model follows for one kind of job.', icon: Zap, art: skillsArt,
        lists: [{ label: 'Skills', kind: 'skill' }], filters: [TOPIC, NET, MAKER], sorts: ['suggested', 'newest', 'name'] },
    { tab: 'Connectors', title: 'Connectors', text: 'MCP servers that reach files, websites and other programs.', icon: Cpu, art: connectorsArt,
        lists: [{ label: 'Connectors', kind: 'connector' }], filters: [TOPIC, NET, MAKER], sorts: ['suggested', 'newest', 'name'] },
];
export const categoryOf = (tab: StoreTab) => CATEGORIES.find(category => category.tab === tab);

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

/** A row of the front page: which items, in which order, and where "See all" goes */
export interface HomeSection { id: string; title: string; text?: string; tab?: StoreTab; source?: string; limit: number; pick: (items: StoreItem[]) => StoreItem[] }
const kind = (name: StoreKind) => (items: StoreItem[]) => sortItems(items.filter(item => item.kind === name), 'suggested');
export const HOME_SECTIONS: HomeSection[] = [
    { id: 'updates', title: 'Updates', text: 'A newer version is published.', tab: 'Installed', limit: 6, pick: items => items.filter(item => item.state === 'update') },
    { id: 'apps', title: 'Apps', text: 'Open one and start.', tab: 'Apps', source: 'apps', limit: 6, pick: kind('app') },
    { id: 'models', title: 'Models that fit this computer', text: 'Sorted by the memory this computer has.', tab: 'Models', source: 'models', limit: 6, pick: kind('family') },
    { id: 'skills', title: 'Skills', text: 'Teach a model how to do a job.', tab: 'Skills', source: 'packages', limit: 6, pick: kind('skill') },
    { id: 'connectors', title: 'Connectors', text: 'Let a model reach other programs.', tab: 'Connectors', source: 'packages', limit: 6, pick: kind('connector') },
    { id: 'plugins', title: 'Plugins', text: 'Exact answers from small programs.', tab: 'Plugins', source: 'packages', limit: 6, pick: kind('plugin') },
    { id: 'cloud', title: 'Cloud models', text: 'Bring your own API key.', tab: 'Cloud', source: 'providers', limit: 6, pick: kind('provider') },
];
/** The rows that have something to show, or are still loading */
export const homeSections = (items: StoreItem[], loading: Set<string>, sections = HOME_SECTIONS) => sections
    .map(section => ({ section, items: section.pick(items).slice(0, section.limit), loading: Boolean(section.source && loading.has(section.source)) }))
    .filter(row => row.items.length || row.loading);

/** The featured area: the item by its key, else the first of the kind; without either the place stays empty */
export interface FeaturedSlot { key: string; kind: StoreKind; line: string; art: string }
export const FEATURED: FeaturedSlot[] = [
    { key: 'app:cluaiz.notebook', kind: 'app', line: 'Keep the files and chats of one piece of work together', art: projectArt },
    { key: 'skill:deep-research', kind: 'skill', line: 'A cited report from a research question', art: skillsArt },
    { key: 'connector:documents', kind: 'connector', line: 'Answers from PDF, Word and Excel files', art: connectorsArt },
];
export const featuredItems = (items: StoreItem[], slots = FEATURED) => slots.flatMap(slot => {
    const exact = items.find(item => item.key === slot.key), item = exact ?? items.find(entry => entry.kind === slot.kind && entry.state !== 'sample');
    return item ? [{ slot, item, line: exact ? slot.line : item.summary }] : [];
});
