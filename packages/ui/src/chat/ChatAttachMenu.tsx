import React, { useRef, useState } from 'react';
import { Plus, ChevronRight, Layers, Globe, Telescope, Box, Server, Check } from '../icon';
import { formatBytes, MenuIcon } from './chatMenuIcons';
import { Button } from '../button';
import type { ChatMenuItem } from './chatItems';


/** One installed skill, plugin or connector in the + menu. */
export interface ChatToolItem {
    id: string;
    name: string;
    icon_svg?: string | null;
}

/** The Toolkit sections the + menu links to ("Browse Skills" and so on). */
export type ChatToolSection = 'skills' | 'plugins' | 'mcp';

export interface ChatAttachMenuProps {
    attachMenuRef?: React.Ref<HTMLDivElement>;
    /** "Upload File": the App clicks its hidden file input here. */
    onUpload: () => void;
    onClose: () => void;
    /** "Browse Skills / Plugins / Connectors": opens that Toolkit section. */
    onBrowse?: (section: ChatToolSection) => void;
    /** "Chat settings" and the effort popover's sliders button. */
    onOpenSettings?: () => void;
    showUpload?: boolean;
    showSkills?: boolean;
    showPlugins?: boolean;
    showConnectors?: boolean;
    showThinkMode?: boolean;
    showSettings?: boolean;
    currentModelIsCloud?: boolean;
    isVisionSupported?: boolean;
    cloudMetadata?: {
        pdfLimitBytes?: number;
        fileInputDocs?: string;
        docs?: string;
    };
    activeCloudInputs?: string[];
    maxAttachmentBytes?: number;
    backendTools: {
        skills: ChatToolItem[];
        plugins: ChatToolItem[];
        mcp: ChatToolItem[];
    };
    /** Draws a tool's logo; the default shows the fallback icon. */
    toolLogo?: (id: string, iconSvg: string | null | undefined, fallback: React.ReactNode) => React.ReactNode;
    selectedSkills: string[];
    onToggleSkill: (name: string) => void;
    isWebSearchInstalled: boolean;
    isDeepResearchInstalled: boolean;
    thinkMode: string;
    onChangeThinkMode: (mode: 'auto' | 'on' | 'off') => void;
    /**
     * Changes the rows: gets the built-in sections (upload, skills, plugins, mcp, think_mode, settings; the ones
     * turned off by show* are left out) and returns the rows to draw. A built-in row passed back as it is keeps its
     * own look and submenu; any other row is drawn as a plain row with icon, label, onSelect and disabled.
     */
    customizeItems?: (defaults: ChatMenuItem[]) => ChatMenuItem[];
}

