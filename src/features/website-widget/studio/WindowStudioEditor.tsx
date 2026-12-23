import {
    AppWindow,
    FileText,
    HelpCircle,
    Home,
    Layers,
    Palette,
    PanelLeft,
    PanelRight,
    Paperclip,
    Phone,
    UserRoundCheck,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WindowDockSide, WindowElevation, WindowHeaderStyle, WindowLayout, WindowStartView, WindowTheme, WidgetStudioConfig } from './types';

export function WindowStudioEditor({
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
    const isSidePanel = w.layout === 'sidepanel';
    const widthPx = Math.max(320, Math.min(480, w.widthPx || 380));
    const heightPx = Math.max(400, Math.min(680, w.heightPx || 520));
    const radiusPx = Math.max(8, Math.min(24, w.radiusPx ?? 16));
    const brandLabel = w.accentMode === 'custom' && w.customAccent ? w.customAccent.toUpperCase() : 'App theme';

    const showWindow = () => {
        onPreviewVisibleChange(true);
        onPreviewOpenChange(true);
    };

    const setLayout = (layout: WindowLayout) => {
        onPatch(c => {
            c.window.layout = layout;
            return c;
        });
        showWindow();
    };

    const startViewItems: Array<{ id: WindowStartView; label: string }> = [
        ...(w.showHomePage ? [{ id: 'home' as const, label: 'Home' }] : []),
        { id: 'chat' as const, label: 'Chat' },
    ];
    const effectiveStartView: WindowStartView = w.showHomePage ? w.startView : 'chat';

    return (
        <div className="flex flex-col gap-lg">
            {/* 1. Display mode, docking & sizing */}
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
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => (previewOpen ? onPreviewOpenChange(false) : showWindow())}
                        >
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
                            onChange={val => setLayout(val as WindowLayout)}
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
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Window width</span>
                        <ElasticSlider
                            min={320}
                            max={480}
                            step={10}
                            value={widthPx}
                            formatValue={v => `${v}px`}
                            disabled={!canEdit}
                            ariaLabel="Window width"
                            onChange={v => onPatch(c => { c.window.widthPx = v; return c; })}
                        />
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                            {isSidePanel ? 'Corner radius (when floating)' : 'Window height'}
                        </span>
                        {isSidePanel ? (
                            <ElasticSlider
                                min={8}
                                max={24}
                                step={2}
                                value={radiusPx}
                                formatValue={v => `${v}px`}
                                disabled={!canEdit}
                                ariaLabel="Window corner radius"
                                onChange={v => onPatch(c => { c.window.radiusPx = v; return c; })}
                            />
                        ) : (
                            <ElasticSlider
                                min={400}
                                max={680}
                                step={10}
                                value={heightPx}
                                formatValue={v => `${v}px`}
                                disabled={!canEdit}
                                ariaLabel="Window height"
                                onChange={v => onPatch(c => { c.window.heightPx = v; return c; })}
                            />
                        )}
                    </div>
                </div>
            </Card>

            {/* 2. Theme, surface & unified brand color */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Palette style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Theme & surface</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            One unified brand color shared automatically with your Launcher bubble.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Window theme</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={w.theme}
                            onChange={val => onPatch(c => { c.window.theme = val as WindowTheme; return c; })}
                            items={[
                                { id: 'auto', label: 'Auto' },
                                { id: 'light', label: 'Light' },
                                { id: 'dark', label: 'Dark' },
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
                                { id: 'solid', label: 'Solid brand' },
                                { id: 'minimal', label: 'Minimal' },
                            ]}
                        />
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
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Brand color</span>
                        <div className="flex h-[var(--control-h-md)] items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-md">
                            <div className="flex items-center gap-sm">
                                <span
                                    className="h-4 w-4 shrink-0 rounded-full border border-[var(--border-color)]"
                                    style={{ backgroundColor: w.accentMode === 'custom' && w.customAccent ? w.customAccent : 'var(--accent-color)' }}
                                    aria-hidden="true"
                                />
                                <span className="text-xs font-medium text-[var(--text-primary)]">{brandLabel}</span>
                            </div>
                            <Badge tone="accent" size="sm">Synced with Launcher</Badge>
                        </div>
                    </div>
                </div>
            </Card>

            {/* 3. Pages & capabilities */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Layers style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Pages & capabilities</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Choose which views appear in the chat window navigation and what visitors can do.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Start view</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={effectiveStartView}
                            onChange={val => onPatch(c => { c.window.startView = val as WindowStartView; return c; })}
                            items={startViewItems}
                        />
                    </div>
                    {!isSidePanel && (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Corner radius</span>
                            <ElasticSlider
                                min={8}
                                max={24}
                                step={2}
                                value={radiusPx}
                                formatValue={v => `${v}px`}
                                disabled={!canEdit}
                                ariaLabel="Window corner radius"
                                onChange={v => onPatch(c => { c.window.radiusPx = v; return c; })}
                            />
                        </div>
                    )}
                </div>

                <div className="grid gap-md md:grid-cols-2">
                    {[
                        {
                            key: 'showHomePage' as const,
                            label: 'Home page',
                            icon: Home,
                            active: w.showHomePage,
                            onToggle: () => onPatch(c => {
                                c.window.showHomePage = !c.window.showHomePage;
                                if (!c.window.showHomePage) c.window.startView = 'chat';
                                return c;
                            }),
                        },
                        {
                            key: 'showFaqPage' as const,
                            label: 'FAQ page',
                            icon: HelpCircle,
                            active: w.showFaqPage,
                            onToggle: () => onPatch(c => { c.window.showFaqPage = !c.window.showFaqPage; return c; }),
                        },
                        {
                            key: 'showFormPage' as const,
                            label: 'Lead capture form',
                            icon: FileText,
                            active: w.showFormPage,
                            onToggle: () => onPatch(c => { c.window.showFormPage = !c.window.showFormPage; return c; }),
                        },
                        {
                            key: 'allowAttachments' as const,
                            label: 'File attachments',
                            icon: Paperclip,
                            active: w.allowAttachments,
                            onToggle: () => onPatch(c => { c.window.allowAttachments = !c.window.allowAttachments; return c; }),
                        },
                        {
                            key: 'allowHumanHandoff' as const,
                            label: 'Human handoff button',
                            icon: UserRoundCheck,
                            active: w.allowHumanHandoff,
                            onToggle: () => onPatch(c => { c.window.allowHumanHandoff = !c.window.allowHumanHandoff; return c; }),
                        },
                        {
                            key: 'allowVoiceCall' as const,
                            label: 'Voice call button',
                            icon: Phone,
                            active: w.allowVoiceCall,
                            onToggle: () => onPatch(c => { c.window.allowVoiceCall = !c.window.allowVoiceCall; return c; }),
                        },
                    ].map(({ key, label, icon: Icon, active, onToggle }) => (
                        <div
                            key={key}
                            className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md"
                        >
                            <div className="flex items-center gap-sm">
                                <Icon style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} className="text-[var(--text-secondary)]" aria-hidden="true" />
                                <span className="text-xs font-medium text-[var(--text-primary)]">{label}</span>
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={active}
                                disabled={!canEdit}
                                aria-label={`Toggle ${label}`}
                                onToggle={onToggle}
                            />
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}
