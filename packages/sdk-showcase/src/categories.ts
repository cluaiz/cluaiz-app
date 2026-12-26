import type { ComponentDoc } from './types';
import { GROUP_ORDER } from './registry';

export type SdkCategoryId = 'theme' | 'ui' | 'icon' | 'emoji' | 'picker' | 'code' | 'preview' | 'chat';

export interface SdkCategoryMeta {
    id: SdkCategoryId;
    label: string;
}

export const SDK_DOC_CATEGORIES: readonly SdkCategoryMeta[] = [
    { id: 'theme', label: 'Theme' },
    { id: 'ui', label: 'UI' },
    { id: 'icon', label: 'Icon' },
    { id: 'emoji', label: 'Emoji' },
    { id: 'picker', label: 'Picker' },
    { id: 'code', label: 'Code' },
    { id: 'preview', label: 'Preview' },
    { id: 'chat', label: 'Chat' },
];

export const IMPORT_CATEGORY: Record<string, SdkCategoryId> = {
    theme: 'theme',
    button: 'ui',
    input: 'ui',
    choice: 'ui',
    select: 'ui',
    form: 'ui',
    display: 'ui',
    table: 'ui',
    feedback: 'ui',
    overlay: 'ui',
    menu: 'ui',
    hooks: 'ui',
    layout: 'ui',
    navigation: 'ui',
    icon: 'icon',
    emoji: 'emoji',
    picker: 'picker',
    code: 'code',
    markdown: 'code',
    chat: 'chat',
};

export const PACKAGE_CATEGORY: Record<string, SdkCategoryId> = {
    icon: 'icon',
    emoji: 'emoji',
    picker: 'picker',
    editor: 'code',
    content: 'code',
    preview: 'preview',
    chat: 'chat',
};

export interface SdkNavPage {
    slug: string;
    title: string;
    file_path: string;
}

export interface SdkNavGroup {
    group: string;
    pages: SdkNavPage[];
}

export interface SdkNavSection {
    id: string;
    title: string;
    groups?: SdkNavGroup[];
    pages?: SdkNavPage[];
}

function groupRank(group: string): number {
    const index = GROUP_ORDER.indexOf(group);
    return index < 0 ? GROUP_ORDER.length : index;
}

/** Category tab(s) a component belongs to, derived from its real package/subpath imports. */
export function docCategories(doc: ComponentDoc): Set<SdkCategoryId> {
    const out = new Set<SdkCategoryId>();
    for (const match of doc.importLine.matchAll(/@cluaiz\/ui\/([a-z-]+)/g)) {
        const mapped = IMPORT_CATEGORY[match[1]];
        if (mapped) out.add(mapped);
    }
    for (const match of doc.importLine.matchAll(/@cluaiz\/([a-z-]+)(?:[/'"]|$)/g)) {
        const mapped = PACKAGE_CATEGORY[match[1]];
        if (mapped) out.add(mapped);
    }
    if (out.size === 0) out.add('ui');
    return out;
}

/** Primary category folder for a doc so every component appears once in a folder tree. */
export function primaryCategory(doc: ComponentDoc): SdkCategoryId {
    const cats = docCategories(doc);
    for (const cat of SDK_DOC_CATEGORIES) {
        if (cats.has(cat.id)) return cat.id;
    }
    return 'ui';
}

/**
 * Builds the folder-and-file tree (matching DocsNavigation's DocSection shape)
 * grouped by the App SDK's category tabs and sub-groups.
 */
export function buildCategoryTree(docs: ComponentDoc[]): SdkNavSection[] {
    const byCategory = new Map<SdkCategoryId, ComponentDoc[]>();
    for (const doc of docs) {
        const cat = primaryCategory(doc);
        const list = byCategory.get(cat) ?? [];
        list.push(doc);
        byCategory.set(cat, list);
    }

    const sections: SdkNavSection[] = [
        {
            id: 'overview',
            title: 'Get Started',
            pages: [{ slug: 'overview', title: 'Overview', file_path: 'overview' }],
        },
    ];
    for (const cat of SDK_DOC_CATEGORIES) {
        const catDocs = byCategory.get(cat.id);
        if (!catDocs || catDocs.length === 0) continue;

        const groupNames = [...new Set(catDocs.map(doc => doc.group))]
            .sort((a, b) => groupRank(a) - groupRank(b) || a.localeCompare(b));

        const toPage = (doc: ComponentDoc): SdkNavPage => ({
            slug: doc.id,
            title: doc.title,
            file_path: doc.id,
        });

        const sortDocs = (list: ComponentDoc[]) =>
            [...list].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title));

        if (groupNames.length === 1) {
            sections.push({
                id: cat.id,
                title: cat.label,
                pages: sortDocs(catDocs).map(toPage),
            });
        } else {
            sections.push({
                id: cat.id,
                title: cat.label,
                groups: groupNames.map(group => ({
                    group,
                    pages: sortDocs(catDocs.filter(doc => doc.group === group)).map(toPage),
                })),
            });
        }
    }
    return sections;
}
