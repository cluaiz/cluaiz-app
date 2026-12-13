import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, BookOpen, Bug, ExternalLink, Heart, MessageCircle, Settings, X, createAnimateIconsIcon } from '../../../packages/sdk/src/icons/animated/named';
import * as AnimateLucide from '@animateicons/react/lucide';
import { SettingSection, SettingItem } from './SharedComponents';
import { GeneralSettings } from './GeneralSettings';
import { SecuritySettings } from './SecuritySettings';
import { ThemeSettings } from './theme/ThemeSettings';
import { ChatStorageSettings } from './ChatStorageSettings';
import { ChatHistorySettings } from './ChatHistorySettings';
import { NotificationsSettings } from './NotificationsSettings';
import { ShortcutsSettings } from './ShortcutsSettings';
import { EngineSettings } from './EngineSettings';
import { InferenceSettings } from './InferenceSettings';
import { VectorSettings } from './VectorSettings';
import { PromptsSettings } from './PromptsSettings';
import { ProjectMemorySettings } from './ProjectMemorySettings';
import type { SettingsTabId } from '../../core/router';
import { EngineOfflineGuard } from './EngineOfflineGuard';
import { isTauri } from '../../core/tauri-api';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { usePanelStyle } from '../../core/panelStyle';
import { useViewport, isMobileDevice } from '../../core/viewport';
import { Button } from '@cluaiz/ui/button';
import { motionDuration, motionEase } from '@cluaiz/ui/motion';

/** Width of the always-visible icon rail in SidebarContent. */
const RAIL_WIDTH = 52;

/**
 * Settings menu icons, all from the one animated Lucide set: the earlier mix (Lottie Layers, Bell and Help next to
 * Lucide ones) drew some smaller, thinner and dimmer than the rest. Same size, stroke and colour for every row.
 */
const navIcon = (Component: React.ComponentType<any>) => createAnimateIconsIcon(Component);
const SlidersHorizontal = navIcon(AnimateLucide.SlidersHorizontalIcon);
const MessagesSquare = navIcon(AnimateLucide.MessagesSquareIcon);
const Cpu = navIcon(AnimateLucide.CpuIcon);
const Zap = navIcon(AnimateLucide.ZapIcon);
const Layers = navIcon(AnimateLucide.LayersIcon);
const FolderTree = navIcon(AnimateLucide.FolderTreeIcon);
const ScrollText = navIcon(AnimateLucide.ScrollTextIcon);
const Shield = navIcon(AnimateLucide.ShieldIcon);
const Palette = navIcon(AnimateLucide.PaletteIcon);
const Bell = navIcon(AnimateLucide.BellIcon);
const Keyboard = navIcon(AnimateLucide.KeyboardIcon);
const HelpCircle = navIcon(AnimateLucide.CircleQuestionMarkIcon);

interface SettingsOverlayProps {
    isOpen: boolean;
    initialTab?: TabId;
    onClose: () => void;
    onTabChange?: (tab: TabId) => void;
}

type TabId = SettingsTabId;

