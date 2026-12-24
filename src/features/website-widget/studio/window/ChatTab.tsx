import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowDownToLine,
    BarChart3,
    BookOpen,
    Brain,
    CalendarDays,
    Camera,
    Check,
    ChevronDown,
    Clock,
    Eye,
    FileInput,
    Heart,
    MessageSquare,
    MonitorUp,
    Paperclip,
    Search,
    ShieldCheck,
    ShoppingBag,
    Sparkles,
    Tag,
    Video,
    Volume2,
    Wrench,
    Zap,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox, ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetStudioConfig } from '../types';
import type { AttachmentCustomType, InlineCardKey, PreviewHighlightZone } from './windowTypes';

function CardTitleRow({
    icon: Icon,
    title,
    description,
    right,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    right?: React.ReactNode;
}) {
    return (
        <div className="flex items-start justify-between gap-md">
            <div className="flex min-w-0 items-start gap-sm">
                <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                    <Icon size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <h3 className="text-lg font-semibold leading-tight text-[var(--text-primary)]">{title}</h3>
                    <p className="mt-xs text-xs text-[var(--text-secondary)]">{description}</p>
                </div>
            </div>
            {right && <div className="shrink-0 pt-xs">{right}</div>}
        </div>
    );
}

function SettingRow({
    icon: Icon,
    label,
    hint,
    active,
    disabled,
    onToggle,
}: {
    icon: LucideIcon;
    label: string;
    hint: string;
    active: boolean;
    disabled: boolean;
    onToggle: () => void;
}) {
    return (
        <div className="flex items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md py-sm">
            <div className="flex min-w-0 items-center gap-sm">
                <span className="flex h-[var(--control-h-xs)] w-[var(--control-h-xs)] shrink-0 items-center justify-center rounded-sm bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                    <Icon size={14} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">{label}</div>
                    <div className="truncate text-xs text-[var(--text-muted)]">{hint}</div>
                </div>
            </div>
            <ToggleSwitch
                size="sm"
                active={active}
                disabled={disabled}
                aria-label={`Toggle ${label}`}
                onToggle={onToggle}
            />
        </div>
    );
}

const RICH_CARDS: Array<{
    key: InlineCardKey;
    icon: LucideIcon;
    title: string;
    desc: string;
}> = [
    { key: 'quickReplies', icon: Zap, title: 'Quick replies', desc: '1-tap suggested buttons under an AI answer.' },
    { key: 'leadForm', icon: FileInput, title: 'Lead form', desc: 'Collect name, email, or phone inside the thread.' },
    { key: 'booking', icon: CalendarDays, title: 'Booking slot', desc: 'Let visitors pick a demo or callback time.' },
    { key: 'product', icon: ShoppingBag, title: 'Product card', desc: 'Show item image, price, and link button.' },
    { key: 'offer', icon: Tag, title: 'Offer & promo', desc: 'Highlight a discount code or announcement.' },
    { key: 'poll', icon: BarChart3, title: 'Quick poll', desc: 'Run a 1-click feedback question in chat.' },
];

const FILE_TYPE_OPTIONS: Array<{ id: AttachmentCustomType; label: string; hint: string }> = [
    { id: 'images', label: 'Images', hint: 'PNG, JPG, WebP, GIF' },
    { id: 'pdf', label: 'PDF', hint: '.pdf files' },
    { id: 'documents', label: 'Documents', hint: 'DOCX, TXT, MD, CSV' },
    { id: 'audio', label: 'Audio', hint: 'MP3, WAV, M4A' },
    { id: 'video', label: 'Video', hint: 'MP4, WebM' },
];

