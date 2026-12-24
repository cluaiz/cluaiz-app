import type { ChatSendExtra, ChatWindowAttachment } from '@cluaiz/ui/chat';
import type { WidgetStudioConfig } from '../../types';
import type { WindowBlock, WindowPageItem } from '../windowTypes';
import { ElementorCanvasNodeList, type BlockActionPayload, type CanvasDropHandlers } from './ElementorCanvasNode';
import { FixedCoverHeader } from './FixedCoverHeader';
import { PageGlyph } from './pageIcon';

/** Shared mapper so composer attachments appear identically in Studio and Live Preview ChatWindow. */
export function toChatWindowAttachments(extra?: ChatSendExtra): ChatWindowAttachment[] {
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

/**
 * Single shared page body renderer used by BOTH ElementorStudio (editable)
 * and LiveWidgetPreview (read-only popup/sidepanel). Zero duplicate UI.
 */
export function WidgetPageBody({
    config,
    page,
    readOnly = false,
    hideScrollbar,
    selectedBlockId = null,
    onHideCover,
    onSelectBlock,
    onMoveDelta,
    onDuplicateBlock,
    onDeleteBlock,
    onRunAction,
    dropHandlers,
}: {
    config: WidgetStudioConfig;
    page: WindowPageItem;
    readOnly?: boolean;
    hideScrollbar?: boolean;
    selectedBlockId?: string | null;
    onHideCover?: () => void;
    onSelectBlock?: (id: string) => void;
    onMoveDelta?: (id: string, delta: -1 | 1) => void;
    onDuplicateBlock?: (id: string) => void;
    onDeleteBlock?: (id: string) => void;
    onRunAction: (blk: WindowBlock, payload?: BlockActionPayload) => void;
    dropHandlers?: CanvasDropHandlers;
}) {
    const rich = config.window.rich;
    const hideBar = hideScrollbar ?? rich.hideScrollbar !== false;
    const blocks = page.blocks ?? [];
    const showCover = page.kind !== 'chat' && page.showCover !== false;
    const visibleBlocks = showCover ? blocks.filter(b => b.kind !== 'hero') : blocks;

    return (
        <div
            className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
                hideBar ? 'no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : ''
            }`}
        >
            {showCover && (
                <FixedCoverHeader
                    config={config}
                    page={page}
                    onHide={readOnly ? undefined : onHideCover}
                />
            )}
            <div className={`flex flex-1 flex-col ${readOnly ? 'gap-sm' : 'gap-xs'} px-md pb-md pt-xs`}>
                <ElementorCanvasNodeList
                    blocks={visibleBlocks}
                    parentId={null}
                    config={config}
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

/**
 * Single shared bottom navigation bar used by BOTH ElementorStudio and LiveWidgetPreview.
 * Active tab uses ONLY accent colour (icon + text) — zero background pill.
 */
export function WidgetBottomNav({
    pages,
    activePageId,
    onSelectPage,
}: {
    pages: WindowPageItem[];
    activePageId?: string;
    onSelectPage: (page: WindowPageItem) => void;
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