export function SettingsOverlay({ isOpen, initialTab = 'general', onClose, onTabChange }: SettingsOverlayProps) {
    const [activeTab, setActiveTab] = useState<TabId>(initialTab);
    const [inTauri, setInTauri] = useState(false);
    const overlay = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (isOpen) overlay.current?.focus({ preventScroll: true });
    }, [isOpen]);
    // Hooks stay above the `if (!isOpen) return null` below (React needs the same hooks every render).
    const sidebarPosition = useLayoutStore(state => state.sidebarPosition);
    const { floating, islands, panelClass, sidebarCardClass, panelStyle, frameStyle } = usePanelStyle();
    // Islands: the rail card sits ml-sm in from the window edge and the sidebar panel card gap-sm after it. Those
    // gaps are rem (0.5rem each), so Settings starts at 52px + 1rem, not a fixed 68px: with Compact density
    // (93.75% root size) a fixed 68px left a 1px edge of the panel card showing (owner report, 2026-11-29).
    const viewport = useViewport();
    const phone = viewport === 'phone';
    // Phone: Settings covers the whole screen (the rail too) and shows the menu or one page, like a phone's own
    // settings app; Back on a page returns to the menu, Close on the menu closes Settings
    const [phonePane, setPhonePane] = useState<'menu' | 'page'>('menu');
    const overlayInset = phone ? 0 : islands ? `calc(${RAIL_WIDTH}px + 1rem)` : RAIL_WIDTH;

    useEffect(() => {
        // The title bar exists only in the desktop App (TitleBar), so only then does Settings start below it
        setInTauri(isTauri() && !isMobileDevice());
        if (isOpen && initialTab) {
            setActiveTab(initialTab);
        }
        if (isOpen) setPhonePane('menu');
    }, [isOpen, initialTab]);

    const handleSelectTab = (tab: TabId) => {
        setActiveTab(tab);
        onTabChange?.(tab);
        setPhonePane('page');
    };

    if (!isOpen) return null;

    const navItems = [
        { id: 'general' as const, label: 'General', icon: SlidersHorizontal, desc: 'Startup options, network & storage' },
        { id: 'chats' as const, label: 'Chats & History', icon: MessagesSquare, desc: 'History, archive & cleanup' },
        { id: 'storage' as const, label: 'Storage', icon: Layers, desc: 'Chat stores, storage rules and sync' },
        { id: 'engine' as const, label: 'Engine & Models', icon: Cpu, desc: 'Engine lifecycle & execution' },
        { id: 'inference' as const, label: 'LLM Inference Configuration', icon: Zap, desc: 'GGUF & ONNX parameters' },
        { id: 'vector' as const, label: 'Vector Generation', icon: Layers, desc: 'Embedding engine settings' },
        { id: 'project' as const, label: 'Project Files & Memory', icon: FolderTree, desc: 'AGENTS.md, rules, skills and facts' },
        { id: 'prompts' as const, label: 'Model Prompts', icon: ScrollText, desc: 'The texts the Engine sends to models' },
        { id: 'security' as const, label: 'Security & Access', icon: Shield, desc: 'SSO, credentials & permissions' },
        { id: 'theme' as const, label: 'Theme', icon: Palette, desc: 'Themes, scaling, bubbles & fonts' },
        { id: 'notifications' as const, label: 'Notifications', icon: Bell, desc: 'Chimes, volume & email digests' },
        { id: 'shortcuts' as const, label: 'Keyboard Shortcuts', icon: Keyboard, desc: 'Global hotkeys and bindings' },
    ];

    const renderTabContent = () => {
        switch (activeTab) {
            case 'general':
                return <EngineOfflineGuard><GeneralSettings /></EngineOfflineGuard>;
            case 'chats':
                return <ChatHistorySettings />;
            case 'storage':
                return <EngineOfflineGuard><ChatStorageSettings /></EngineOfflineGuard>;
            case 'engine':
                return <EngineOfflineGuard><EngineSettings /></EngineOfflineGuard>;
            case 'inference':
                return <EngineOfflineGuard><InferenceSettings /></EngineOfflineGuard>;
            case 'vector':
                return <EngineOfflineGuard><VectorSettings /></EngineOfflineGuard>;
            case 'project':
                return <EngineOfflineGuard><ProjectMemorySettings /></EngineOfflineGuard>;
            case 'prompts':
                return <EngineOfflineGuard><PromptsSettings /></EngineOfflineGuard>;
            case 'security':
                return <EngineOfflineGuard><SecuritySettings /></EngineOfflineGuard>;
            case 'theme':
                return <ThemeSettings />;
            case 'notifications':
                return <NotificationsSettings />;
            case 'shortcuts':
                return <ShortcutsSettings />;
            case 'help':
                return (
                    <div className="space-y-2xl select-none pb-2xl">
                        <SettingSection title="Documentation">
                            <SettingItem
                                icon={Cpu}
                                label="Engine Documentation"
                                description="Engine architecture, CLI, CEP protocol, and runtime configuration guides."
                                onClick={() => window.open('https://cluaiz.com/docs/cluaiz', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)] text-sm font-mono font-semibold group-hover:border-[var(--accent-color)]/40 transition-colors">
                                    <span>cluaiz.com/docs/cluaiz</span>
                                    <ExternalLink size={12} className="text-[var(--text-muted)]" />
                                </span>
                            </SettingItem>

                            <SettingItem
                                icon={BookOpen}
                                label="App Documentation"
                                description="Desktop and web application guides, workspaces, and usage reference."
                                onClick={() => window.open('https://cluaiz.com/docs/cluaiz-app', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)] text-sm font-mono font-semibold group-hover:border-[var(--accent-color)]/40 transition-colors">
                                    <span>cluaiz.com/docs/cluaiz-app</span>
                                    <ExternalLink size={12} className="text-[var(--text-muted)]" />
                                </span>
                            </SettingItem>
                        </SettingSection>

                        <SettingSection title="Feedback, Issues & Support">
                            <SettingItem
                                icon={MessagesSquare}
                                label="Feedback & Bug Report"
                                description="Submit product feedback, feature requests, or bug reports on the website."
                                onClick={() => window.open('https://cluaiz.com/feedback', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)] text-sm font-mono font-semibold group-hover:border-[var(--accent-color)]/40 transition-colors">
                                    <span>cluaiz.com/feedback</span>
                                    <ExternalLink size={12} className="text-[var(--text-muted)]" />
                                </span>
                            </SettingItem>

                            <SettingItem
                                icon={Bug}
                                label="GitHub Issues"
                                description="Report technical issues, track open bugs, and get engineering support on GitHub."
                                onClick={() => window.open('https://github.com/cluaiz/cluaiz/issues', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)] text-sm font-mono font-semibold group-hover:border-[var(--accent-color)]/40 transition-colors">
                                    <span>github.com/cluaiz/cluaiz/issues</span>
                                    <ExternalLink size={12} className="text-[var(--text-muted)]" />
                                </span>
                            </SettingItem>

                            <SettingItem
                                icon={Heart}
                                label="Sponsor Cluaiz"
                                description="Support Cluaiz development and open-source work on GitHub Sponsors."
                                onClick={() => window.open('https://github.com/sponsors/Cluaiz-ai', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 text-sm font-bold">
                                    <Heart size={12} className="fill-current" />
                                    <span>Sponsor</span>
                                    <ExternalLink size={12} />
                                </span>
                            </SettingItem>

                            <SettingItem
                                icon={MessageCircle}
                                label="Discord Community"
                                description="Join the Cluaiz Discord server for live community support and discussions."
                                onClick={() => window.open('https://discord.gg/CYU6X9f7vd', '_blank', 'noopener,noreferrer')}
                            >
                                <span className="inline-flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-color)] text-sm font-mono font-semibold group-hover:border-[var(--accent-color)]/40 transition-colors">
                                    <span>discord.gg/CYU6X9f7vd</span>
                                    <ExternalLink size={12} className="text-[var(--text-muted)]" />
                                </span>
                            </SettingItem>
                        </SettingSection>
                    </div>
                );
        }
    };

    return (
        <AnimatePresence>
            {/* Starts after the 52px icon rail, so the rail stays visible and usable while Settings is open
                (owner, 2026-11-28). A click on the rail closes Settings (SidebarContent sends close-settings).
                In the App it starts under the title bar: pt-2xl is the title bar's own h-8 (2rem). A fixed 32px
                left a dark line when Compact density makes the title bar 30px. */}
            <div
                ref={overlay}
                tabIndex={-1}
                role="dialog"
                aria-label="Settings"
                className={`fixed inset-0 z-dropdown flex items-center justify-center overflow-hidden font-[family-name:var(--font-family)] ${phone ? 'pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]' : inTauri ? 'pt-2xl' : ''} `}
                style={{ ...(sidebarPosition === 'right' ? { right: overlayInset } : { left: overlayInset }), ...frameStyle }}
            >
                {/* Backdrop Blur overlay with Framer Motion */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: motionDuration.slow, ease: motionEase.standard }}
                    className={`absolute inset-0 ${floating ? 'bg-[var(--frame-bg)]' : 'bg-black/80 backdrop-blur-sm'}`}
                    onClick={onClose}
                />

                {/* Main Modal Window */}
                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 20 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                    // Floating panel style, as in chat: the Settings menu sits on the frame and only the content
                    // (the body) is the rounded panel
                    className={`relative ${floating ? 'bg-[var(--frame-bg)]' : 'bg-[var(--bg-primary)]'} w-full h-full flex overflow-hidden z-sticky text-[var(--text-primary)]`}
                >
                    {/* Left Sidebar Panel. Flat: the full sidebar colour (--bg-secondary), the same as the icon rail and the
                        title bar; a see-through tint here made the menu a different colour (owner, 2026-11-29) */}
                    <div className={`w-72 max-lg:w-60 max-sm:w-full flex-col shrink-0 select-none overflow-hidden ${phone && phonePane === 'page' ? 'hidden' : 'flex'} ${islands ? `relative my-sm mr-sm bg-[var(--bg-secondary)] ${sidebarCardClass}` : floating ? 'h-full' : 'h-full border-r border-[var(--border-color)] bg-[var(--bg-secondary)]'}`}>
                        {/* Settings Header */}
                        {/* Floating: the body panel starts 8px down (my-sm), so this header is 8px taller (h-16) and both header lines meet at 64px with no gap above it */}
                        <div className={`${floating && !islands ? 'h-16' : 'h-14'} px-xl max-lg:px-lg shrink-0 border-b border-[var(--border-color)] flex items-center gap-sm`}>
                            <div className="flex items-center gap-md min-w-0 flex-1">
                                <div className="w-7 h-7 rounded-lg bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shrink-0 shadow-[var(--shadow-sm)]">
                                    <Settings size={15} />
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <span className="text-base font-black text-[var(--text-primary)] tracking-wide uppercase">Settings</span>
                                    <span className="text-2xs text-[var(--text-muted)] font-medium truncate">Preferences & Configuration</span>
                                </div>
                            </div>
                            {/* Phone: the rail is covered, so the menu has its own Close */}
                            {phone && (
                                <Button variant="bare" type="button" onClick={onClose} aria-label="Close settings"
                                    className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-[var(--text-secondary)] active:bg-[var(--bg-tertiary)] cursor-pointer">
                                    <X size={18} />
                                </Button>
                            )}
                        </div>

                        {/* Tabs Navigation (Scrollable to prevent zoom overflow / clipping) */}
                        <div className="flex-1 overflow-y-auto px-lg max-lg:px-md py-md custom-scrollbar">
                            <nav className="space-y-xs">
                                {navItems.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = activeTab === item.id;
                                    return (
                                        <Button variant="bare"
                                            key={item.id}
                                            onClick={() => handleSelectTab(item.id)}
                                            className={`w-full flex items-center gap-md px-3.5 py-2.5 rounded-lg transition-all text-left cursor-pointer group ${isActive
                                                    ? 'bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 shadow-[var(--shadow-sm)]'
                                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 border border-transparent'
                                                }`}
                                        >
                                            <Icon size={18} className={isActive ? 'w-[18px] h-[18px] text-[var(--accent-color)] shrink-0' : 'w-[18px] h-[18px] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] shrink-0'} />
                                            <div className="flex flex-col min-w-0">
                                                <span className="text-sm font-extrabold truncate">{item.label}</span>
                                                <span className="text-px-9 text-[var(--text-muted)] leading-none mt-0.5 font-medium truncate">{item.desc}</span>
                                            </div>
                                        </Button>
                                    );
                                })}
                            </nav>
                        </div>

                        {/* Bottom Help Trigger / Footer */}
                        <div className="p-lg pt-md border-t border-[var(--border-color)] shrink-0 bg-[var(--bg-secondary)]/30 space-y-sm">
                            <Button variant="bare"
                                onClick={() => handleSelectTab('help')}
                                className={`w-full flex items-center gap-md px-3.5 py-2.5 rounded-lg transition-all text-left cursor-pointer group ${activeTab === 'help'
                                        ? 'bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 shadow-[var(--shadow-sm)]'
                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 border border-transparent'
                                    }`}
                            >
                                <HelpCircle size={18} className={activeTab === 'help' ? 'w-[18px] h-[18px] text-[var(--accent-color)] shrink-0' : 'w-[18px] h-[18px] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] shrink-0'} />
                                <div className="flex flex-col min-w-0">
                                    <span className="text-sm font-extrabold">Help & Feedback</span>
                                    <span className="text-px-9 text-[var(--text-muted)] leading-none mt-0.5 font-medium truncate">Docs, shortcuts & support</span>
                                </div>
                            </Button>

                        </div>
                    </div>

                    {/* Right Settings Content Area */}
                    <div
                        className={`flex-1 flex-col min-w-0 ${phone && phonePane === 'menu' ? 'hidden' : 'flex'} ${floating ? `relative my-sm mr-sm bg-[var(--bg-primary)] overflow-hidden ${panelClass}` : 'h-full bg-[var(--bg-primary)]'}`}
                        style={panelStyle}
                    >
                        {/* Header bar */}
                        <div className="h-14 px-2xl max-lg:px-5 max-sm:px-sm border-b border-[var(--border-color)] flex items-center gap-xs shrink-0 select-none">
                            {phone && (
                                <Button variant="bare" type="button" onClick={() => setPhonePane('menu')} aria-label="Back to Settings"
                                    className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg text-[var(--text-primary)] active:bg-[var(--bg-tertiary)] cursor-pointer">
                                    <ArrowLeft size={18} />
                                </Button>
                            )}
                           <div className="min-w-0 flex-1">
                                <h2 className="text-base font-black text-[var(--text-primary)] uppercase tracking-wider truncate">
                                    {activeTab === 'help' ? 'Help & Support' : activeTab === 'engine' ? 'Engine & Models' : activeTab === 'security' ? 'Security & Access' : activeTab === 'shortcuts' ? 'Keyboard Shortcuts' : activeTab === 'inference' ? 'LLM Inference Configuration' : activeTab === 'vector' ? 'Vector Generation' : activeTab}
                                </h2>
                                <p className="text-xs text-[var(--text-muted)] mt-0.5 max-lg:truncate">
                                    {activeTab === 'general' && 'Configure startup behavior, engine communication protocols, and temporary storage.'}
                                    {activeTab === 'engine' && 'Control engine background lifecycle, model loading strategies, and memory limits.'}
                                    {activeTab === 'inference' && 'Configure deep GGUF and ONNX hardware acceleration, context buffers, and sampling.'}
                                    {activeTab === 'vector' && 'Adjust embedding model execution providers, normalization, and RAG chunk parameters.'}
                                    {activeTab === 'security' && 'Manage user access, biometric integrations, active SSO options, and credentials.'}
                                    {activeTab === 'theme' && 'Personalize visual theme colors, interface scaling, and chat fonts.'}
                                    {activeTab === 'notifications' && 'Tailor sound effects volume, desktop push updates, and inbox digest frequencies.'}
                                    {activeTab === 'shortcuts' && 'Customize global keyboard shortcuts and bindings for quick actions.'}
                                    {activeTab === 'help' && 'Review documentation, get support, or raise bug issues.'}
                                </p>
                            </div>
                        </div>

                        {/* Scrollable Viewport */}
                        <div className="flex-1 overflow-y-auto p-2xl max-lg:p-5 max-sm:px-md max-sm:py-lg custom-scrollbar">
                            <motion.div
                                key={activeTab}
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 5 }}
                                transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                                className="w-full max-w-5xl mx-auto"
                            >
                                {renderTabContent()}
                            </motion.div>
                        </div>
                    </div>

                </motion.div>
            </div>
        </AnimatePresence>
    );
}
