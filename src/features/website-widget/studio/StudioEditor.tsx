import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, SelectableCard, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { LAUNCHER_ICON_OPTIONS } from './WidgetIcons';
import {
    ACCENT_SWATCHES,
    LEAD_FIELD_OPTIONS,
    normalizeOrigin,
    type LeadFieldKey,
    type WidgetStudioConfig,
} from './types';

export type StudioTab = 'content' | 'launcher' | 'window' | 'behavior';

export function StudioEditor({
    config,
    dirty,
    readOnly,
    saving,
    initialTab = 'content',
    previewOpen,
    previewVisible,
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onPatch,
    onSave,
    onDiscard,
}: {
    config: WidgetStudioConfig;
    dirty: boolean;
    readOnly: boolean;
    saving: boolean;
    initialTab?: StudioTab;
    previewOpen: boolean;
    previewVisible: boolean;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
    onSave: () => void | Promise<void>;
    onDiscard: () => void;
}) {
    const [tab, setTab] = useState<StudioTab>(initialTab);
    const [newReply, setNewReply] = useState('');
    const [newFaqQ, setNewFaqQ] = useState('');
    const [newFaqA, setNewFaqA] = useState('');
    const [newOrigin, setNewOrigin] = useState('');
    const [originError, setOriginError] = useState('');

    const canEdit = !readOnly && !saving;
    const patch = onPatch;

    const toggleLeadField = (key: LeadFieldKey) => {
        patch(curr => {
            const exists = curr.content.leadFields.includes(key);
            curr.content.leadFields = exists
                ? curr.content.leadFields.filter(item => item !== key)
                : [...curr.content.leadFields, key];
            return curr;
        });
    };

    const addQuickReply = () => {
        const val = newReply.trim();
        if (!val) return;
        patch(curr => {
            curr.content.quickReplies = [...curr.content.quickReplies, val].slice(0, 8);
            return curr;
        });
        setNewReply('');
    };

    const addFaq = () => {
        const q = newFaqQ.trim();
        const a = newFaqA.trim();
        if (!q || !a) return;
        patch(curr => {
            curr.content.faqs = [...curr.content.faqs, { id: `faq-${Date.now()}`, question: q, answer: a }];
            return curr;
        });
        setNewFaqQ('');
        setNewFaqA('');
    };

    const addOrigin = () => {
        const normalized = normalizeOrigin(newOrigin);
        if (!normalized) {
            setOriginError('Enter a valid URL like https://example.com');
            return;
        }
        setOriginError('');
        patch(curr => {
            if (!curr.behavior.allowedOrigins.includes(normalized)) {
                curr.behavior.allowedOrigins = [...curr.behavior.allowedOrigins, normalized];
            }
            return curr;
        });
        setNewOrigin('');
    };

    const saveChanges = async () => {
        if (!dirty) return;
        await onSave();
    };

    const cornerText = `${config.launcher.vertical === 'top' ? 'Top' : 'Bottom'} ${config.launcher.horizontal} · ${config.launcher.offsetX}px, ${config.launcher.offsetY}px`;

    return (
        <div className="flex flex-col gap-lg pb-24">
            <div className="flex flex-wrap items-center justify-between gap-md">
                <Tabs
                    variant="underline"
                    value={tab}
                    onChange={val => setTab(val as StudioTab)}
                    aria-label="Widget studio sections"
                    items={[
                        { id: 'content', label: 'Identity & content', icon: Icons.MessageSquare },
                        { id: 'launcher', label: 'Launcher', icon: Icons.Zap },
                        { id: 'window', label: 'Chat window', icon: Icons.Palette },
                        { id: 'behavior', label: 'Behavior & domains', icon: Icons.ShieldCheck },
                    ]}
                />
                <div className="flex flex-wrap items-center gap-sm">
                    <Badge tone="neutral" size="sm">{cornerText}</Badge>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onPreviewVisibleChange(!previewVisible)}
                    >
                        {previewVisible ? 'Hide preview' : 'Show preview'}
                    </Button>
                    {previewVisible && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onPreviewOpenChange(!previewOpen)}
                        >
                            {previewOpen ? 'Minimize widget' : 'Open chat window'}
                        </Button>
                    )}
                    {dirty ? (
                        <>
                            <Badge tone="warning" size="sm">Unsaved</Badge>
                            <Button variant="ghost" size="sm" disabled={saving} onClick={onDiscard}>
                                Discard
                            </Button>
                            <Button size="sm" disabled={saving} onClick={() => void saveChanges()}>
                                Save changes
                            </Button>
                        </>
                    ) : readOnly ? (
                        <Badge tone="neutral" size="sm">Read-only</Badge>
                    ) : null}
                </div>
            </div>

            <div className="flex min-w-0 max-w-4xl flex-col gap-lg">
                    {tab === 'content' && (
                        <>
                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Assistant identity</CardTitle>
                                    <CardDescription>What visitors see at the top of the chat window.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="grid gap-md sm:grid-cols-2">
                                        <Input
                                            label="Display name"
                                            labelPosition="stacked"
                                            value={config.identity.name}
                                            disabled={!canEdit}
                                            onChange={e => patch(c => { c.identity.name = e.target.value; return c; })}
                                        />
                                        <Input
                                            label="Subtitle"
                                            labelPosition="stacked"
                                            value={config.identity.subtitle}
                                            disabled={!canEdit}
                                            onChange={e => patch(c => { c.identity.subtitle = e.target.value; return c; })}
                                        />
                                    </div>
                                    <TextArea
                                        label="Welcome greeting"
                                        labelPosition="stacked"
                                        rows={2}
                                        value={config.identity.greeting}
                                        disabled={!canEdit}
                                        onChange={e => patch(c => { c.identity.greeting = e.target.value; return c; })}
                                    />
                                    <div className="grid gap-md sm:grid-cols-2">
                                        <Input
                                            label="Input placeholder"
                                            labelPosition="stacked"
                                            value={config.identity.placeholder}
                                            disabled={!canEdit}
                                            onChange={e => patch(c => { c.identity.placeholder = e.target.value; return c; })}
                                        />
                                        <Input
                                            label="Offline message"
                                            labelPosition="stacked"
                                            value={config.identity.offlineMessage}
                                            disabled={!canEdit}
                                            onChange={e => patch(c => { c.identity.offlineMessage = e.target.value; return c; })}
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Quick replies</CardTitle>
                                    <CardDescription>One-tap starter buttons shown on Home and new chats (up to 8).</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="flex flex-wrap gap-xs">
                                        {config.content.quickReplies.map((reply, idx) => (
                                            <Tag
                                                key={`${reply}-${idx}`}
                                                onRemove={canEdit ? () => patch(c => {
                                                    c.content.quickReplies = c.content.quickReplies.filter((_, i) => i !== idx);
                                                    return c;
                                                }) : undefined}
                                            >
                                                {reply}
                                            </Tag>
                                        ))}
                                        {config.content.quickReplies.length === 0 && (
                                            <span className="text-xs text-[var(--text-muted)]">No quick replies yet.</span>
                                        )}
                                    </div>
                                    {canEdit && (
                                        <div className="flex gap-sm">
                                            <div className="flex-1">
                                                <Input
                                                    sizeVariant="sm"
                                                    value={newReply}
                                                    onChange={e => setNewReply(e.target.value)}
                                                    placeholder="Add a quick reply…"
                                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addQuickReply(); } }}
                                                />
                                            </div>
                                            <Button variant="outline" size="sm" onClick={addQuickReply} disabled={!newReply.trim()}>
                                                Add
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>FAQs</CardTitle>
                                    <CardDescription>Shown in the FAQ tab and matched in the live preview.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    {config.content.faqs.map(faq => (
                                        <div
                                            key={faq.id}
                                            className="flex items-start justify-between gap-md rounded-lg bg-[var(--bg-primary)] p-md"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-medium text-[var(--text-primary)]">{faq.question}</div>
                                                <div className="mt-xs text-xs text-[var(--text-secondary)]">{faq.answer}</div>
                                            </div>
                                            {canEdit && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label={`Remove ${faq.question}`}
                                                    onClick={() => patch(c => {
                                                        c.content.faqs = c.content.faqs.filter(item => item.id !== faq.id);
                                                        return c;
                                                    })}
                                                >
                                                    <Icons.Trash2 size={14} aria-hidden="true" />
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                    {canEdit && (
                                        <div className="flex flex-col gap-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                                            <Input
                                                sizeVariant="sm"
                                                value={newFaqQ}
                                                onChange={e => setNewFaqQ(e.target.value)}
                                                placeholder="Question"
                                            />
                                            <TextArea
                                                sizeVariant="sm"
                                                rows={2}
                                                value={newFaqA}
                                                onChange={e => setNewFaqA(e.target.value)}
                                                placeholder="Answer"
                                            />
                                            <div className="flex justify-end">
                                                <Button variant="outline" size="sm" onClick={addFaq} disabled={!newFaqQ.trim() || !newFaqA.trim()}>
                                                    Add FAQ
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Lead form fields</CardTitle>
                                    <CardDescription>Choose which fields visitors see in the Form tab and offline fallback.</CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-sm sm:grid-cols-2">
                                    {LEAD_FIELD_OPTIONS.map(opt => (
                                        <div key={opt.key} className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                                            <span className="text-sm text-[var(--text-primary)]">{opt.label}</span>
                                            <ToggleSwitch
                                                size="sm"
                                                active={config.content.leadFields.includes(opt.key)}
                                                disabled={!canEdit}
                                                aria-label={`Toggle ${opt.label}`}
                                                onToggle={() => toggleLeadField(opt.key)}
                                            />
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        </>
                    )}

                    {tab === 'launcher' && (
                        <>
                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Icon & shape</CardTitle>
                                    <CardDescription>Customize the floating button visitors click to open the chat window.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-lg">
                                    <div className="grid grid-cols-2 gap-sm sm:grid-cols-3">
                                        {LAUNCHER_ICON_OPTIONS.map(({ id, label, Icon }) => (
                                            <SelectableCard
                                                key={id}
                                                selected={config.launcher.icon === id}
                                                title={label}
                                                icon={<Icon size={16} aria-hidden="true" />}
                                                disabled={!canEdit}
                                                onClick={() => patch(c => { c.launcher.icon = id; return c; })}
                                            />
                                        ))}
                                    </div>
                                    <div className="grid gap-md sm:grid-cols-2">
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Button shape</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.launcher.shape}
                                                onChange={val => patch(c => { c.launcher.shape = val as WidgetStudioConfig['launcher']['shape']; return c; })}
                                                items={[
                                                    { id: 'circle', label: 'Circle' },
                                                    { id: 'rounded', label: 'Rounded' },
                                                    { id: 'pill', label: 'Pill' },
                                                ]}
                                            />
                                        </div>
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Size</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.launcher.size}
                                                onChange={val => patch(c => { c.launcher.size = val as WidgetStudioConfig['launcher']['size']; return c; })}
                                                items={[
                                                    { id: 'sm', label: 'Small' },
                                                    { id: 'md', label: 'Medium' },
                                                    { id: 'lg', label: 'Large' },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                    {config.launcher.shape === 'pill' && (
                                        <Input
                                            label="Pill label text"
                                            labelPosition="stacked"
                                            value={config.launcher.label}
                                            disabled={!canEdit}
                                            onChange={e => patch(c => { c.launcher.label = e.target.value; return c; })}
                                        />
                                    )}
                                    <div className="grid gap-sm sm:grid-cols-2">
                                        <div className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                                            <span className="text-sm text-[var(--text-primary)]">Greeting teaser bubble</span>
                                            <ToggleSwitch
                                                size="sm"
                                                active={config.launcher.showTeaser}
                                                disabled={!canEdit}
                                                aria-label="Toggle teaser bubble"
                                                onToggle={() => patch(c => { c.launcher.showTeaser = !c.launcher.showTeaser; return c; })}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                                            <span className="text-sm text-[var(--text-primary)]">Unread count badge</span>
                                            <ToggleSwitch
                                                size="sm"
                                                active={config.launcher.showUnreadBadge}
                                                disabled={!canEdit}
                                                aria-label="Toggle unread badge"
                                                onToggle={() => patch(c => { c.launcher.showUnreadBadge = !c.launcher.showUnreadBadge; return c; })}
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Screen position</CardTitle>
                                    <CardDescription>Corner placement and distance from viewport edges.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="grid grid-cols-2 gap-sm">
                                        {([
                                            { h: 'left', v: 'top', label: 'Top left' },
                                            { h: 'right', v: 'top', label: 'Top right' },
                                            { h: 'left', v: 'bottom', label: 'Bottom left' },
                                            { h: 'right', v: 'bottom', label: 'Bottom right' },
                                        ] as const).map(opt => (
                                            <SelectableCard
                                                key={`${opt.v}-${opt.h}`}
                                                selected={config.launcher.horizontal === opt.h && config.launcher.vertical === opt.v}
                                                title={opt.label}
                                                disabled={!canEdit}
                                                onClick={() => patch(c => {
                                                    c.launcher.horizontal = opt.h;
                                                    c.launcher.vertical = opt.v;
                                                    return c;
                                                })}
                                            />
                                        ))}
                                    </div>
                                    <ElasticSlider
                                        label="Horizontal offset"
                                        min={8}
                                        max={64}
                                        value={config.launcher.offsetX}
                                        formatValue={v => `${v}px`}
                                        disabled={!canEdit}
                                        onChange={v => patch(c => { c.launcher.offsetX = v; return c; })}
                                    />
                                    <ElasticSlider
                                        label="Vertical offset"
                                        min={8}
                                        max={64}
                                        value={config.launcher.offsetY}
                                        formatValue={v => `${v}px`}
                                        disabled={!canEdit}
                                        onChange={v => patch(c => { c.launcher.offsetY = v; return c; })}
                                    />
                                </CardContent>
                            </Card>
                        </>
                    )}

                    {tab === 'window' && (
                        <>
                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Widget layout mode</CardTitle>
                                    <CardDescription>Choose a floating popup anchored to any corner, or a bottom footer sheet like a mobile app. Drag the live widget anywhere in this studio.</CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-sm sm:grid-cols-2">
                                    <SelectableCard
                                        selected={config.window.layout === 'floating'}
                                        title="Classic popup"
                                        description="Floating chat window snapped to a screen corner (top or bottom)."
                                        icon={<Icons.Maximize2 size={16} aria-hidden="true" />}
                                        disabled={!canEdit}
                                        onClick={() => {
                                            patch(c => { c.window.layout = 'floating'; return c; });
                                            onPreviewVisibleChange(true);
                                            onPreviewOpenChange(true);
                                        }}
                                    />
                                    <SelectableCard
                                        selected={config.window.layout === 'footer'}
                                        title="Footer / Mobile app"
                                        description="Bottom-docked sheet with drag handle and mobile tab bar."
                                        icon={<Icons.Smartphone size={16} aria-hidden="true" />}
                                        disabled={!canEdit}
                                        onClick={() => {
                                            patch(c => { c.window.layout = 'footer'; return c; });
                                            onPreviewVisibleChange(true);
                                            onPreviewOpenChange(true);
                                        }}
                                    />
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Theme & brand accent</CardTitle>
                                    <CardDescription>Match the App theme automatically or pick a brand accent for visitors.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-lg">
                                    <div className="grid gap-md sm:grid-cols-2">
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Window theme</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.window.theme}
                                                onChange={val => patch(c => { c.window.theme = val as WidgetStudioConfig['window']['theme']; return c; })}
                                                items={[
                                                    { id: 'auto', label: 'Match app' },
                                                    { id: 'light', label: 'Light' },
                                                    { id: 'dark', label: 'Dark' },
                                                ]}
                                            />
                                        </div>
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Accent color</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.window.accentMode}
                                                onChange={val => patch(c => { c.window.accentMode = val as WidgetStudioConfig['window']['accentMode']; return c; })}
                                                items={[
                                                    { id: 'theme', label: 'App accent' },
                                                    { id: 'custom', label: 'Custom' },
                                                ]}
                                            />
                                        </div>
                                    </div>
                                    {config.window.accentMode === 'custom' && (
                                        <div className="flex flex-wrap items-center gap-sm">
                                            {ACCENT_SWATCHES.map(hex => (
                                                <button
                                                    key={hex}
                                                    type="button"
                                                    disabled={!canEdit}
                                                    onClick={() => patch(c => { c.window.customAccent = hex; return c; })}
                                                    className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-105 ${
                                                        config.window.customAccent.toLowerCase() === hex.toLowerCase()
                                                            ? 'border-[var(--text-primary)]'
                                                            : 'border-transparent'
                                                    }`}
                                                    style={{ backgroundColor: hex }}
                                                    aria-label={`Select accent ${hex}`}
                                                />
                                            ))}
                                            <input
                                                type="color"
                                                value={config.window.customAccent}
                                                disabled={!canEdit}
                                                onChange={e => patch(c => { c.window.customAccent = e.target.value; return c; })}
                                                aria-label="Custom accent color picker"
                                                className="h-8 w-10 cursor-pointer rounded-md border border-[var(--border-color)] bg-transparent p-0.5"
                                            />
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Layout & controls</CardTitle>
                                    <CardDescription>Header look, starting screen, size, and visitor actions.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="grid gap-md sm:grid-cols-3">
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Header style</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.window.headerStyle}
                                                onChange={val => patch(c => { c.window.headerStyle = val as WidgetStudioConfig['window']['headerStyle']; return c; })}
                                                items={[
                                                    { id: 'solid', label: 'Solid' },
                                                    { id: 'minimal', label: 'Minimal' },
                                                ]}
                                            />
                                        </div>
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Start view</span>
                                            <Tabs
                                                variant="segment"
                                                size="sm"
                                                value={config.window.startView}
                                                onChange={val => patch(c => { c.window.startView = val as WidgetStudioConfig['window']['startView']; return c; })}
                                                items={[
                                                    { id: 'home', label: 'Home' },
                                                    { id: 'chat', label: 'Chat' },
                                                ]}
                                            />
                                        </div>
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-sm font-medium text-[var(--text-secondary)]">Window size</span>
                                            <Dropdown
                                                size="sm"
                                                disabled={!canEdit}
                                                value={config.window.size}
                                                options={[
                                                    { value: 'compact', label: 'Compact' },
                                                    { value: 'standard', label: 'Standard' },
                                                    { value: 'tall', label: 'Tall' },
                                                ]}
                                                onChange={val => patch(c => { c.window.size = val as WidgetStudioConfig['window']['size']; return c; })}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid gap-sm sm:grid-cols-2">
                                        <div className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                                            <span className="text-sm text-[var(--text-primary)]">Allow file attachments</span>
                                            <ToggleSwitch
                                                size="sm"
                                                active={config.window.allowAttachments}
                                                disabled={!canEdit}
                                                aria-label="Toggle attachments"
                                                onToggle={() => patch(c => { c.window.allowAttachments = !c.window.allowAttachments; return c; })}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                                            <span className="text-sm text-[var(--text-primary)]">Show “Talk to a human”</span>
                                            <ToggleSwitch
                                                size="sm"
                                                active={config.window.allowHumanHandoff}
                                                disabled={!canEdit}
                                                aria-label="Toggle human handover button"
                                                onToggle={() => patch(c => { c.window.allowHumanHandoff = !c.window.allowHumanHandoff; return c; })}
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </>
                    )}

                    {tab === 'behavior' && (
                        <>
                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Operating mode & handover</CardTitle>
                                    <CardDescription>Control how chats route between AI and your team in the Inbox.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="grid gap-sm sm:grid-cols-3">
                                        {([
                                            { id: 'ai-and-human', title: 'AI + Human', desc: 'AI answers first, team takes over anytime.' },
                                            { id: 'ai-only', title: 'AI only', desc: 'Automated replies from your linked project.' },
                                            { id: 'human-only', title: 'Human only', desc: 'Every chat enters the Inbox queue.' },
                                        ] as const).map(opt => (
                                            <SelectableCard
                                                key={opt.id}
                                                selected={config.behavior.mode === opt.id}
                                                title={opt.title}
                                                description={opt.desc}
                                                disabled={!canEdit}
                                                onClick={() => patch(c => { c.behavior.mode = opt.id; return c; })}
                                            />
                                        ))}
                                    </div>
                                    <ElasticSlider
                                        label="Handoff offline timeout"
                                        min={15}
                                        max={300}
                                        step={15}
                                        value={config.behavior.handoffTimeoutSecs}
                                        formatValue={v => `${v}s`}
                                        disabled={!canEdit}
                                        onChange={v => patch(c => { c.behavior.handoffTimeoutSecs = v; return c; })}
                                    />
                                    <ElasticSlider
                                        label="Return to AI after idle"
                                        min={1}
                                        max={72}
                                        step={1}
                                        value={config.behavior.aiReturnHours}
                                        formatValue={v => `${v}h`}
                                        disabled={!canEdit}
                                        onChange={v => patch(c => { c.behavior.aiReturnHours = v; return c; })}
                                    />
                                </CardContent>
                            </Card>

                            <Card padding="md">
                                <CardHeader>
                                    <CardTitle>Allowed website domains</CardTitle>
                                    <CardDescription>Only these origins may load this widget configuration.</CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-md">
                                    <div className="flex flex-wrap gap-xs">
                                        {config.behavior.allowedOrigins.map(origin => (
                                            <Tag
                                                key={origin}
                                                onRemove={canEdit ? () => patch(c => {
                                                    c.behavior.allowedOrigins = c.behavior.allowedOrigins.filter(item => item !== origin);
                                                    return c;
                                                }) : undefined}
                                            >
                                                {origin}
                                            </Tag>
                                        ))}
                                        {config.behavior.allowedOrigins.length === 0 && (
                                            <span className="text-xs text-[var(--text-muted)]">No domains added yet.</span>
                                        )}
                                    </div>
                                    {canEdit && (
                                        <div className="flex gap-sm">
                                            <div className="flex-1">
                                                <Input
                                                    sizeVariant="sm"
                                                    value={newOrigin}
                                                    error={originError || undefined}
                                                    onChange={e => { setNewOrigin(e.target.value); setOriginError(''); }}
                                                    placeholder="https://your-site.com"
                                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOrigin(); } }}
                                                />
                                            </div>
                                            <Button variant="outline" size="sm" onClick={addOrigin} disabled={!newOrigin.trim()}>
                                                Add domain
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </>
                    )}
            </div>
        </div>
    );
}
