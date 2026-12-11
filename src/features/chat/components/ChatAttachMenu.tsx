import React, { useRef, useState } from 'react';
import { Plus, ChevronRight, Layers, Globe, Telescope, Box, Server, Check } from '../../../../packages/sdk/src/icons/animated/named';
import { useChatControlsStore } from '../../../store/chat/useChatControlsStore';
import { formatBytes, MenuIcon, openToolkitSection } from './chatInputHelpers';
import { Button } from '../../../../packages/sdk/src/ui';


interface ToolItem {
    id: string;
    name: string;
    icon_svg?: string | null;
}

interface ChatAttachMenuProps {
    attachMenuRef: React.RefObject<HTMLDivElement | null>;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    onClose: () => void;
    currentModelIsCloud: boolean;
    isVisionSupported: boolean;
    cloudMetadata?: {
        pdfLimitBytes?: number;
        fileInputDocs?: string;
        docs?: string;
    };
    activeCloudInputs?: string[];
    maxAttachmentBytes?: number;
    backendTools: {
        skills: ToolItem[];
        plugins: ToolItem[];
        mcp: ToolItem[];
    };
    toolLogo: (id: string, iconSvg: string | null | undefined, fallback: React.ReactNode) => React.ReactNode;
    selectedSkills: string[];
    onToggleSkill: (name: string) => void;
    isWebSearchInstalled: boolean;
    isDeepResearchInstalled: boolean;
    thinkMode: string;
    onChangeThinkMode: (mode: 'auto' | 'on' | 'off') => void;
}

