import type { ChatSendExtra, ChatWindowAttachment } from '@cluaiz/ui/chat';
import { PageGlyph } from './pageIcon';
import type { BuilderPage, PageBlock } from './types';
import { BlockCanvas, type BlockActionPayload, type CanvasDropHandlers } from './BlockCanvas';
import type { PageContent, PageCoverLook } from './host';
import { PageCover } from './PageCover';

/** The files of a chat input as the files of a chat message. */
export function toChatAttachments(extra?: ChatSendExtra): ChatWindowAttachment[] {
    if (!extra?.attachments?.length) return [];
    return extra.attachments.map(att => ({
        id: att.id,
        name: att.name,
        size: att.size,
        type: att.type,
        previewUrl: att.previewUrl,
        pastedContent: att.pastedContent,
    }));
}

/** A page as visitors see it. The builder uses the same part and adds the tools of the editor. */
export function PageBody({
    content,
    cover,
    page,
    readOnly = false,
    hideScrollbar = true,
    selectedBlockId = null,
    onHideCover,
    onSelectBlock,
    onMoveDelta,
    onDuplicateBlock,
    onDeleteBlock,
    onRunAction,
    dropHandlers,
}: {
    content: PageContent;
    cover: PageCoverLook;
    page: BuilderPage;
    readOnly?: boolean;
    hideScrollbar?: boolean;
    selectedBlockId?: string | null;
    onHideCover?: () => void;
    onSelectBlock?: (id: string) => void;
    onMoveDelta?: (id: string, delta: -1 | 1) => void;
    onDuplicateBlock?: (id: string) => void;
    onDeleteBlock?: (id: string) => void;
    onRunAction: (blk: PageBlock, payload?: BlockActionPayload) => void;
    dropHandlers?: CanvasDropHandlers;
}) {
    const blocks = page.blocks ?? [];
    const showCover = page.kind !== 'chat' && page.showCover !== false;
    const visibleBlocks = showCover ? blocks.filter(b => b.kind !== 'hero') : blocks;

    return (
        <div
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
                hideScrollbar ? 'no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : ''
            }`}
        >
            {showCover && (
                <PageCover
                    content={content}
                    cover={cover}
                    page={page}
                    onHide={readOnly ? undefined : onHideCover}
                />
            )}
            <div className={`flex flex-1 flex-col ${readOnly ? 'gap-sm' : 'gap-xs'} px-md pb-md pt-xs`}>
                <BlockCanvas
                    blocks={visibleBlocks}
                    parentId={null}
                    content={content}
                    selectedId={selectedBlockId}
                    readOnly={readOnly}
                    onSelect={onSelectBlock}
                    onMoveDelta={onMoveDelta}
                    onDuplicate={onDuplicateBlock}
                    onDelete={onDeleteBlock}
                    onRunAction={onRunAction}
                    dropHandlers={dropHandlers}
                />
            </div>
        </div>
    );
}

/** The pages as a bar under the page. The open one has the accent colour. */
export function PageNav({
    pages,
    activePageId,
    onSelectPage,
}: {
    pages: BuilderPage[];
    activePageId?: string;
    onSelectPage: (page: BuilderPage) => void;
}) {
    if (pages.length <= 1) return null;
    return (
        <nav
            aria-label="Widget bottom navigation"
            className="grid shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]"
            style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}
        >
            {pages.map(p => {
                const active = p.id === activePageId;
                return (
                    <button
                        key={p.id}
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={e => {
                            e.stopPropagation();
                            onSelectPage(p);
                        }}
                        className={`flex min-w-0 cursor-pointer flex-col items-center gap-xs overflow-hidden bg-transparent px-xs py-sm text-2xs transition-colors ${
                            active
                                ? 'font-semibold text-[var(--accent-color)]'
                                : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <PageGlyph page={p} size={15} />
                        <span className="max-w-full truncate">{p.label || 'Page'}</span>
                    </button>
                );
            })}
        </nav>
    );
}