/** Composer "+" menu (the App's own; the App feeds it store data) for file uploads, skills, plugins, MCP connectors, thinking mode, and chat settings. */
export const ChatAttachMenu: React.FC<ChatAttachMenuProps> = ({
    attachMenuRef,
    onUpload,
    onClose,
    onBrowse,
    onOpenSettings,
    showUpload = true,
    showSkills = true,
    showPlugins = true,
    showConnectors = true,
    showThinkMode = true,
    showSettings = true,
    currentModelIsCloud = false,
    isVisionSupported = true,
    cloudMetadata,
    activeCloudInputs,
    maxAttachmentBytes,
    backendTools,
    toolLogo = (_id, _svg, fallback) => fallback,
    selectedSkills,
    onToggleSkill,
    isWebSearchInstalled,
    isDeepResearchInstalled,
    thinkMode,
    onChangeThinkMode,
    customizeItems,
}) => {
    const [activeSubmenu, setActiveSubmenu] = useState<'skills' | 'plugins' | 'mcp' | 'think_mode' | null>(null);
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const openSubmenu = (menu: 'skills' | 'plugins' | 'mcp' | 'think_mode') => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => setActiveSubmenu(menu), 120);
    };

    const closeAllSubmenus = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => setActiveSubmenu(null), 120);
    };

    const closeAllSubmenusImmediate = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        setActiveSubmenu(null);
    };

    const renderBuiltinPluginRow = (label: string, installed: boolean, icon: React.ReactNode, mutedIcon: React.ReactNode) =>
        installed ? (
            <Button variant="bare"
                onClick={() => onToggleSkill(label)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
            >
                <div className="flex items-center gap-2.5 truncate">
                    {icon}
                    <span>{label}</span>
                </div>
                {selectedSkills.includes(label) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
            </Button>
        ) : (
            <Button variant="bare"
                disabled
                title="Plugin not installed in engine"
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-sm font-medium text-[var(--text-muted)] opacity-40 cursor-not-allowed text-left rounded-[var(--radius-md)] select-none"
            >
                <div className="flex items-center gap-2.5 truncate">
                    {mutedIcon}
                    <span>{label}</span>
                </div>
                <span className="text-px-9 px-1.5 py-0.5 rounded-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)]">Not Installed</span>
            </Button>
        );

    const builtInRows: Record<string, React.ReactNode> = {
        upload: <><Button variant="bare"
                onClick={() => {
                    onUpload();
                    onClose();
                }}
                onMouseEnter={closeAllSubmenusImmediate}
                className="w-full flex items-center justify-between px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
            >
                <div className="flex items-center gap-2.5">
                    <MenuIcon.Upload />
                    <span>Upload File</span>
                </div>
                {!currentModelIsCloud && !isVisionSupported && (
                    <span className="text-px-9 px-1.5 py-0.5 rounded-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] font-mono">
                        Docs only
                    </span>
                )}
            </Button>
            {cloudMetadata && (
                <div className="space-y-xs px-2.5 pb-xs text-2xs text-[var(--text-muted)]">
                    <p>{activeCloudInputs?.length ? activeCloudInputs.map(input => input === 'pdf' ? 'PDF' : input[0].toUpperCase() + input.slice(1)).join(' · ') : 'Model inputs not listed'}</p>
                    <p>{maxAttachmentBytes ? `App limit ${formatBytes(maxAttachmentBytes)} per file` : 'App file limit not reported'}</p>
                    {cloudMetadata.pdfLimitBytes && cloudMetadata.fileInputDocs && /^https:\/\//i.test(cloudMetadata.fileInputDocs) ? (
                        <a href={cloudMetadata.fileInputDocs} target="_blank" rel="noreferrer noopener" className="block underline">
                            {cloudMetadata.pdfLimitBytes / 1_000_000} MB provider PDF limit
                        </a>
                    ) : null}
                    {cloudMetadata.docs && /^https:\/\//i.test(cloudMetadata.docs) && (
                        <a href={cloudMetadata.docs} target="_blank" rel="noreferrer noopener" className="block underline">Model documentation</a>
                    )}
                </div>
            )}</>,
        skills: <div className={`relative ${activeSubmenu === 'skills' ? 'z-dropdown' : ''}`} onMouseEnter={() => openSubmenu('skills')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Skills />Skills</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'skills' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-xs z-dropdown">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                            {backendTools.skills.length === 0 ? (
                                <div className="p-2.5 text-xs text-[var(--text-muted)] text-center italic">No skills installed</div>
                            ) : backendTools.skills.map(sk => (
                                <Button variant="bare"
                                    key={sk.id}
                                    onClick={() => onToggleSkill(sk.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(sk.id, sk.icon_svg, <Layers className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{sk.name}</span>
                                    </div>
                                    {selectedSkills.includes(sk.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-xs mx-xs" />
                            <Button variant="bare"
                                onClick={() => { onClose(); onBrowse?.('skills'); }}
                                className="w-full flex items-center justify-between px-sm py-1.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--state-hover)] transition-colors rounded-[var(--radius-md)] text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-sm"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Skills</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>,
        plugins: <div className={`relative ${activeSubmenu === 'plugins' ? 'z-dropdown' : ''}`} onMouseEnter={() => openSubmenu('plugins')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Plugins />Plugins</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'plugins' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-xs z-dropdown">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                            {renderBuiltinPluginRow('Web Search', isWebSearchInstalled,
                                <Globe className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />,
                                <Globe className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />)}
                            {renderBuiltinPluginRow('Deep Research', isDeepResearchInstalled,
                                <Telescope className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />,
                                <Telescope className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />)}
                            {backendTools.plugins.filter(pl => pl.id !== 'web-search' && pl.id !== 'deep-research').map(pl => (
                                <Button variant="bare"
                                    key={pl.id}
                                    onClick={() => onToggleSkill(pl.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(pl.id, pl.icon_svg, <Box className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{pl.name}</span>
                                    </div>
                                    {selectedSkills.includes(pl.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-xs mx-xs" />
                            <Button variant="bare"
                                onClick={() => { onClose(); onBrowse?.('plugins'); }}
                                className="w-full flex items-center justify-between px-sm py-1.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--state-hover)] transition-colors rounded-[var(--radius-md)] text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-sm"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Plugins</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>,
        mcp: <div className={`relative ${activeSubmenu === 'mcp' ? 'z-dropdown' : ''}`} onMouseEnter={() => openSubmenu('mcp')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Connectors />Connectors</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'mcp' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-xs z-dropdown">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs flex flex-col gap-0.5 max-h-56 overflow-y-auto custom-scrollbar">
                            {backendTools.mcp.length === 0 ? (
                                <div className="p-2.5 text-xs text-[var(--text-muted)] text-center italic">No connectors (MCP servers) installed</div>
                            ) : backendTools.mcp.map(mc => (
                                <Button variant="bare"
                                    key={mc.id}
                                    onClick={() => onToggleSkill(mc.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(mc.id, mc.icon_svg, <Server className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{mc.name}</span>
                                    </div>
                                    {selectedSkills.includes(mc.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-xs mx-xs" />
                            <Button variant="bare"
                                onClick={() => { onClose(); onBrowse?.('mcp'); }}
                                className="w-full flex items-center justify-between px-sm py-1.5 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--state-hover)] transition-colors rounded-[var(--radius-md)] text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-sm"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Connectors</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>,
        think_mode: <div className={`relative ${activeSubmenu === 'think_mode' ? 'z-dropdown' : ''}`} onMouseEnter={() => openSubmenu('think_mode')}>
                <Button variant="bare"
                    type="button"
                    title="Saved as the default for all chats (same as Settings > Inference > Think Mode)"
                    className="w-full flex items-center justify-between px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
                >
                    <div className="flex items-center gap-2.5"><MenuIcon.Thinking /><span>Thinking Mode</span></div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-2xs text-[var(--accent-color)] uppercase font-mono font-bold">{thinkMode}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    </div>
                </Button>
                {activeSubmenu === 'think_mode' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-xs z-dropdown">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-1.5 flex flex-col gap-0.5">
                            <div className="px-sm pt-xs pb-1.5 text-2xs leading-4 text-[var(--text-muted)]">Default for all chats</div>
                            <div className="flex flex-col gap-0.5">
                                {([
                                    { id: 'auto', label: 'Auto', badge: 'Default' },
                                    { id: 'on', label: 'On' },
                                    { id: 'off', label: 'Off' },
                                ] as const).map(item => (
                                    <Button variant="bare"
                                        key={item.id}
                                        type="button"
                                        onClick={() => onChangeThinkMode(item.id)}
                                        className={`group w-full flex items-center justify-between px-sm py-1.5 rounded-[var(--radius-md)] text-sm font-medium transition-all cursor-pointer ${thinkMode === item.id
                                            ? 'bg-[var(--bg-secondary)] text-[var(--accent-color)] font-semibold'
                                            : 'text-[var(--text-primary)] hover:bg-[var(--state-hover)] hover:text-[var(--accent-color)]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-sm">
                                            <span className="capitalize">{item.label}</span>
                                            {'badge' in item && item.badge && (
                                                <span className="text-px-8 px-xs py-0.2 rounded-sm bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 font-mono">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </div>
                                        {thinkMode === item.id && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>,
        settings: <Button variant="bare"
                type="button"
                onClick={() => { onClose(); onOpenSettings?.(); }}
                className="w-full flex items-center gap-2.5 px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer"
            >
                <MenuIcon.Settings />
                <span>Chat settings</span>
            </Button>,
    };
    const builtIn: ChatMenuItem[] = [
        ...(showUpload ? [{ id: 'upload', label: 'Upload File', icon: MenuIcon.Upload, onSelect: onUpload }] : []),
        ...(showSkills ? [{ id: 'skills', label: 'Skills', icon: MenuIcon.Skills }] : []),
        ...(showPlugins ? [{ id: 'plugins', label: 'Plugins', icon: MenuIcon.Plugins }] : []),
        ...(showConnectors ? [{ id: 'mcp', label: 'Connectors', icon: MenuIcon.Connectors }] : []),
        ...(showThinkMode ? [{ id: 'think_mode', label: 'Thinking Mode', icon: MenuIcon.Thinking }] : []),
        ...(showSettings ? [{ id: 'settings', label: 'Chat settings', icon: MenuIcon.Settings, onSelect: onOpenSettings }] : []),
    ].map((row, i, all) => ({ ...row, divider: row.id === 'settings' || (i > 0 && all[i - 1].id === 'upload') }));
    const rows = customizeItems ? customizeItems(builtIn) : builtIn;
    const own = (row: ChatMenuItem) => builtIn.find(d => d.id === row.id) === row;

    return (
        <div
            ref={attachMenuRef}
            className="absolute bottom-[calc(100%+8px)] left-0 w-56 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs z-dropdown flex flex-col gap-0.5"
            onMouseLeave={closeAllSubmenus}
        >
            {rows.map(row => <React.Fragment key={row.id}>
                {row.divider && <div className="h-px bg-[var(--border-color)] my-xs mx-sm" onMouseEnter={closeAllSubmenusImmediate} />}
                {own(row) ? builtInRows[row.id] : <Button variant="bare" type="button" disabled={row.disabled}
                    onClick={() => { onClose(); row.onSelect?.(); }} onMouseEnter={closeAllSubmenusImmediate}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-sm text-xs @lg/chat:text-sm font-medium hover:bg-[var(--state-hover)] transition-colors text-left group rounded-[var(--radius-md)] cursor-pointer disabled:opacity-disabled disabled:cursor-not-allowed ${row.danger ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)] hover:text-[var(--accent-color)]'}`}>
                    {row.icon && <row.icon size={16} className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />}
                    <span>{row.label}</span>
                </Button>}
            </React.Fragment>)}
        </div>
    );
};