export function ChatTab({
    config,
    canEdit,
    onPatch,
    onHighlight,
    onOpenChatPreview,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
    onHighlight?: (zone: PreviewHighlightZone, label: string, cardKey?: InlineCardKey) => void;
    onOpenChatPreview?: () => void;
}) {
    const [showTechnical, setShowTechnical] = useState(false);
    const w = config.window;
    const chat = w.rich.chat;
    const sampleOn = chat.showSamplePreview !== false;
    const welcomeOn = chat.showWelcomeMessage !== false;
    const welcomeMode = chat.welcomeMode ?? 'custom';
    const checkedTypes: AttachmentCustomType[] = chat.attachmentCustomTypes ?? ['images', 'pdf', 'documents'];
    const maxMb = chat.maxAttachmentMb ?? 10;
    const captureOn = Boolean(chat.allowScreenCapture);
    const captureShot = chat.captureScreenshot !== false;
    const captureRecord = Boolean(chat.captureRecord);
    const captureAudio = Boolean(chat.captureAudio);

    const ping = (zone: PreviewHighlightZone, label: string, cardKey?: InlineCardKey) => {
        onHighlight?.(zone, label, cardKey);
    };

    const toggleFileType = (id: AttachmentCustomType) => {
        onPatch(c => {
            const curr = c.window.rich.chat.attachmentCustomTypes ?? ['images', 'pdf', 'documents'];
            const next = curr.includes(id) ? curr.filter(x => x !== id) : [...curr, id];
            c.window.rich.chat.attachmentMode = 'custom';
            c.window.rich.chat.attachmentCustomTypes = next.length > 0 ? next : [id];
            return c;
        });
        ping('composer', 'Composer · File types');
    };

    return (
        <div className="flex flex-col gap-lg">
            {/* Live preview strip */}
            <div className="flex flex-wrap items-center justify-between gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm">
                <div className="flex min-w-0 items-center gap-sm">
                    <Eye size={14} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                    <span className="text-xs text-[var(--text-secondary)]">
                        {sampleOn
                            ? 'Live sample chat is ON — every change highlights and scrolls into view on the left.'
                            : 'Sample chat is hidden — showing your clean chat start only.'}
                    </span>
                </div>
                <div className="flex shrink-0 items-center gap-sm">
                    <span className="text-xs font-medium text-[var(--text-primary)]">Sample chat</span>
                    <ToggleSwitch
                        size="sm"
                        active={sampleOn}
                        disabled={!canEdit}
                        aria-label="Toggle sample chat preview"
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showSamplePreview = !sampleOn; return c; });
                            ping('messages', sampleOn ? 'Sample chat hidden' : 'Sample chat shown');
                        }}
                    />
                    {onOpenChatPreview && (
                        <Button variant="outline" size="sm" onClick={onOpenChatPreview}>
                            Focus chat
                        </Button>
                    )}
                </div>
            </div>

            {/* 1. Header & Welcome message */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={Search}
                    title="Header & welcome"
                    description="Single top bar and the opening greeting. Routing and handover live in the Behavior tab."
                />
                <SettingRow
                    icon={Search}
                    label="Search inside chat"
                    hint="Let visitors find messages inside their own thread"
                    active={chat.showSearch}
                    disabled={!canEdit}
                    onToggle={() => {
                        onPatch(c => { c.window.rich.chat.showSearch = !c.window.rich.chat.showSearch; return c; });
                        ping('header', 'Header · Search');
                    }}
                />
                <SettingRow
                    icon={MessageSquare}
                    label="Welcome message"
                    hint="Show a greeting when a visitor opens a new chat"
                    active={welcomeOn}
                    disabled={!canEdit}
                    onToggle={() => {
                        onPatch(c => { c.window.rich.chat.showWelcomeMessage = !welcomeOn; return c; });
                        ping('messages', welcomeOn ? 'Welcome hidden' : 'Welcome shown');
                    }}
                />
                {welcomeOn && (
                    <div className="flex flex-col gap-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-md">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Who writes the greeting?</span>
                            <Tabs
                                variant="segment"
                                size="sm"
                                fullWidth
                                value={welcomeMode}
                                onChange={val => {
                                    onPatch(c => { c.window.rich.chat.welcomeMode = val as 'ai' | 'custom'; return c; });
                                    ping('messages', val === 'ai' ? 'AI greeting' : 'Custom greeting');
                                }}
                                items={[
                                    { id: 'ai', label: 'AI decides' },
                                    { id: 'custom', label: 'Custom text' },
                                ]}
                            />
                        </div>
                        {welcomeMode === 'custom' ? (
                            <TextArea
                                label="Custom welcome message"
                                rows={2}
                                value={config.identity.greeting}
                                disabled={!canEdit}
                                placeholder="Hi! How can we help you today?"
                                onChange={e => {
                                    onPatch(c => { c.identity.greeting = e.target.value; return c; });
                                    ping('messages', 'Welcome message');
                                }}
                            />
                        ) : (
                            <p className="text-xs text-[var(--text-muted)]">
                                AI generates a natural greeting automatically from your linked project and visitor context.
                            </p>
                        )}
                    </div>
                )}
            </Card>

            {/* 2. Messages & answers */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={MessageSquare}
                    title="Messages & answers"
                    description="Choose what visitors see on each message bubble inside chat."
                />
                <div className="grid gap-sm md:grid-cols-2">
                    <SettingRow
                        icon={Clock}
                        label="Timestamps"
                        hint="Show time under each message"
                        active={chat.showTimestamps}
                        disabled={!canEdit}
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showTimestamps = !c.window.rich.chat.showTimestamps; return c; });
                            ping('messages', 'Messages · Timestamps');
                        }}
                    />
                    <SettingRow
                        icon={Heart}
                        label="Message reactions"
                        hint="Helpful / feedback buttons on replies"
                        active={chat.showReactions}
                        disabled={!canEdit}
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showReactions = !c.window.rich.chat.showReactions; return c; });
                            ping('messages', 'Messages · Reactions');
                        }}
                    />
                    <SettingRow
                        icon={Volume2}
                        label="Read aloud"
                        hint="Speaker button and audio player bar"
                        active={chat.showSpeaker}
                        disabled={!canEdit}
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showSpeaker = !c.window.rich.chat.showSpeaker; return c; });
                            ping('messages', 'Messages · Read aloud');
                        }}
                    />
                    <SettingRow
                        icon={BookOpen}
                        label="Sources & citations"
                        hint="Show FAQ or page links used by AI"
                        active={chat.showSources !== false}
                        disabled={!canEdit}
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showSources = c.window.rich.chat.showSources === false; return c; });
                            ping('messages', 'Messages · Sources');
                        }}
                    />
                    <SettingRow
                        icon={ArrowDownToLine}
                        label="Scroll-to-bottom button"
                        hint="Quick jump button on long threads"
                        active={chat.showScrollToBottom !== false}
                        disabled={!canEdit}
                        onToggle={() => {
                            onPatch(c => { c.window.rich.chat.showScrollToBottom = c.window.rich.chat.showScrollToBottom === false; return c; });
                            ping('messages', 'Messages · Scroll button');
                        }}
                    />
                </div>

                {/* Collapsible AI internals */}
                <div className="border-t border-[var(--border-color)] pt-md">
                    <button
                        type="button"
                        onClick={() => setShowTechnical(v => !v)}
                        className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                        <span>AI internals &amp; tool calling (usually off for visitors)</span>
                        <ChevronDown size={14} className={`transition-transform ${showTechnical ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {showTechnical && (
                        <div className="mt-sm grid gap-sm md:grid-cols-2">
                            <SettingRow
                                icon={Brain}
                                label="AI thinking card"
                                hint="Show collapsible reasoning step"
                                active={Boolean(chat.showThinking)}
                                disabled={!canEdit}
                                onToggle={() => {
                                    onPatch(c => { c.window.rich.chat.showThinking = !c.window.rich.chat.showThinking; return c; });
                                    ping('messages', 'Messages · AI thinking');
                                }}
                            />
                            <SettingRow
                                icon={Wrench}
                                label="Tool calling steps"
                                hint="Show tool lookup activity in replies"
                                active={Boolean(chat.showTools)}
                                disabled={!canEdit}
                                onToggle={() => {
                                    onPatch(c => { c.window.rich.chat.showTools = !c.window.rich.chat.showTools; return c; });
                                    ping('messages', 'Messages · Tool calls');
                                }}
                            />
                        </div>
                    )}
                </div>
            </Card>

            {/* 3. Composer & file attachments */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={Paperclip}
                    title="Composer & file attachments"
                    description="Check the exact file types visitors may upload and set the MB limit with the slider."
                />

                <Input
                    label="Input placeholder text"
                    labelPosition="stacked"
                    value={config.identity.placeholder}
                    disabled={!canEdit}
                    placeholder="Write a message..."
                    onChange={e => {
                        onPatch(c => { c.identity.placeholder = e.target.value; return c; });
                        ping('composer', 'Composer · Placeholder');
                    }}
                />

                <SettingRow
                    icon={Paperclip}
                    label="File attachments"
                    hint="Allow visitors to upload files in the message box"
                    active={w.allowAttachments}
                    disabled={!canEdit}
                    onToggle={() => {
                        onPatch(c => { c.window.allowAttachments = !c.window.allowAttachments; return c; });
                        ping('composer', 'Composer · Attachments');
                    }}
                />

                {w.allowAttachments && (
                    <div className="flex flex-col gap-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-md">
                        <div className="flex flex-col gap-sm">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Allowed file types (checked = supported)</span>
                            <div className="grid gap-sm sm:grid-cols-2 md:grid-cols-3">
                                {FILE_TYPE_OPTIONS.map(ft => {
                                    const checked = checkedTypes.includes(ft.id);
                                    return (
                                        <label
                                            key={ft.id}
                                            className={`flex cursor-pointer items-center gap-sm rounded-sm border px-sm py-sm transition-colors ${
                                                checked
                                                    ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)]'
                                                    : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                                            }`}
                                        >
                                            <Checkbox
                                                checked={checked}
                                                disabled={!canEdit}
                                                onChange={() => toggleFileType(ft.id)}
                                                aria-label={`Allow ${ft.label}`}
                                            />
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[var(--text-primary)]">{ft.label}</div>
                                                <div className="text-2xs text-[var(--text-muted)]">{ft.hint}</div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <ElasticSlider
                            label="Max file size"
                            min={1}
                            max={50}
                            step={1}
                            value={maxMb}
                            formatValue={v => `${v} MB`}
                            disabled={!canEdit}
                            ariaLabel="Max attachment size in MB"
                            onChange={v => {
                                onPatch(c => { c.window.rich.chat.maxAttachmentMb = v; return c; });
                                ping('composer', `Max size · ${v} MB`);
                            }}
                        />
                    </div>
                )}

                <Input
                    label="Privacy note under composer (optional)"
                    labelPosition="stacked"
                    value={chat.privacyNote ?? ''}
                    disabled={!canEdit}
                    placeholder="Chats may be reviewed to improve support."
                    onChange={e => {
                        onPatch(c => { c.window.rich.chat.privacyNote = e.target.value; return c; });
                        ping('composer', 'Privacy note');
                    }}
                />

                <div className="flex flex-wrap items-center gap-xs text-xs text-[var(--text-muted)]">
                    <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
                    <span>Blocked for visitors:</span>
                    {['Download / export', 'Model picker', 'Approvals', 'Effort', 'Private mode'].map(label => (
                        <Badge key={label} tone="neutral" size="sm">{label}</Badge>
                    ))}
                </div>
            </Card>

            {/* 4. Screen capture (ready for upcoming Screen Capture SDK) */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={MonitorUp}
                    title="Screen capture"
                    description="Let visitors send a screenshot or short screen recording when explaining an issue."
                    right={
                        <ToggleSwitch
                            size="sm"
                            active={captureOn}
                            disabled={!canEdit}
                            aria-label="Toggle screen capture"
                            onToggle={() => {
                                onPatch(c => { c.window.rich.chat.allowScreenCapture = !captureOn; return c; });
                                ping('composer', 'Composer · Screen capture');
                            }}
                        />
                    }
                />

                {captureOn && (
                    <div className="flex flex-col gap-md rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-md">
                        <div className="grid gap-sm sm:grid-cols-3">
                            <label
                                className={`flex cursor-pointer items-center gap-sm rounded-sm border px-sm py-sm transition-colors ${
                                    captureShot
                                        ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                                }`}
                            >
                                <Checkbox
                                    checked={captureShot}
                                    disabled={!canEdit}
                                    onChange={() => {
                                        onPatch(c => { c.window.rich.chat.captureScreenshot = !captureShot; return c; });
                                        ping('composer', 'Capture · Screenshot');
                                    }}
                                    aria-label="Allow screenshot capture"
                                />
                                <div className="min-w-0">
                                    <div className="flex items-center gap-xs text-xs font-semibold text-[var(--text-primary)]">
                                        <Camera size={12} aria-hidden="true" />
                                        <span>Screenshot</span>
                                    </div>
                                    <div className="text-2xs text-[var(--text-muted)]">Single image grab</div>
                                </div>
                            </label>

                            <label
                                className={`flex cursor-pointer items-center gap-sm rounded-sm border px-sm py-sm transition-colors ${
                                    captureRecord
                                        ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                                }`}
                            >
                                <Checkbox
                                    checked={captureRecord}
                                    disabled={!canEdit}
                                    onChange={() => {
                                        onPatch(c => { c.window.rich.chat.captureRecord = !captureRecord; return c; });
                                        ping('composer', 'Capture · Record video');
                                    }}
                                    aria-label="Allow screen recording"
                                />
                                <div className="min-w-0">
                                    <div className="flex items-center gap-xs text-xs font-semibold text-[var(--text-primary)]">
                                        <Video size={12} aria-hidden="true" />
                                        <span>Record</span>
                                    </div>
                                    <div className="text-2xs text-[var(--text-muted)]">Short video clip</div>
                                </div>
                            </label>

                            <label
                                className={`flex items-center gap-sm rounded-sm border px-sm py-sm transition-colors ${
                                    !captureRecord ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                                } ${
                                    captureAudio && captureRecord
                                        ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]'
                                }`}
                            >
                                <Checkbox
                                    checked={captureAudio && captureRecord}
                                    disabled={!canEdit || !captureRecord}
                                    onChange={() => {
                                        onPatch(c => { c.window.rich.chat.captureAudio = !captureAudio; return c; });
                                        ping('composer', 'Capture · Audio');
                                    }}
                                    aria-label="Include audio in screen recording"
                                />
                                <div className="min-w-0">
                                    <div className="flex items-center gap-xs text-xs font-semibold text-[var(--text-primary)]">
                                        <Volume2 size={12} aria-hidden="true" />
                                        <span>With audio</span>
                                    </div>
                                    <div className="text-2xs text-[var(--text-muted)]">Off = screen only</div>
                                </div>
                            </label>
                        </div>
                        <p className="text-2xs text-[var(--text-muted)]">
                            Saved in widget.json now. Live capture buttons activate automatically once the Screen Capture SDK lands.
                        </p>
                    </div>
                )}
            </Card>

            {/* 5. AI inline rich cards */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <CardTitleRow
                    icon={Sparkles}
                    title="AI inline rich cards"
                    description="Click any card to toggle it and see a live sample preview inside the chat window."
                />
                <div className="grid gap-sm md:grid-cols-2">
                    {RICH_CARDS.map(({ key, icon: Icon, title, desc }) => {
                        const on = chat.cards[key];
                        return (
                            <button
                                key={key}
                                type="button"
                                disabled={!canEdit}
                                aria-pressed={on}
                                onClick={() => {
                                    onPatch(c => { c.window.rich.chat.cards[key] = !c.window.rich.chat.cards[key]; return c; });
                                    ping('cards', `Preview · ${title}`, key);
                                }}
                                className={`flex cursor-pointer items-start gap-sm rounded-md border p-md text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    on
                                        ? 'border-[var(--border-strong)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-color)]'
                                }`}
                            >
                                <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                                        on
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                            : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                                    }`}
                                >
                                    <Icon size={15} aria-hidden="true" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-xs">
                                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{title}</span>
                                        {on && <Check size={14} className="shrink-0 text-[var(--accent-color)]" aria-hidden="true" />}
                                    </div>
                                    <p className="mt-xs text-xs text-[var(--text-secondary)]">{desc}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </Card>
        </div>
    );
}
