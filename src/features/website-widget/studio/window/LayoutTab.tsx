import { AppWindow, Monitor, PanelLeft, PanelRight, Smartphone, Sparkles } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetStudioConfig, WindowDockSide, WindowElevation, WindowHeaderStyle, WindowLayout } from '../types';
import type { WindowNavPosition } from './windowTypes';

export function LayoutTab({
    config,
    canEdit,
    previewOpen,
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    previewOpen: boolean;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const w = config.window;
    const rich = w.rich;
    const isSidePanel = w.layout === 'sidepanel';
    const widthPx = Math.max(320, Math.min(520, w.widthPx || 380));
    const heightPx = Math.max(400, Math.min(720, w.heightPx || 540));

    const showWindow = () => {
        onPreviewVisibleChange(true);
        onPreviewOpenChange(true);
    };

    return (
        <Card variant="plain" padding="lg" className="gap-lg">
            <div className="flex flex-wrap items-center justify-between gap-md">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <AppWindow style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Window layout & docking</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Drag the live window to the left or right edge to dock full-height, or pull outward to float.
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-xs">
                    <Badge tone="neutral" size="sm">
                        {isSidePanel ? `Side panel · ${w.dockSide}` : `${widthPx}×${heightPx}`}
                    </Badge>
                    <Button variant="outline" size="sm" onClick={() => (previewOpen ? onPreviewOpenChange(false) : showWindow())}>
                        {previewOpen ? 'Hide preview' : 'Open window'}
                    </Button>
                </div>
            </div>

            <div className="grid gap-lg md:grid-cols-2">
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Default layout</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={w.layout}
                        onChange={val => {
                            onPatch(c => { c.window.layout = val as WindowLayout; return c; });
                            showWindow();
                        }}
                        items={[
                            { id: 'floating', label: 'Floating popup' },
                            { id: 'sidepanel', label: 'Side panel' },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Dock side</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={w.dockSide || 'right'}
                        onChange={val => {
                            onPatch(c => {
                                c.window.dockSide = val as WindowDockSide;
                                c.launcher.horizontal = val as WindowDockSide;
                                return c;
                            });
                            if (isSidePanel) showWindow();
                        }}
                        items={[
                            { id: 'left', label: 'Left', icon: <PanelLeft style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> },
                            { id: 'right', label: 'Right', icon: <PanelRight style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Header style</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={w.headerStyle}
                        onChange={val => onPatch(c => { c.window.headerStyle = val as WindowHeaderStyle; return c; })}
                        items={[
                            { id: 'solid', label: 'Solid' },
                            { id: 'minimal', label: 'Minimal' },
                            { id: 'glass', label: 'Glass' },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Navigation bar position</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={rich.navPosition}
                        onChange={val => onPatch(c => { c.window.rich.navPosition = val as WindowNavPosition; return c; })}
                        items={[
                            { id: 'bottom', label: 'Bottom bar' },
                            { id: 'top', label: 'Top bar' },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Window width</span>
                    <ElasticSlider min={320} max={520} step={10} value={widthPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Window width" onChange={v => onPatch(c => { c.window.widthPx = v; return c; })} />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Window height (floating)</span>
                    <ElasticSlider min={400} max={720} step={10} value={heightPx} formatValue={v => `${v}px`} disabled={!canEdit} ariaLabel="Window height" onChange={v => onPatch(c => { c.window.heightPx = v; return c; })} />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Shadow & depth</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={w.elevation || 'elevated'}
                        onChange={val => onPatch(c => { c.window.elevation = val as WindowElevation; return c; })}
                        items={[
                            { id: 'flat', label: 'Flat' },
                            { id: 'subtle', label: 'Subtle' },
                            { id: 'elevated', label: 'Elevated' },
                        ]}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Preview viewport</span>
                    <Tabs
                        variant="segment"
                        size="md"
                        fullWidth
                        value={rich.previewViewport}
                        onChange={val => onPatch(c => {
                            const next = val as 'desktop' | 'mobile';
                            c.window.rich.previewViewport = next;
                            if (next === 'mobile') c.window.widthPx = 340;
                            return c;
                        })}
                        items={[
                            { id: 'desktop', label: 'Desktop', icon: <Monitor style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> },
                            { id: 'mobile', label: 'Mobile', icon: <Smartphone style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> },
                        ]}
                    />
                </div>
            </div>

            <div className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md">
                <div className="flex items-center gap-sm">
                    <Sparkles style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                    <span className="text-xs font-medium text-[var(--text-primary)]">Show “Powered by Cluaiz” footer branding</span>
                </div>
                <ToggleSwitch
                    size="sm"
                    active={rich.showPoweredBy}
                    disabled={!canEdit}
                    aria-label="Toggle Powered by Cluaiz"
                    onToggle={() => onPatch(c => { c.window.rich.showPoweredBy = !c.window.rich.showPoweredBy; return c; })}
                />
            </div>
        </Card>
    );
}
