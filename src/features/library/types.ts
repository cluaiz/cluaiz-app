import type { ArtifactItem } from '../../api/engine/artifacts/artifacts.api';
import type { Glance } from './cardPreview';
import type { SentFile } from '../../api/engine/chat/chatHistory.api';

export type LibraryCategory = 'all' | 'media' | 'files';

export type LibraryGroup = 'documents' | 'pictures' | 'pages' | 'data' | 'other';

export type LibrarySortOption = 'newest' | 'oldest' | 'largest' | 'name';

export interface AssetUsage {
    sessionId: string;
    sessionTitle: string;
    messageId: string;
    timestamp: number;
}

export interface LibraryAsset {
    id: string;
    name: string;
    size: number;
    type: string;
    previewUrl?: string;
    content?: string;
    category: 'media' | 'files';
    extension: string;
    usages: AssetUsage[];
    latestTimestamp: number;
    /** The word on its tag; without it the category */
    label?: string;
    /** The project it belongs to, shown beside its date */
    project?: string;
    starred?: boolean;
    pinned?: boolean;
    /** Reads its picture when it comes into view. Gives an address of a blob that the caller frees. */
    thumb?: () => Promise<string>;
    /** Reads what its card shows of a page or a text */
    glance?: () => Promise<Glance>;
    /** What the tab of the page shows it under; `other` is only under All */
    group?: LibraryGroup;
    /** The AI made it */
    item?: ArtifactItem;
    /** The user sent it; the newest of its places */
    file?: SentFile;
    /** Still in the chat input, not sent yet: only then may the preview offer a Code view */
    staged?: boolean;
    /** Updates staged pasted-text content while in the composer before send. */
    onUpdateContent?: (content: string) => void;
    reference?: { path: string; isFolder: boolean };
}
