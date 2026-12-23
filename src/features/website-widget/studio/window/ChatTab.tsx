import { MessageSquare, Phone, UserRoundCheck } from 'lucide-react';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetMode, WidgetStudioConfig } from '../types';
import type { WindowHandoffPlacement, WindowOfflineAction, WindowVoiceMode, WindowVoicePlacement } from './windowTypes';

export function ChatTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const w = config.window;
    const chat = w.rich.chat;

    return (
        <div className="flex flex-col gap-lg">
            {/* 1. SDK ChatWindow built-in features */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <MessageSquare style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">ChatWindow features & inline cards</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Directly drives the shared SDK ChatWindow props and interactive AI cards.
                        </p>
                    </div>
                </div>

                <div className="grid gap-md md:grid-cols-2">
                    {[
                        { label: 'File attachments', active: w.allowAttachments, toggle: () => onPatch(c => { c.window.allowAttachments = !c.window.allowAttachments; return c; }) },
                        { label: 'Message reactions', active: chat.showReactions, toggle: () => onPatch(c => { c.window.rich.chat.showReactions = !c.window.rich.chat.showReactions; return c; }) },
                        { label: 'Read aloud (audio deck)', active: chat.showSpeaker, toggle: () => onPatch(c => { c.window.rich.chat.showSpeaker = !c.window.rich.chat.showSpeaker; return c; }) },
                        { label: 'Search inside chat', active: chat.showSearch, toggle: () => onPatch(c => { c.window.rich.chat.showSearch = !c.window.rich.chat.showSearch; return c; }) },
                        { label: 'Export chat (MD / JSON)', active: chat.showExport, toggle: () => onPatch(c => { c.window.rich.chat.showExport = !c.window.rich.chat.showExport; return c; }) },
                        { label: 'Message timestamps', active: chat.showTimestamps, toggle: () => onPatch(c => { c.window.rich.chat.showTimestamps = !c.window.rich.chat.showTimestamps; return c; }) },
                    ].map(({ label, active, toggle }) => (
                        <div key={label} className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md">
                            <span className="text-xs font-medium text-[var(--text-primary)]">{label}</span>
                            <ToggleSwitch size="sm" active={active} disabled={!canEdit} aria-label={`Toggle ${label}`} onToggle={toggle} />
                        </div>
                    ))}
                </div>

                <div>
                    <span className="mb-xs block text-xs font-medium text-[var(--text-secondary)]">Allowed inline rich cards</span>
                    <div className="grid gap-md md:grid-cols-3">
                        {([
                            ['leadForm', 'Lead form card'],
                            ['quickReplies', 'Quick replies'],
                            ['offer', 'Offer / promo card'],
                            ['booking', 'Booking / slot card'],
                            ['product', 'Product card'],
                            ['poll', 'Poll card'],
                        ] as const).map(([key, label]) => (
                            <div key={key} className="flex h-[var(--control-h-md)] items-center justify-between gap-sm rounded-md bg-[var(--bg-primary)] px-md">
                                <span className="truncate text-xs font-medium text-[var(--text-primary)]">{label}</span>
                                <ToggleSwitch
                                    size="sm"
                                    active={chat.cards[key]}
                                    disabled={!canEdit}
                                    aria-label={`Toggle ${label}`}
                                    onToggle={() => onPatch(c => { c.window.rich.chat.cards[key] = !c.window.rich.chat.cards[key]; return c; })}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </Card>

            {/* 2. Human handover */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <UserRoundCheck style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Human handover</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Control when and how visitors escalate from AI to your team Inbox.
                            </p>
                        </div>
                    </div>
                    <ToggleSwitch
                        size="sm"
                        active={w.allowHumanHandoff}
                        disabled={!canEdit}
                        aria-label="Toggle human handover"
                        onToggle={() => onPatch(c => { c.window.allowHumanHandoff = !c.window.allowHumanHandoff; return c; })}
                    />
                </div>

                {w.allowHumanHandoff && (
                    <div className="grid gap-lg md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Routing mode</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={config.behavior.mode}
                                onChange={val => onPatch(c => { c.behavior.mode = val as WidgetMode; return c; })}
                                items={[
                                    { id: 'ai-and-human', label: 'AI + Human' },
                                    { id: 'ai-only', label: 'AI only' },
                                    { id: 'human-only', label: 'Human only' },
                                ]}
                            />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Button placement</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={chat.handoffPlacement}
                                onChange={val => onPatch(c => { c.window.rich.chat.handoffPlacement = val as WindowHandoffPlacement; return c; })}
                                items={[
                                    { id: 'header', label: 'Header' },
                                    { id: 'composer', label: 'Composer' },
                                    { id: 'on-request', label: 'On request' },
                                ]}
                            />
                        </div>
                        <Input
                            label="Waiting banner text"
                            labelPosition="stacked"
                            value={chat.handoffWaitText}
                            disabled={!canEdit}
                            onChange={e => onPatch(c => { c.window.rich.chat.handoffWaitText = e.target.value; return c; })}
                        />
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">When team is offline</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={chat.offlineAction}
                                onChange={val => onPatch(c => { c.window.rich.chat.offlineAction = val as WindowOfflineAction; return c; })}
                                items={[
                                    { id: 'form', label: 'Show lead form' },
                                    { id: 'message', label: 'Offline message' },
                                ]}
                            />
                        </div>
                    </div>
                )}
            </Card>

            {/* 3. Voice calling */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Phone style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Voice calling</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Let visitors start a live voice call directly from the chat window.
                            </p>
                        </div>
                    </div>
                    <ToggleSwitch
                        size="sm"
                        active={w.allowVoiceCall}
                        disabled={!canEdit}
                        aria-label="Toggle voice calling"
                        onToggle={() => onPatch(c => { c.window.allowVoiceCall = !c.window.allowVoiceCall; return c; })}
                    />
                </div>

                {w.allowVoiceCall && (
                    <div className="grid gap-lg md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Call button placement</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={chat.voicePlacement}
                                onChange={val => onPatch(c => { c.window.rich.chat.voicePlacement = val as WindowVoicePlacement; return c; })}
                                items={[
                                    { id: 'header', label: 'Header' },
                                    { id: 'composer', label: 'Composer' },
                                ]}
                            />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Voice mode</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={chat.voiceMode}
                                onChange={val => onPatch(c => { c.window.rich.chat.voiceMode = val as WindowVoiceMode; return c; })}
                                items={[
                                    { id: 'browser', label: 'Browser mic' },
                                    { id: 'live', label: 'Live voice' },
                                ]}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Input
                                label="Call caption text"
                                labelPosition="stacked"
                                value={chat.voiceCaption}
                                disabled={!canEdit}
                                onChange={e => onPatch(c => { c.window.rich.chat.voiceCaption = e.target.value; return c; })}
                            />
                        </div>
                    </div>
                )}
            </Card>
        </div>
    );
}
