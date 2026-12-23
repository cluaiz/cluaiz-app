import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Badge } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { ChatView, FaqView, FormView, HomeView, type PreviewMessage } from './PreviewViews';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig } from './types';

type FrameMode = 'launcher' | 'window';
type WindowTab = 'home' | 'chat' | 'faq' | 'form';

function contrastForHex(hex: string): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#ffffff';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
    return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? '#111827' : '#ffffff';
}

function buildWidgetVars(config: WidgetStudioConfig): CSSProperties {
    const accent = config.window.accentMode === 'custom' && config.window.customAccent
        ? config.window.customAccent
        : 'var(--accent-color)';
    const accentFg = config.window.accentMode === 'custom' && config.window.customAccent
        ? contrastForHex(config.window.customAccent)
        : 'var(--accent-contrast)';

    if (config.window.theme === 'light') {
        return {
            '--w-bg': '#f8fafc',
            '--w-surface': '#ffffff',
            '--w-well': '#f1f5f9',
            '--w-text': '#0f172a',
            '--w-muted': '#475569',
            '--w-border': '#e2e8f0',
            '--w-accent': accent,
            '--w-accent-fg': accentFg,
        } as CSSProperties;
    }
    if (config.window.theme === 'dark') {
        return {
            '--w-bg': '#0b0d12',
            '--w-surface': '#13161f',
            '--w-well': '#1c202c',
            '--w-text': '#f8fafc',
            '--w-muted': '#94a3b8',
            '--w-border': '#272c3a',
            '--w-accent': accent,
            '--w-accent-fg': accentFg,
        } as CSSProperties;
    }
    return {
        '--w-bg': 'var(--bg-primary)',
        '--w-surface': 'var(--bg-secondary)',
        '--w-well': 'var(--bg-tertiary)',
        '--w-text': 'var(--text-primary)',
        '--w-muted': 'var(--text-secondary)',
        '--w-border': 'var(--border-color)',
        '--w-accent': accent,
        '--w-accent-fg': accentFg,
    } as CSSProperties;
}

const WINDOW_HEIGHT: Record<WidgetStudioConfig['window']['size'], string> = {
    compact: '23rem',
    standard: '27rem',
    tall: '31rem',
};

const LAUNCHER_DIM: Record<WidgetStudioConfig['launcher']['size'], string> = {
    sm: 'h-10 min-w-10',
    md: 'h-12 min-w-12',
    lg: 'h-14 min-w-14',
};

