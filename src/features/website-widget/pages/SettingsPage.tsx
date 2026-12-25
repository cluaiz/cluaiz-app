import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dialog } from '@cluaiz/ui/overlay';
import type { LauncherSoundPreset, WidgetStudioConfig } from '../studio/types';
import { InstallPage } from './InstallPage';
import {
    SETTINGS_SECTIONS,
    runVisitorDelete,
    runVisitorExport,
    type SettingsSectionId,
} from './settingsLogic';

const SOUND_PRESETS: readonly LauncherSoundPreset[] = [
    'none',
    'chime',
    'ripple',
    'pop',
    'bell',
    'pulse',
    'sparkle',
    'note',
    'whisper',
];

export function SettingsPage({
    orgId,
    orgName,
    orgRole,
    scriptUrl,
    engineBaseUrl,
    studioConfig,
    readOnly,
    onSaveScriptUrl,
    onSaveOrigins,
    onManageOrg,
    onPatch,
    onExportVisitor,
    onDeleteVisitor,
}: {
    orgId: string;
    orgName: string;
    orgRole: string;
    scriptUrl: string;
    engineBaseUrl: string;
    studioConfig: WidgetStudioConfig;
    readOnly: boolean;
    onSaveScriptUrl: (url: string) => void;
    onSaveOrigins: (origins: string[]) => void;
    onManageOrg: () => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
    onExportVisitor?: (visitorId: string) => Promise<Record<string, unknown> | null>;
    onDeleteVisitor?: (visitorId: string) => Promise<boolean>;
}) {
    const [section, setSection] = useState<SettingsSectionId>('install');
    const [visitorId, setVisitorId] = useState('');
    const [privacyBusy, setPrivacyBusy] = useState(false);
    const [privacyError, setPrivacyError] = useState('');
    const [privacyMessage, setPrivacyMessage] = useState('');
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

    const exportConnected = Boolean(onExportVisitor);
    const deleteConnected = Boolean(onDeleteVisitor);

    const handleExport = async () => {
        setPrivacyBusy(true);
        setPrivacyError('');
        setPrivacyMessage('');
        const result = await runVisitorExport({ visitorId, readOnly, onExportVisitor });
        setPrivacyBusy(false);
        if (!result.ok) {
            setPrivacyError(result.error);
            return;
        }
        if (result.data === null) {
            setPrivacyMessage('No stored data was found for that visitor ID.');
            return;
        }
        const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `visitor-${visitorId.trim()}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setPrivacyMessage(`Exported visitor data for ${visitorId.trim()}.`);
    };

    const handleDelete = async () => {
        setConfirmDeleteOpen(false);
        setPrivacyBusy(true);
        setPrivacyError('');
        setPrivacyMessage('');
        const result = await runVisitorDelete({ visitorId, readOnly, onDeleteVisitor });
        setPrivacyBusy(false);
        if (!result.ok) {
            setPrivacyError(result.error);
            return;
        }
        setPrivacyMessage(
            result.data
                ? `Deleted stored data for ${visitorId.trim()}.`
                : 'No stored data was found to delete for that visitor ID.',
        );
    };

    return (
        <div className="flex min-w-0 flex-col gap-lg pb-2xl">
            <div className="overflow-x-auto border-b border-[var(--border-color)]">
                <Tabs
                    variant="underline"
                    size="md"
                    value={section}
                    onChange={val => setSection(val as SettingsSectionId)}
                    aria-label="Widget settings sections"
                    className="border-b-0"
                    items={[...SETTINGS_SECTIONS]}
                />
            </div>

            {section === 'install' && (
                <InstallPage
                    widgetId={null}
                    saved={false}
                    serverAddress={scriptUrl || engineBaseUrl}
                    studioConfig={studioConfig}
                    readOnly={readOnly}
                    onSaveServerAddress={onSaveScriptUrl}
                    onSaveOrigins={onSaveOrigins}
                />
            )}

            {section === 'team' && (
                <Card padding="md">
                    <CardHeader
                        actions={
                            <Badge tone={readOnly ? 'neutral' : 'success'} size="sm">
                                {orgRole || 'member'}
                            </Badge>
                        }
                    >
                        <CardTitle>Team</CardTitle>
                        <CardDescription>
                            Operators who can claim chats, reply, and manage leads come from your Cluaiz organization.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        <div className="flex flex-wrap items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                            <div className="min-w-0">
                                <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                                    {orgName || 'Current organization'}
                                </div>
                                <div className="truncate text-xs text-[var(--text-secondary)]">
                                    Organization ID: {orgId}
                                </div>
                            </div>
                            <Button variant="outline" size="sm" onClick={onManageOrg}>
                                <Lucide.ExternalLink size={14} aria-hidden="true" /> Manage organization
                            </Button>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {readOnly
                                ? 'Your role is read-only. Ask an organization admin if you need permission to edit widget settings or reply to visitors.'
                                : 'Invite or remove teammates in Profile -> Organizations. Only the person who claims a chat can send replies.'}
                        </p>
                    </CardContent>
                </Card>
            )}

            {section === 'notifications' && (
                <Card padding="md">
                    <CardHeader>
                        <CardTitle>Notifications</CardTitle>
                        <CardDescription>
                            Visitor popup alerts saved in <code>widget.json</code>, plus operator alert status.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        <div className="flex items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                            <div className="min-w-0">
                                <div className="text-sm font-medium text-[var(--text-primary)]">Proactive teaser popup</div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                    Show a short message bubble above the launcher on your website.
                                </div>
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={studioConfig.launcher.showTeaser}
                                disabled={readOnly}
                                aria-label="Toggle proactive teaser popup"
                                onToggle={() =>
                                    onPatch(curr => {
                                        curr.launcher.showTeaser = !curr.launcher.showTeaser;
                                        return curr;
                                    })
                                }
                            />
                        </div>

                        <div className="flex items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                            <div className="min-w-0">
                                <div className="text-sm font-medium text-[var(--text-primary)]">Unread badge</div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                    Show a counter dot on the launcher when a message is waiting.
                                </div>
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={studioConfig.launcher.showUnreadBadge}
                                disabled={readOnly}
                                aria-label="Toggle unread badge"
                                onToggle={() =>
                                    onPatch(curr => {
                                        curr.launcher.showUnreadBadge = !curr.launcher.showUnreadBadge;
                                        return curr;
                                    })
                                }
                            />
                        </div>

                        <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] px-md py-sm">
                            <div className="flex items-center gap-xs text-sm font-medium text-[var(--text-primary)]">
                                <Lucide.Volume2 size={14} aria-hidden="true" /> Notification sound
                            </div>
                            <div className="flex flex-wrap gap-xs">
                                {SOUND_PRESETS.map(preset => {
                                    const active = studioConfig.launcher.notificationSound === preset;
                                    return (
                                        <Button
                                            key={preset}
                                            size="sm"
                                            variant={active ? 'default' : 'outline'}
                                            disabled={readOnly}
                                            onClick={() =>
                                                onPatch(curr => {
                                                    curr.launcher.notificationSound = preset;
                                                    return curr;
                                                })
                                            }
                                        >
                                            {preset}
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-sm">
                            <div className="min-w-0">
                                <div className="text-sm font-medium text-[var(--text-primary)]">Operator desktop alerts</div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                    Real-time handover alerts need the Engine event stream (<code>widgets.events</code>), which is not connected in this workspace yet.
                                </div>
                            </div>
                            <Badge tone="neutral" size="sm">Not connected</Badge>
                        </div>
                    </CardContent>
                </Card>
            )}

            {section === 'privacy' && (
                <Card padding="md">
                    <CardHeader
                        actions={
                            <Badge tone={exportConnected && deleteConnected ? 'success' : 'neutral'} size="sm">
                                {exportConnected && deleteConnected ? 'Connected' : 'Not connected'}
                            </Badge>
                        }
                    >
                        <CardTitle>Privacy</CardTitle>
                        <CardDescription>
                            Export or permanently delete one visitor&apos;s stored chats and contact details using Engine methods <code>widgets.visitor_export</code> and <code>widgets.visitor_delete</code>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        <Input
                            label="Visitor ID"
                            labelPosition="stacked"
                            sizeVariant="sm"
                            value={visitorId}
                            disabled={privacyBusy || readOnly}
                            placeholder="Enter exact visitor ID (e.g. vis_...)"
                            onChange={e => {
                                setVisitorId(e.target.value);
                                setPrivacyError('');
                                setPrivacyMessage('');
                            }}
                        />

                        {(!exportConnected || !deleteConnected) && (
                            <p className="flex items-start gap-xs text-xs text-[var(--text-secondary)]">
                                <Lucide.AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                                <span>
                                    Engine privacy actions (<code>widgets.visitor_export</code> and <code>widgets.visitor_delete</code>) are not connected in this App workspace yet. Actions stay disabled so nothing fakes success.
                                </span>
                            </p>
                        )}

                        {privacyError && (
                            <p role="alert" className="text-xs font-medium text-[var(--status-error)]">
                                {privacyError}
                            </p>
                        )}

                        {privacyMessage && (
                            <p role="status" className="text-xs font-medium text-[var(--text-primary)]">
                                {privacyMessage}
                            </p>
                        )}

                        <div className="flex flex-wrap gap-sm">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!exportConnected || privacyBusy || readOnly || !visitorId.trim()}
                                onClick={() => void handleExport()}
                            >
                                <Lucide.Download size={14} aria-hidden="true" /> Export visitor data
                            </Button>
                            <Button
                                variant="destructive"
                                size="sm"
                                disabled={!deleteConnected || privacyBusy || readOnly || !visitorId.trim()}
                                onClick={() => setConfirmDeleteOpen(true)}
                            >
                                <Lucide.Trash2 size={14} aria-hidden="true" /> Delete visitor data
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog
                open={confirmDeleteOpen}
                onOpenChange={setConfirmDeleteOpen}
                size="sm"
                title="Delete visitor data?"
                description={`This will permanently delete stored data for visitor "${visitorId.trim()}" via widgets.visitor_delete.`}
                icon={<Lucide.ShieldCheck size={18} aria-hidden="true" />}
                actions={[
                    {
                        label: 'Cancel',
                        variant: 'ghost',
                        onClick: () => setConfirmDeleteOpen(false),
                    },
                    {
                        label: 'Delete permanently',
                        variant: 'destructive',
                        disabled: !deleteConnected || privacyBusy || readOnly,
                        onClick: () => void handleDelete(),
                    },
                ]}
            >
                <p className="text-xs text-[var(--text-secondary)]">
                    This action cannot be undone. Consider exporting the visitor&apos;s data first if required for compliance.
                </p>
            </Dialog>
        </div>
    );
}
