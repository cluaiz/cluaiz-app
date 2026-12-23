import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, SelectableCard, ToggleSwitch } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { INITIAL_NOTIF_SIM, type NotifSimState } from './NotifBubble';
import { LauncherEditor } from './LauncherEditor';
import { WindowStudioEditor } from './WindowStudioEditor';
import type { WindowSubTabId } from './window/windowTypes';
import {
    LEAD_FIELD_OPTIONS,
    type LeadFieldKey,
    type WidgetStudioConfig,
} from './types';

export type StudioTab = 'install' | 'content' | 'launcher' | 'window' | 'behavior';

export function StudioEditor({
    tab,
    windowSubTab = 'theme',
    config,
    readOnly,
    saving,
    previewOpen = false,
    notifSim = INITIAL_NOTIF_SIM,
    notifPaused = false,
    onNotifHoverChange,
    onTriggerNow = () => {},
    onDismissPopup = () => {},
    onClearNotif = () => {},
    onPreviewOpenChange,
    onPreviewVisibleChange,
    onFocusPage,
    selectedBlockId = null,
    onSelectBlock,
    onPatch,
}: {
    tab: StudioTab;
    windowSubTab?: WindowSubTabId;
    config: WidgetStudioConfig;
    readOnly: boolean;
    saving: boolean;
    previewOpen?: boolean;
    notifSim?: NotifSimState;
    notifPaused?: boolean;
    onNotifHoverChange?: (hovered: boolean) => void;
    onTriggerNow?: () => void;
    onDismissPopup?: () => void;
    onClearNotif?: () => void;
    onPreviewOpenChange: (open: boolean) => void;
    onPreviewVisibleChange: (visible: boolean) => void;
    onFocusPage?: (pageId: string) => void;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string | null) => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const [newReply, setNewReply] = useState('');
    const [newFaqQ, setNewFaqQ] = useState('');
    const [newFaqA, setNewFaqA] = useState('');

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

    return (
        <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-lg pb-2xl">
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
                                        <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] p-md">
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
                        <LauncherEditor
                            config={config}
                            canEdit={canEdit}
                            notifSim={notifSim}
                            notifPaused={notifPaused}
                            onNotifHoverChange={onNotifHoverChange}
                            onTriggerNow={onTriggerNow}
                            onDismissPopup={onDismissPopup}
                            onClearNotif={onClearNotif}
                            onPatch={patch}
                        />
                    )}

                    {tab === 'window' && (
                        <WindowStudioEditor
                            subTab={windowSubTab}
                            config={config}
                            canEdit={canEdit}
                            previewOpen={previewOpen}
                            selectedBlockId={selectedBlockId}
                            onSelectBlock={onSelectBlock}
                            onPreviewOpenChange={onPreviewOpenChange}
                            onPreviewVisibleChange={onPreviewVisibleChange}
                            onFocusPage={onFocusPage}
                            onPatch={patch}
                        />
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
                        </>
                    )}
        </div>
    );
}