export function LiveWidgetPreview({
    config,
    defaultMode = 'window',
}: {
    config: WidgetStudioConfig;
    defaultMode?: FrameMode;
}) {
    const [mode, setMode] = useState<FrameMode>(defaultMode);
    const [winTab, setWinTab] = useState<WindowTab>(config.window.startView);
    const [messages, setMessages] = useState<PreviewMessage[]>(() => [
        { id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
    ]);
    const [draft, setDraft] = useState('');
    const [typing, setTyping] = useState(false);
    const [handoffActive, setHandoffActive] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState<string | null>(config.content.faqs[0]?.id ?? null);
    const [faqSearch, setFaqSearch] = useState('');
    const [formSubmitted, setFormSubmitted] = useState(false);
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        setMode(defaultMode);
    }, [defaultMode]);

    useEffect(() => {
        setWinTab(config.window.startView);
    }, [config.window.startView]);

    useEffect(() => {
        setMessages(prev =>
            prev.length === 1 && prev[0].id === 'greet'
                ? [{ id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' }]
                : prev,
        );
    }, [config.identity.greeting]);

    useEffect(() => () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    }, []);

    const widgetVars = useMemo(() => buildWidgetVars(config), [config]);

    const sendPreviewText = (raw: string) => {
        const text = raw.trim();
        if (!text) return;
        setMode('window');
        setWinTab('chat');
        setDraft('');
        const userMsg: PreviewMessage = { id: `u-${Date.now()}`, role: 'user', text };
        setMessages(prev => [...prev, userMsg]);
        if (handoffActive || config.behavior.mode === 'human-only') {
            setMessages(prev => [
                ...prev,
                { id: `s-${Date.now()}`, role: 'system', text: 'Preview: routed to team Inbox queue.' },
            ]);
            return;
        }
        setTyping(true);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            const lower = text.toLowerCase();
            const match = config.content.faqs.find(
                faq =>
                    faq.question.toLowerCase().includes(lower) ||
                    lower.includes(faq.question.toLowerCase().slice(0, 14)),
            );
            const replyText = lower.includes('human') || lower.includes('person')
                ? 'I can connect you with a teammate. Use "Talk to a human" below in this preview.'
                : match
                    ? match.answer
                    : `Preview reply: On your live site, ${config.identity.name || 'the assistant'} answers from your linked Work project.`;
            setTyping(false);
            setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: replyText }]);
        }, 420);
    };

    const requestHandoff = () => {
        setHandoffActive(true);
        setMessages(prev => [
            ...prev,
            {
                id: `h-${Date.now()}`,
                role: 'system',
                text: `Waiting for team (offline form after ${config.behavior.handoffTimeoutSecs}s).`,
            },
        ]);
    };

    const resetPreview = () => {
        setHandoffActive(false);
        setFormSubmitted(false);
        setMessages([{ id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' }]);
        setWinTab(config.window.startView);
    };

    const horizontalEdge = config.launcher.horizontal === 'left'
        ? { left: Math.min(config.launcher.offsetX, 48) }
        : { right: Math.min(config.launcher.offsetX, 48) };
    const verticalEdge = config.launcher.vertical === 'top'
        ? { top: Math.min(config.launcher.offsetY, 48) }
        : { bottom: Math.min(config.launcher.offsetY, 48) };
    const shapeClass = config.launcher.shape === 'circle'
        ? 'rounded-full'
        : config.launcher.shape === 'rounded'
            ? 'rounded-lg'
            : 'rounded-full px-md';
    const isSolidHeader = config.window.headerStyle === 'solid';

    const navItems: Array<{ id: WindowTab; label: string; Icon: typeof Icons.Home }> = [
        { id: 'home', label: 'Home', Icon: Icons.Home },
        { id: 'chat', label: 'Chat', Icon: Icons.MessageSquare },
        { id: 'faq', label: 'FAQ', Icon: Icons.HelpCircle },
        { id: 'form', label: 'Form', Icon: Icons.FileText },
    ];

    return (
        <div className="flex flex-col gap-sm">
            <div className="flex items-center justify-between gap-sm">
                <Tabs
                    variant="segment"
                    size="sm"
                    value={mode}
                    onChange={val => setMode(val as FrameMode)}
                    aria-label="Preview state"
                    items={[
                        { id: 'window', label: 'Chat window' },
                        { id: 'launcher', label: 'Launcher' },
                    ]}
                />
                <div className="flex items-center gap-xs">
                    <Badge tone="neutral" size="sm">Preview</Badge>
                    <button
                        type="button"
                        onClick={resetPreview}
                        className="rounded-md p-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                        title="Reset preview chat"
                        aria-label="Reset preview chat"
                    >
                        <Icons.RotateCcw size={14} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                <div className="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xs text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-xs truncate">
                        <Icons.Globe size={12} aria-hidden="true" />
                        <span className="truncate">your-website.com</span>
                    </div>
                    <Badge tone={config.status === 'active' ? 'success' : 'warning'} size="sm">
                        {config.status === 'active' ? 'Active' : 'Paused'}
                    </Badge>
                </div>

                <div
                    className="relative flex w-full items-center justify-center bg-[var(--bg-tertiary)] p-md"
                    style={{ minHeight: mode === 'window' ? '31rem' : '22rem' }}
                >
                    {/* Subtle simulated website skeleton behind the widget */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col gap-md p-md opacity-30" aria-hidden="true">
                        <div className="flex items-center justify-between">
                            <div className="h-3 w-20 rounded-sm bg-[var(--border-color)]" />
                            <div className="flex gap-sm">
                                <div className="h-2.5 w-10 rounded-sm bg-[var(--border-color)]" />
                                <div className="h-2.5 w-10 rounded-sm bg-[var(--border-color)]" />
                            </div>
                        </div>
                        <div className="h-6 w-3/4 rounded-sm bg-[var(--border-color)]" />
                        <div className="h-3 w-full rounded-sm bg-[var(--border-color)]" />
                        <div className="h-3 w-5/6 rounded-sm bg-[var(--border-color)]" />
                        <div className="grid grid-cols-2 gap-sm pt-xs">
                            <div className="h-16 rounded-md bg-[var(--border-color)]" />
                            <div className="h-16 rounded-md bg-[var(--border-color)]" />
                        </div>
                    </div>

                    {mode === 'launcher' ? (
                        <div
                            className={`absolute flex flex-col gap-xs ${config.launcher.horizontal === 'left' ? 'items-start' : 'items-end'}`}
                            style={{ ...horizontalEdge, ...verticalEdge }}
                        >
                            {config.launcher.showTeaser && config.launcher.vertical === 'bottom' && (
                                <div
                                    style={{
                                        ...widgetVars,
                                        backgroundColor: 'var(--w-surface)',
                                        borderColor: 'var(--w-border)',
                                        color: 'var(--w-text)',
                                    }}
                                    className="max-w-52 rounded-lg border px-md py-sm text-xs shadow-[var(--shadow-sm)]"
                                >
                                    {config.identity.greeting || 'Hi! How can we help?'}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => setMode('window')}
                                style={{
                                    ...widgetVars,
                                    backgroundColor: 'var(--w-accent)',
                                    color: 'var(--w-accent-fg)',
                                }}
                                className={`relative flex items-center justify-center gap-xs shadow-[var(--shadow-md)] transition-transform hover:scale-105 ${LAUNCHER_DIM[config.launcher.size]} ${shapeClass}`}
                                aria-label="Open chat widget preview"
                            >
                                <LauncherIcon id={config.launcher.icon} size={config.launcher.size === 'lg' ? 22 : config.launcher.size === 'sm' ? 16 : 19} />
                                {config.launcher.shape === 'pill' && (
                                    <span className="whitespace-nowrap text-xs font-semibold">
                                        {config.launcher.label || 'Chat'}
                                    </span>
                                )}
                                {config.launcher.showUnreadBadge && (
                                    <span
                                        className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--status-error)] px-1 text-2xs font-semibold"
                                        style={{ color: '#ffffff' }}
                                    >
                                        1
                                    </span>
                                )}
                            </button>
                            {config.launcher.showTeaser && config.launcher.vertical === 'top' && (
                                <div
                                    style={{
                                        ...widgetVars,
                                        backgroundColor: 'var(--w-surface)',
                                        borderColor: 'var(--w-border)',
                                        color: 'var(--w-text)',
                                    }}
                                    className="max-w-52 rounded-lg border px-md py-sm text-xs shadow-[var(--shadow-sm)]"
                                >
                                    {config.identity.greeting || 'Hi! How can we help?'}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div
                            style={{
                                ...widgetVars,
                                height: WINDOW_HEIGHT[config.window.size],
                                backgroundColor: 'var(--w-bg)',
                                borderColor: 'var(--w-border)',
                            }}
                            className="relative z-10 flex w-full max-w-sm flex-col overflow-hidden rounded-lg border shadow-[var(--shadow-lg)]"
                            role="region"
                            aria-label="Interactive chat window preview"
                        >
                            {/* Chat header */}
                            <div
                                className="flex items-center justify-between gap-sm px-md py-sm"
                                style={
                                    isSolidHeader
                                        ? { backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }
                                        : {
                                            backgroundColor: 'var(--w-surface)',
                                            color: 'var(--w-text)',
                                            borderBottom: '1px solid var(--w-border)',
                                        }
                                }
                            >
                                <div className="flex min-w-0 items-center gap-sm">
                                    <div
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                                        style={
                                            isSolidHeader
                                                ? { backgroundColor: 'rgba(255,255,255,0.18)', color: 'var(--w-accent-fg)' }
                                                : { backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }
                                        }
                                    >
                                        <LauncherIcon id={config.launcher.icon} size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="truncate text-sm font-semibold">
                                            {config.identity.name || 'Support Assistant'}
                                        </div>
                                        <div className="truncate text-2xs opacity-85">
                                            {handoffActive ? 'Waiting for team member' : config.identity.subtitle || 'Online'}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setMode('launcher')}
                                    className="rounded-md p-xs opacity-85 hover:opacity-100"
                                    aria-label="Minimize chat preview"
                                >
                                    <Icons.X size={16} aria-hidden="true" />
                                </button>
                            </div>

                            {winTab === 'home' && (
                                <HomeView
                                    config={config}
                                    onStartChat={() => setWinTab('chat')}
                                    onQuickReply={sendPreviewText}
                                    onOpenFaq={id => {
                                        setExpandedFaq(id);
                                        setWinTab('faq');
                                    }}
                                />
                            )}
                            {winTab === 'chat' && (
                                <ChatView
                                    config={config}
                                    messages={messages}
                                    draft={draft}
                                    typing={typing}
                                    handoffActive={handoffActive}
                                    onDraftChange={setDraft}
                                    onSend={() => sendPreviewText(draft)}
                                    onQuickReply={sendPreviewText}
                                    onRequestHandoff={requestHandoff}
                                />
                            )}
                            {winTab === 'faq' && (
                                <FaqView
                                    config={config}
                                    expandedId={expandedFaq}
                                    search={faqSearch}
                                    onSearchChange={setFaqSearch}
                                    onToggle={id => setExpandedFaq(prev => (prev === id ? null : id))}
                                />
                            )}
                            {winTab === 'form' && (
                                <FormView
                                    config={config}
                                    submitted={formSubmitted}
                                    onSubmit={() => setFormSubmitted(true)}
                                    onReset={() => setFormSubmitted(false)}
                                />
                            )}

                            {/* Bottom navigation */}
                            <nav
                                className="grid grid-cols-4 border-t"
                                style={{ backgroundColor: 'var(--w-surface)', borderColor: 'var(--w-border)' }}
                                aria-label="Widget views"
                            >
                                {navItems.map(({ id, label, Icon }) => {
                                    const active = winTab === id;
                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            onClick={() => setWinTab(id)}
                                            className="flex flex-col items-center gap-0.5 py-xs text-2xs transition-colors"
                                            style={{
                                                color: active ? 'var(--w-accent)' : 'var(--w-muted)',
                                                fontWeight: active ? 600 : 400,
                                            }}
                                        >
                                            <Icon size={14} aria-hidden="true" />
                                            <span>{label}</span>
                                        </button>
                                    );
                                })}
                            </nav>
                        </div>
                    )}
                </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
                Interactive local preview. Click the launcher button, switch views, or send a test message.
            </p>
        </div>
    );
}