/** Composer "+" menu for file uploads, skills, plugins, MCP connectors, thinking mode, and chat settings. */
export const ChatAttachMenu: React.FC<ChatAttachMenuProps> = ({
    attachMenuRef,
    fileInputRef,
    onClose,
    currentModelIsCloud,
    isVisionSupported,
    cloudMetadata,
    activeCloudInputs,
    maxAttachmentBytes,
    backendTools,
    toolLogo,
    selectedSkills,
    onToggleSkill,
    isWebSearchInstalled,
    isDeepResearchInstalled,
    thinkMode,
    onChangeThinkMode,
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
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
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
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-40 cursor-not-allowed text-left rounded-md select-none"
            >
                <div className="flex items-center gap-2.5 truncate">
                    {mutedIcon}
                    <span>{label}</span>
                </div>
                <span className="text-px-9 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)]">Not Installed</span>
            </Button>
        );

    return (
        <div
            ref={attachMenuRef}
            className="absolute bottom-[calc(100%+8px)] left-0 w-56 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 z-50 flex flex-col gap-0.5"
            onMouseLeave={closeAllSubmenus}
        >
            <Button variant="bare"
                onClick={() => {
                    fileInputRef.current?.click();
                    onClose();
                }}
                onMouseEnter={closeAllSubmenusImmediate}
                className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
            >
                <div className="flex items-center gap-2.5">
                    <MenuIcon.Upload />
                    <span>Upload File</span>
                </div>
                {!currentModelIsCloud && !isVisionSupported && (
                    <span className="text-px-9 px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] font-mono">
                        Docs only
                    </span>
                )}
            </Button>

            {cloudMetadata && (
                <div className="space-y-1 px-2.5 pb-1 text-px-10 text-[var(--text-muted)]">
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
            )}

            <div className="h-px bg-[var(--border-color)] my-1 mx-2" onMouseEnter={closeAllSubmenusImmediate} />

            {/* Skills Submenu */}
            <div className={`relative ${activeSubmenu === 'skills' ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('skills')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Skills />Skills</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'skills' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                            {backendTools.skills.length === 0 ? (
                                <div className="p-2.5 text-px-11 text-[var(--text-muted)] text-center italic">No skills installed</div>
                            ) : backendTools.skills.map(sk => (
                                <Button variant="bare"
                                    key={sk.id}
                                    onClick={() => onToggleSkill(sk.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(sk.id, sk.icon_svg, <Layers className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{sk.name}</span>
                                    </div>
                                    {selectedSkills.includes(sk.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <Button variant="bare"
                                onClick={() => { onClose(); openToolkitSection('skills'); }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Skills</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Plugins Submenu */}
            <div className={`relative ${activeSubmenu === 'plugins' ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('plugins')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Plugins />Plugins</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'plugins' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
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
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(pl.id, pl.icon_svg, <Box className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{pl.name}</span>
                                    </div>
                                    {selectedSkills.includes(pl.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <Button variant="bare"
                                onClick={() => { onClose(); openToolkitSection('plugins'); }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Plugins</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Connectors (MCP) Submenu */}
            <div className={`relative ${activeSubmenu === 'mcp' ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('mcp')}>
                <Button variant="bare" className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer">
                    <div className="flex items-center gap-2.5"><MenuIcon.Connectors />Connectors</div>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </Button>
                {activeSubmenu === 'mcp' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1 flex flex-col gap-0.5 max-h-56 overflow-y-auto custom-scrollbar">
                            {backendTools.mcp.length === 0 ? (
                                <div className="p-2.5 text-px-11 text-[var(--text-muted)] text-center italic">No connectors (MCP servers) installed</div>
                            ) : backendTools.mcp.map(mc => (
                                <Button variant="bare"
                                    key={mc.id}
                                    onClick={() => onToggleSkill(mc.name)}
                                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                                >
                                    <div className="flex items-center gap-2.5 truncate">
                                        {toolLogo(mc.id, mc.icon_svg, <Server className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />)}
                                        <span className="truncate">{mc.name}</span>
                                    </div>
                                    {selectedSkills.includes(mc.name) && <Check className="w-3.5 h-3.5 text-[var(--accent-color)]" />}
                                </Button>
                            ))}
                            <div className="h-px bg-[var(--border-color)] my-1 mx-1" />
                            <Button variant="bare"
                                onClick={() => { onClose(); openToolkitSection('mcp'); }}
                                className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:bg-[var(--bg-secondary)] transition-colors rounded-md text-left cursor-pointer"
                            >
                                <div className="flex items-center gap-2"><Plus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>Browse Connectors</span></div>
                                <ChevronRight className="w-3 h-3 text-[var(--text-muted)]" />
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Thinking Mode Submenu */}
            <div className={`relative ${activeSubmenu === 'think_mode' ? 'z-50' : ''}`} onMouseEnter={() => openSubmenu('think_mode')}>
                <Button variant="bare"
                    type="button"
                    title="Saved as the default for all chats (same as Settings > Inference > Think Mode)"
                    className="w-full flex items-center justify-between px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
                >
                    <div className="flex items-center gap-2.5"><MenuIcon.Thinking /><span>Thinking Mode</span></div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-px-10 text-[var(--accent-color)] uppercase font-mono font-bold">{thinkMode}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    </div>
                </Button>
                {activeSubmenu === 'think_mode' && (
                    <div className="absolute left-8 @lg/chat:left-[97%] bottom-0 pl-1 z-50">
                        <div className="w-52 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl shadow-2xl p-1.5 flex flex-col gap-0.5">
                            <div className="px-2 pt-1 pb-1.5 text-px-10 leading-4 text-[var(--text-muted)]">Default for all chats</div>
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
                                        className={`group w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${thinkMode === item.id
                                            ? 'bg-[var(--bg-secondary)] text-[var(--accent-color)] font-semibold shadow-sm'
                                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--accent-color)]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="capitalize">{item.label}</span>
                                            {'badge' in item && item.badge && (
                                                <span className="text-px-8 px-1 py-0.2 rounded bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 font-mono">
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
            </div>

            <div className="my-1 h-px bg-[var(--border-color)]/60" />
            <Button variant="bare"
                type="button"
                onClick={() => { onClose(); useChatControlsStore.getState().setPanelOpen(true); }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-px-11 @lg/chat:text-xs font-medium hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors text-left group rounded-md cursor-pointer"
            >
                <MenuIcon.Settings />
                <span>Chat settings</span>
            </Button>
        </div>
    );
};
