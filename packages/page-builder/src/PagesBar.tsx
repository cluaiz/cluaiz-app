import { Lock, Plus, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { IconPicker } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { PAGE_ICON_SUGGESTED, PageGlyph, getPageIconName } from './pageIcon';
import { isFixedPage, type BuilderPage } from './types';

export function PagesBar({
    pages,
    activePageId,
    maxPages,
    canEdit,
    onSelectPage,
    onUpdatePage,
    onDeletePage,
    onAddPage,
}: {
    pages: BuilderPage[];
    activePageId?: string;
    maxPages: number;
    canEdit: boolean;
    onSelectPage: (id: string, isChat: boolean) => void;
    onUpdatePage: (id: string, patch: Partial<BuilderPage>) => void;
    onDeletePage: (id: string) => void;
    onAddPage: () => void;
}) {
    const atLimit = pages.length >= maxPages;
    const bar = useRef<HTMLElement>(null);
    useEffect(() => { bar.current?.querySelector('[aria-current="page"]')?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [activePageId]);
    /** The button that was pressed is gone with its page, so the focus goes to the page that is open now */
    const remove = (id: string) => {
        onDeletePage(id);
        requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus());
    };

    return (
        <footer ref={bar} aria-label="Pages" className="flex h-12 shrink-0 items-center gap-sm overflow-x-auto border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <span className="shrink-0 pr-xs text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Pages {pages.length}/{maxPages}
            </span>

            {pages.map(p => {
                const fixed = isFixedPage(p);
                const active = p.id === activePageId;
                return (
                    <div
                        key={p.id}
                        className={`relative inline-flex h-[var(--control-h-sm)] shrink-0 items-center gap-xs rounded-md border px-sm text-sm font-medium transition-colors ${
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
                            <div className="flex items-center">
                                <Dropdown
                                    trigger={
                                        <IconButton size="xs" iconSize="var(--icon-sm)" className="-mx-xs" aria-label={`Change icon for ${p.label}`} title="Click to change icon">
                                            <PageGlyph page={p} size={14} />
                                        </IconButton>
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
                        ) : null}

                        <Button
                            variant="bare"
                            type="button"
                            aria-current={active ? 'page' : undefined}
                            onClick={() => onSelectPage(p.id, p.kind === 'chat')}
                            className="flex h-full cursor-pointer items-center gap-xs rounded-sm"
                        >
                            {!(active && canEdit) && <PageGlyph page={p} size={14} />}
                            <span className="max-w-28 truncate">{p.label || 'Untitled'}</span>
                        </Button>

                        {fixed ? (
                            <Lock size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        ) : (
                            <IconButton size="xs" iconSize={12} className="-mr-xs" disabled={!canEdit} aria-label={`Remove ${p.label}`} onClick={() => remove(p.id)}>
                                <X aria-hidden="true" />
                            </IconButton>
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
                <span>{atLimit ? `Max ${maxPages}` : 'Add page'}</span>
            </Button>
        </footer>
    );
}
