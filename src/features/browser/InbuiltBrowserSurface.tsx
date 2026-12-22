import React, { useEffect, useRef, useState } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Lucide } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Tooltip } from '@cluaiz/ui/feedback';
import { getZoom } from '../../core/appZoom';
import { isTauri } from '../../core/tauri-api';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useBrowserStore, type InbuiltBrowserTab } from './useBrowserStore';

interface BrowserViewportProps {
    tab: InbuiltBrowserTab;
}

/** Measures the container bounds and hosts the genuine Tauri child WebView surface for a tab. */
const BrowserViewport: React.FC<BrowserViewportProps> = ({ tab }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const labelRef = useRef<string | undefined>(tab.surfaceLabel);
    const openingRef = useRef(false);
    const [error, setError] = useState<string | null>(null);
    const settingsOpen = useLayoutStore((s) => s.settingsOpen);
    const previewModalOpen = useLayoutStore((s) => Boolean(s.previewModalAsset));
    const drawerOpen = useLayoutStore((s) => s.drawerOpen);

    useEffect(() => {
        labelRef.current = tab.surfaceLabel;
    }, [tab.surfaceLabel]);

    useEffect(() => {
        if (!isTauri()) return;
        let cancelled = false;
        const el = containerRef.current;
        if (!el) return;

        const hasCoveringOverlay = () => {
            if (settingsOpen || previewModalOpen || drawerOpen) return true;
            return Boolean(document.querySelector('[aria-modal="true"], [role="menu"], .ui-dd-menu'));
        };

        const computeBounds = () => {
            const rect = el.getBoundingClientRect();
            const scale = getZoom();
            return {
                x: Math.max(0, Math.round(rect.left * scale)),
                y: Math.max(0, Math.round(rect.top * scale)),
                width: Math.max(1, Math.round(rect.width * scale)),
                height: Math.max(1, Math.round(rect.height * scale)),
            };
        };

        const sync = async () => {
            if (cancelled) return;
            const bounds = computeBounds();
            const visible = bounds.width > 10 && bounds.height > 10 && !hasCoveringOverlay();

            if (!labelRef.current && !openingRef.current) {
                openingRef.current = true;
                try {
                    const { invoke } = await import('@tauri-apps/api/core');
                    const label = await invoke<string>('browser_surface_open', {
                        url: tab.url,
                        bounds,
                    });
                    if (cancelled) {
                        void invoke('browser_surface_close', { label }).catch(() => {});
                        return;
                    }
                    labelRef.current = label;
                    useBrowserStore.getState().setTabSurfaceLabel(tab.id, label);
                    if (!visible) {
                        void invoke('browser_surface_bounds', { label, bounds, visible: false }).catch(() => {});
                    }
                    setError(null);
                } catch (err) {
                    if (!cancelled) setError(err instanceof Error ? err.message : String(err));
                } finally {
                    openingRef.current = false;
                }
                return;
            }

            if (labelRef.current) {
                const { invoke } = await import('@tauri-apps/api/core');
                void invoke('browser_surface_bounds', {
                    label: labelRef.current,
                    bounds,
                    visible,
                }).catch(() => {});
            }
        };

        void sync();

        const ro = new ResizeObserver(() => {
            void sync();
        });
        ro.observe(el);

        const mo = new MutationObserver(() => {
            void sync();
        });
        mo.observe(document.body, { childList: true, subtree: true });

        const onWindowResize = () => { void sync(); };
        window.addEventListener('resize', onWindowResize);

        return () => {
            cancelled = true;
            ro.disconnect();
            mo.disconnect();
            window.removeEventListener('resize', onWindowResize);
            // Hide native child WebView cleanly while switching to another tab or code file
            if (labelRef.current) {
                const bounds = computeBounds();
                const label = labelRef.current;
                void import('@tauri-apps/api/core').then(({ invoke }) =>
                    invoke('browser_surface_bounds', { label, bounds, visible: false }).catch(() => {})
                );
            }
        };
    }, [tab.id, settingsOpen, previewModalOpen, drawerOpen]);

    if (!isTauri()) {
        return (
            <iframe
                src={tab.url}
                title={tab.title}
                className="flex-1 w-full h-full border-0 bg-[var(--bg-primary)]"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            />
        );
    }

    return (
        <div ref={containerRef} className="flex-1 w-full h-full relative bg-[var(--bg-primary)]">
            {error && (
                <div className="p-lg text-sm text-[var(--status-error)]">
                    Could not load page: {error}
                </div>
            )}
        </div>
    );
};

