import { ArrowUpDown, Eye, EyeOff, Lock, MonitorSmartphone, Redo2, RotateCcw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { PageBar } from '@cluaiz/ui/layout';
import { IconPickerButton } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import type { WindowPageItem } from '../windowTypes';
import { PAGE_ICON_SUGGESTED, PageGlyph, getPageIconName } from './pageIcon';

export const WIDGET_SIZE_PRESETS = [
    { value: '340x480', label: 'Compact (340 × 480)', widthPx: 340, heightPx: 480 },
    { value: '380x540', label: 'Standard (380 × 540)', widthPx: 380, heightPx: 540 },
    { value: '440x620', label: 'Wide (440 × 620)', widthPx: 440, heightPx: 620 },
] as const;

export function StudioHeaderBar({
    activePage,
    isFixed,
    isChatPage,
    canEdit,
    showCover,
    hideScrollbar,
    canUndo,
    canRedo,
    hasBlocks,
    widgetWidthPx,
    widgetHeightPx,
    onUpdatePage,
    onToggleCover,
    onToggleScrollbar,
    onChangeSize,
    onUndo,
    onRedo,
    onClearPage,
    onLoadStarter,
    onResetSize,
}: {
    activePage?: WindowPageItem;
    isFixed: boolean;
    isChatPage: boolean;
    canEdit: boolean;
    showCover: boolean;
    hideScrollbar: boolean;
    canUndo: boolean;
    canRedo: boolean;
    hasBlocks: boolean;
    widgetWidthPx: number;
    widgetHeightPx: number;
    onUpdatePage: (patch: Partial<WindowPageItem>) => void;
    onToggleCover: () => void;
    onToggleScrollbar: () => void;
    onChangeSize: (widthPx: number, heightPx: number) => void;
    onUndo: () => void;
    onRedo: () => void;
    onClearPage: () => void;
    onLoadStarter: () => void;
    onResetSize: () => void;
}) {
    const matchedPreset = WIDGET_SIZE_PRESETS.find(p => p.widthPx === widgetWidthPx && p.heightPx === widgetHeightPx);
    const sizeLabel = `${widgetWidthPx} × ${widgetHeightPx}`;

    const resetOptions = [
        { value: 'starter', label: 'Load starter pages (Home, Chat, About, Contact)', icon: Sparkles },
        { value: 'size', label: 'Reset widget size (380 × 540)', icon: MonitorSmartphone },
        ...(!isChatPage && hasBlocks
            ? [{ value: 'clear', label: 'Clear blocks on this page', icon: Trash2, danger: true }]
            : []),
    ];

    return (
        <PageBar
            className="bg-[var(--bg-secondary)]"
            actions={
                <div className="flex items-center gap-sm">
                    {!isChatPage && activePage && (
                        <Button
                            variant={showCover ? 'outline' : 'ghost'}
                            size="sm"
                            disabled={!canEdit}
                            onClick={onToggleCover}
                            title={showCover ? 'Hide cover banner on this page' : 'Show cover banner on this page'}
                        >
                            {showCover ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                            <span>{showCover ? 'Cover on' : 'Cover off'}</span>
                        </Button>
                    )}

                    <IconButton
                        size="sm"
                        active={hideScrollbar}
                        disabled={!canEdit}
                        aria-label={hideScrollbar ? 'Show widget scrollbar' : 'Hide widget scrollbar'}
                        title={hideScrollbar ? 'Scrollbar hidden (scroll still works) — click to show' : 'Scrollbar visible — click to hide'}
                        onClick={onToggleScrollbar}
                    >
                        <ArrowUpDown size={14} aria-hidden="true" />
                    </IconButton>

                    <Dropdown
                        trigger="button"
                        size="sm"
                        select="single"
                        icon={MonitorSmartphone}
                        aria-label="Widget preview size"
                        disabled={!canEdit}
                        align="end"
                        value={matchedPreset?.value ?? ''}
                        placeholder={sizeLabel}
                        options={WIDGET_SIZE_PRESETS.map(p => ({ value: p.value, label: p.label }))}
                        panelClassName="w-56"
                        onChange={val => {
                            const found = WIDGET_SIZE_PRESETS.find(p => p.value === val);
                            if (found) onChangeSize(found.widthPx, found.heightPx);
                        }}
                    />

                    <div className="h-4 w-px bg-[var(--border-color)]" aria-hidden="true" />

                    <div className="flex items-center gap-xs">
                        <IconButton
                            size="sm"
                            disabled={!canUndo || isChatPage}
                            aria-label="Undo"
                            title="Undo"
                            onClick={onUndo}
                        >
                            <Undo2 size={14} aria-hidden="true" />
                        </IconButton>
                        <IconButton
                            size="sm"
                            disabled={!canRedo || isChatPage}
                            aria-label="Redo"
                            title="Redo"
                            onClick={onRedo}
                        >
                            <Redo2 size={14} aria-hidden="true" />
                        </IconButton>
                    </div>

                    <Dropdown
                        trigger={
                            <Button
                                variant="ghost"
                                size="sm"
                                disabled={!canEdit}
                                aria-label="Reset options"
                                title="Reset starter, size, or clear page"
                            >
                                <RotateCcw size={14} aria-hidden="true" />
                                <span>Reset</span>
                            </Button>
                        }
                        popupRole="menu"
                        align="end"
                        select="none"
                        disabled={!canEdit}
                        options={resetOptions}
                        panelClassName="w-72"
                        onChange={val => {
                            if (val === 'starter') onLoadStarter();
                            else if (val === 'size') onResetSize();
                            else if (val === 'clear') onClearPage();
                        }}
                    />
                </div>
            }
        >
            <div className="flex min-w-0 items-center gap-sm">
                {canEdit && activePage ? (
                    <IconPickerButton
                        size="sm"
                        value={getPageIconName(activePage)}
                        suggested={PAGE_ICON_SUGGESTED}
                        onChange={name => onUpdatePage({ iconName: name })}
                    />
                ) : (
                    <span className="inline-flex h-[var(--control-h-sm)] w-[var(--control-h-sm)] shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)] opacity-50">
                        <PageGlyph page={activePage} size={15} />
                    </span>
                )}

                <Input
                    sizeVariant="sm"
                    value={activePage?.label ?? ''}
                    disabled={!canEdit || !activePage}
                    aria-label="Page name"
                    placeholder="Page name"
                    onChange={e => onUpdatePage({ label: e.target.value })}
                    className="w-36"
                />

                {isFixed && (
                    <Badge tone="neutral" size="md" className="shrink-0 gap-xs">
                        <Lock size={12} aria-hidden="true" />
                        <span>Locked</span>
                    </Badge>
                )}
            </div>
        </PageBar>
    );
}
