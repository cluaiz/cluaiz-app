import { Lock, Plus, X } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { IconPicker } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { MAX_WIDGET_PAGES, isFixedWidgetPage, type WindowPageItem } from '../windowTypes';
import { PAGE_ICON_SUGGESTED, PageGlyph, getPageIconName } from './pageIcon';

export function StudioPagesBar({
    pages,
    activePageId,
    canEdit,
    onSelectPage,
    onUpdatePage,
    onDeletePage,
    onAddPage,
}: {
    pages: WindowPageItem[];
    activePageId?: string;
    canEdit: boolean;
    onSelectPage: (id: string, isChat: boolean) => void;
    onUpdatePage: (id: string, patch: Partial<WindowPageItem>) => void;
    onDeletePage: (id: string) => void;
    onAddPage: () => void;
}) {
    const atLimit = pages.length >= MAX_WIDGET_PAGES;

    return (
        <footer className="flex h-12 shrink-0 items-center gap-sm overflow-x-auto border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <span className="shrink-0 pr-xs text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Pages {pages.length}/{MAX_WIDGET_PAGES}
            </span>

            {pages.map(p => {
                const fixed = isFixedWidgetPage(p);
                const active = p.id === activePageId;
                return (
                    <div
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectPage(p.id, p.kind === 'chat')}
                        onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectPage(p.id, p.kind === 'chat');
                            }
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={`relative inline-flex h-[var(--control-h-sm)] shrink-0 cursor-pointer items-center gap-xs rounded-md border px-sm text-sm font-medium transition-colors ${
                            active
                                ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--border-color)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        {active && (
                            <span
                                aria-hidden="true"
                                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-[var(--accent-color)]"
                            />
                        )}

                        {active && canEdit ? (
                            <div onClick={e => e.stopPropagation()} className="flex items-center">
                                <Dropdown
                                    trigger={
                                        <button
                                            type="button"
                                            aria-label={`Change icon for ${p.label}`}
                                            title="Click to change icon"
                                            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--state-hover)]"
                                        >
                                            <PageGlyph page={p} size={14} />
                                        </button>
                                    }
                                    popupRole="dialog"
                                    side="top"
                                    align="start"
                                    panelClassName="w-[312px] p-0"
                                >
                                    {({ close }) => (
                                        <div className="flex h-[340px] w-full flex-col">
                                            <IconPicker
                                                autoFocus
                                                value={getPageIconName(p)}
                                                suggested={PAGE_ICON_SUGGESTED}
                                                onSelect={name => {
                                                    onUpdatePage(p.id, { iconName: name });
                                                    close();
                                                }}
                                            />
                                        </div>
                                    )}
                                </Dropdown>
                            </div>
                        ) : (
                            <PageGlyph page={p} size={14} />
                        )}

                        <span className="max-w-28 truncate">{p.label || 'Untitled'}</span>

                        {fixed ? (
                            <Lock size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        ) : (
                            <button
                                type="button"
                                disabled={!canEdit}
                                aria-label={`Remove ${p.label}`}
                                onClick={e => {
                                    e.stopPropagation();
                                    onDeletePage(p.id);
                                }}
                                className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[var(--text-muted)] transition-colors hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed"
                            >
                                <X size={12} aria-hidden="true" />
                            </button>
                        )}
                    </div>
                );
            })}

            <Button
                variant="outline"
                size="sm"
                disabled={!canEdit || atLimit}
                onClick={onAddPage}
                className="shrink-0"
            >
                <Plus size={14} aria-hidden="true" />
                <span>{atLimit ? `Max ${MAX_WIDGET_PAGES}` : 'Add page'}</span>
            </Button>
        </footer>
    );
}