interface InbuiltBrowserSurfaceProps {
    tab: InbuiltBrowserTab;
}

/** Address bar + native child WebView viewport shared by both IDE tabs and standalone browser pane. */
export const InbuiltBrowserSurface: React.FC<InbuiltBrowserSurfaceProps> = ({ tab }) => {
    const updateTabNavigation = useBrowserStore((s) => s.updateTabNavigation);
    const [address, setAddress] = useState(tab.url);

    useEffect(() => {
        setAddress(tab.url);
    }, [tab.id, tab.url]);

    const runAction = (action: 'back' | 'forward' | 'reload') => {
        if (!isTauri() || !tab.surfaceLabel) return;
        void import('@tauri-apps/api/core').then(({ invoke }) =>
            invoke('browser_surface_action', { label: tab.surfaceLabel, action }).catch(() => {})
        );
    };

    const submitAddress = (e: React.FormEvent) => {
        e.preventDefault();
        updateTabNavigation(tab.id, address);
    };

    return (
        <div className="flex-1 h-full flex flex-col min-h-0 bg-[var(--bg-primary)] overflow-hidden">
            <form
                onSubmit={submitAddress}
                className="h-10 px-sm border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex items-center gap-[var(--space-xs)] shrink-0"
            >
                <Tooltip title="Back">
                    <IconButton size="sm" type="button" aria-label="Back" onClick={() => runAction('back')}>
                        <Lucide.ChevronLeft aria-hidden="true" />
                    </IconButton>
                </Tooltip>
                <Tooltip title="Forward">
                    <IconButton size="sm" type="button" aria-label="Forward" onClick={() => runAction('forward')}>
                        <Lucide.ChevronRight aria-hidden="true" />
                    </IconButton>
                </Tooltip>
                <Tooltip title="Reload">
                    <IconButton size="sm" type="button" aria-label="Reload page" onClick={() => runAction('reload')}>
                        <Lucide.RotateCw aria-hidden="true" />
                    </IconButton>
                </Tooltip>
                <Input
                    sizeVariant="sm"
                    wrapperClassName="flex-1 min-w-0"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    aria-label="Browser address"
                    placeholder="https://"
                    leftIcon={<Lucide.Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
                />
            </form>

            <BrowserViewport key={tab.id} tab={tab} />
        </div>
    );
};

/** Standalone right-side Browser panel shown when no IDE project is linked/open. */
export const StandaloneBrowserPane: React.FC = () => {
    const { tabs, activeTabId, setActiveTab, closeTab, openBlankTab, closeStandalone } = useBrowserStore();
    const { workspaceMaximized, toggleWorkspaceMaximized } = useLayoutStore();
    const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;

    if (!activeTab) return null;

    return (
        <div className="h-full w-full flex flex-col bg-[var(--bg-primary)] overflow-hidden select-none">
            <div className="h-10 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] flex items-center justify-between pr-sm pl-0 gap-xs shrink-0">
                <Tabs
                    variant="attached"
                    size="sm"
                    aria-label="Browser tabs"
                    className="flex-1 min-w-0 self-end"
                    value={activeTab.id}
                    onChange={setActiveTab}
                    items={tabs.map((t) => ({
                        id: t.id,
                        title: t.url,
                        icon: <Lucide.Globe className="w-3.5 h-3.5 text-[var(--accent-color)]" aria-hidden="true" />,
                        label: <span className="truncate max-w-[140px]">{t.title}</span>,
                        onClose: () => closeTab(t.id),
                        closeLabel: `Close ${t.title}`,
                    }))}
                />
                <div className="flex items-center gap-[var(--space-xs)] shrink-0">
                    <Tooltip title="New browser tab">
                        <IconButton size="sm" type="button" aria-label="New browser tab" onClick={() => openBlankTab()}>
                            <Lucide.Plus aria-hidden="true" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title={workspaceMaximized ? "Restore split" : "Maximize browser"}>
                        <IconButton
                            size="sm"
                            type="button"
                            aria-label={workspaceMaximized ? "Restore split" : "Maximize browser"}
                            onClick={toggleWorkspaceMaximized}
                        >
                            {workspaceMaximized ? <Lucide.Minimize2 aria-hidden="true" /> : <Lucide.Maximize2 aria-hidden="true" />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Close browser panel">
                        <IconButton size="sm" type="button" aria-label="Close browser panel" onClick={closeStandalone}>
                            <Lucide.X aria-hidden="true" />
                        </IconButton>
                    </Tooltip>
                </div>
            </div>

            <InbuiltBrowserSurface tab={activeTab} />
        </div>
    );
};
