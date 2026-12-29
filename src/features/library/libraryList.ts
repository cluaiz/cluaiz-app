import type { ArtifactItem, ArtifactType } from '../../api/engine/artifacts/artifacts.api';
import type { SentFile } from '../../api/engine/chat/chatHistory.api';
import { ago } from '../automation/home/homeText';
import type { LibraryAsset, LibraryGroup } from './types';

export type LibraryFilter = 'all' | 'made' | 'sent' | 'starred' | 'trash';

const GROUPS: Record<ArtifactType, LibraryGroup> = {
    page: 'pages', document: 'documents', slides: 'documents', picture: 'pictures', drawing: 'pictures', table: 'data', file: 'other',
};
export const TYPE_WORDS: Record<ArtifactType, string> = {
    page: 'Web page', drawing: 'Drawing', document: 'Document', picture: 'Picture', table: 'Table', slides: 'Slides', file: 'File',
};
const BY_EXTENSION: [LibraryGroup, RegExp][] = [
    ['pictures', /^(png|jpe?g|webp|gif|svg|bmp|ico|tiff?|avif|heic)$/],
    ['pages', /^(html?|xhtml)$/],
    ['data', /^(csv|tsv|xlsx?|ods|json|jsonl|ya?ml|xml|toml|parquet|sqlite|db)$/],
    ['documents', /^(pdf|docx?|odt|rtf|md|markdown|txt|pptx?|odp|epub)$/],
];

const extensionOf = (name: string) => /\.([a-z0-9]{1,12})$/i.exec(name)?.[1].toLowerCase() ?? '';
const time = (date?: string | null) => date ? Date.parse(date) || 0 : 0;

/** What a sent file is, from its name; without a known ending, from its media type. */
export function groupOf(extension: string, type: string): LibraryGroup {
    const known = BY_EXTENSION.find(([, endings]) => endings.test(extension))?.[0];
    return known ?? (type.startsWith('image/') ? 'pictures' : type === 'text/html' ? 'pages' : type === 'text/csv' ? 'data'
        : type === 'application/pdf' || type === 'text/plain' || type === 'text/markdown' ? 'documents' : 'other');
}

export interface Names {
    /** The title of a chat; undefined: there is no such chat for this user */
    chat: (id: string) => string | undefined;
    project: (id: string) => string | undefined;
}

export function madeAsset(item: ArtifactItem, names: Names): LibraryAsset {
    const chat = item.session_id ? names.chat(item.session_id) : undefined;
    return {
        id: item.id, item, name: item.title, size: item.size, type: item.type, extension: item.extension, category: 'files',
        group: GROUPS[item.type] ?? 'other', latestTimestamp: time(item.updated),
        project: item.project_id ? names.project(item.project_id) : undefined, starred: item.starred, pinned: item.pinned,
        usages: item.session_id && chat !== undefined
            ? [{ sessionId: item.session_id, sessionTitle: chat || 'Untitled Chat', messageId: item.message_id ?? '', timestamp: time(item.updated) }] : [],
    };
}

/** One name for the same file wherever it was sent: the same bytes have the same ref; without one, the name, size and type say it. */
export const sentKey = (file: SentFile): string => file.ref ? `${file.ref}\n${file.name}` : file.url ? `${file.url}\n${file.name}` : `${file.name}\n${file.size}\n${file.type}`;

/** The sent files, newest first. The same file sent more than once is one entry with every place it was sent. */
export function sentAssets(files: readonly SentFile[], names: Names, thumb: (file: SentFile) => Promise<string>, projectOf: (chat: string) => string | undefined): LibraryAsset[] {
    const found = new Map<string, LibraryAsset>();
    for (const file of files) {
        const key = sentKey(file), timestamp = time(file.date), usage = { sessionId: file.session_id, sessionTitle: names.chat(file.session_id) || 'Untitled Chat', messageId: file.message_id, timestamp };
        const known = found.get(key);
        if (known) { known.usages.push(usage); continue; }
        const extension = extensionOf(file.name), group = groupOf(extension, file.type), picture = group === 'pictures', project = projectOf(file.session_id);
        found.set(key, {
            id: `sent:${key}`, file, name: file.name, size: file.size, type: file.type, extension, category: picture || file.type.startsWith('video/') ? 'media' : 'files',
            group, latestTimestamp: timestamp, project: project ? names.project(project) : undefined, usages: [usage],
            thumb: picture && file.ref ? () => thumb(file) : undefined,
        });
    }
    return [...found.values()];
}

/** The entries of one filter. Trash holds only what is in Trash, and nothing else shows it. */
export function filtered(assets: LibraryAsset[], filter: LibraryFilter): LibraryAsset[] {
    return assets.filter(({ item, starred }) => {
        if (filter === 'trash') return Boolean(item?.deleted);
        if (item?.deleted) return false;
        return filter === 'all' || (filter === 'made' ? Boolean(item) : filter === 'sent' ? !item : Boolean(starred));
    });
}

export function countGroups(assets: LibraryAsset[]): Record<'all' | LibraryGroup, number> {
    const counts = { all: assets.length, documents: 0, pictures: 0, pages: 0, data: 0, other: 0 };
    for (const { group } of assets) counts[group ?? 'other']++;
    return counts;
}

const KIND_WORDS: [string, RegExp][] = [
    ['PDF', /^pdf$/], ['Word document', /^(docx?|odt|rtf)$/], ['Slides', /^(pptx?|odp)$/], ['Table', /^(csv|tsv|xlsx?|ods)$/], ['Web page', /^(x?html?)$/], ['Drawing', /^svg$/],
    ['Video', /^(mp4|m4v|webm|mov|mkv)$/], ['Sound', /^(mp3|wav|ogg|m4a|aac|flac)$/],
];
/** What an entry is, in a word everybody knows. */
export function kindWord({ item, extension, type, group }: LibraryAsset): string {
    const known = KIND_WORDS.find(([, endings]) => endings.test(extension))?.[0];
    if (known) return known;
    if (item) return TYPE_WORDS[item.type] ?? 'File';
    return type.startsWith('video/') ? 'Video' : type.startsWith('audio/') ? 'Sound' : { pictures: 'Picture', pages: 'Web page', documents: 'Document', data: 'Data', other: 'File' }[group ?? groupOf(extension, type)];
}

/** "2 hours ago", "yesterday", then the day; with the year when it is another one. */
export function whenWords(timestamp: number, now = Date.now()): string {
    if (!timestamp) return '';
    if (now - timestamp < 7 * 86_400_000) return ago(new Date(timestamp).toISOString(), now);
    const date = new Date(timestamp), year = date.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' as const;
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year });
}

/** A name a file can have on every system. */
export function fileName(title: string, extension: string): string {
    const name = title.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80) || 'file';
    return extension ? `${name}.${extension}` : name;
}
