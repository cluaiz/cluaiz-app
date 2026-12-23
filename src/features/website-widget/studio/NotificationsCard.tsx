import { useEffect, useRef } from 'react';
import {
    ArrowDownRight,
    Bell,
    Clock,
    LogOut,
    Play,
    RotateCcw,
    Timer,
    type LucideIcon,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card, Tag } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { NotifBubble, widgetThemeVars, type NotifSimState } from './NotifBubble';
import { LauncherIcon } from './WidgetIcons';
import type {
    LauncherAiEagerness,
    LauncherExitSensitivity,
    LauncherIconAnimationMode,
    LauncherTriggerMode,
    LauncherTriggerSituation,
    WidgetStudioConfig,
} from './types';

const FIXED_SITUATION_OPTS: Array<{ value: LauncherTriggerSituation; label: string; icon: LucideIcon }> = [
    { value: 'time', label: 'Time on page', icon: Clock },
    { value: 'scroll', label: 'Scroll depth', icon: ArrowDownRight },
    { value: 'idle', label: 'Idle visitor', icon: Timer },
    { value: 'exit', label: 'Exit intent', icon: LogOut },
];

const AI_SIGNAL_LIST = [
    { id: 'scroll', label: 'Scroll pause' },
    { id: 'idle', label: 'Idle time' },
    { id: 'exit', label: 'Exit intent' },
    { id: 'repeat', label: 'Repeat visits' },
];

const EAGERNESS_META: Record<LauncherAiEagerness, string> = {
    quiet: 'Only nudges high-intent hesitation',
    balanced: 'Balanced timing without interrupting reading',
    proactive: 'Reaches out sooner on key pages',
};

export function NotificationsCard({
    config,
    canEdit,
    notifSim,
    onTriggerNow,
    onDismissPopup,
    onClearAll,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    notifSim: NotifSimState;
    onTriggerNow: () => void;
    onDismissPopup: () => void;
    onClearAll: () => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const l = config.launcher;
    const mode: LauncherTriggerMode = l.triggerMode ?? 'ai';
    const situation: LauncherTriggerSituation =
        l.triggerSituation === 'scroll' || l.triggerSituation === 'idle' || l.triggerSituation === 'exit'
            ? l.triggerSituation
            : 'time';
    const eagerness: LauncherAiEagerness = l.aiEagerness ?? 'balanced';
    const signals = Array.isArray(l.aiSignals) ? l.aiSignals : ['scroll', 'idle', 'exit'];
    const budget = Math.max(1, l.notificationBudget || 2);
    const staySecs = l.teaserDurationSecs ?? 8;
    const iconAnimMode: LauncherIconAnimationMode = l.iconAnimationMode ?? (l.animatedIcon ? 'loop' : 'off');
    const themeVars = widgetThemeVars(config);
    const mountedRef = useRef(true);

    useEffect(() => () => { mountedRef.current = false; }, []);

    const toggleSignal = (id: string) => {
        onPatch(c => {
            const curr = Array.isArray(c.launcher.aiSignals) ? c.launcher.aiSignals : ['scroll', 'idle', 'exit'];
            c.launcher.aiSignals = curr.includes(id) ? curr.filter(s => s !== id) : [...curr, id];
            return c;
        });
    };

    const { phase, sentCount, unreadCount, secsLeft } = notifSim;

    return (
        <Card variant="plain" padding="lg" className="gap-lg">
            <div className="flex flex-wrap items-center justify-between gap-md">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Bell style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Notifications & auto-trigger</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Popup syncs with both this preview and the bottom-corner widget, then folds into the unread count.
                        </p>
                    </div>
                </div>
                <ToggleSwitch
                    size="sm"
                    active={l.showTeaser}
                    disabled={!canEdit}
                    aria-label="Toggle proactive notifications and auto-trigger"
                    onToggle={() => onPatch(c => { c.launcher.showTeaser = !c.launcher.showTeaser; return c; })}
                />
            </div>

            {l.showTeaser && (
                <>
                    {/* Live inline notification stage synced with the main corner launcher */}
                    <div className="cw-stage-grid relative flex min-h-40 flex-col justify-between gap-md rounded-md p-md">
                        <div className="flex flex-wrap items-center justify-between gap-sm">
                            <div className="flex flex-wrap items-center gap-xs">
                                <Badge
                                    tone={phase === 'showing' ? 'success' : phase === 'folded' ? 'accent' : phase === 'exhausted' ? 'warning' : 'neutral'}
                                    size="sm"
                                    dot={phase === 'showing'}
                                >
                                    {phase === 'showing'
                                        ? staySecs === 0 ? 'Visible (pinned)' : `Visible · folds in ${secsLeft}s`
                                        : phase === 'folded'
                                            ? `Folded into badge (${unreadCount})`
                                            : phase === 'exhausted'
                                                ? `Budget reached (${budget}/${budget})`
                                                : 'Ready to simulate'}
                                </Badge>
                                <Badge tone="neutral" size="sm">Sent {sentCount}/{budget}</Badge>
                            </div>
                            <div className="flex items-center gap-xs">
                                <Button variant="outline" size="sm" onClick={onTriggerNow} disabled={sentCount >= budget && phase !== 'exhausted'}>
                                    <Play style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                    {phase === 'exhausted' ? 'Limit reached' : sentCount === 0 ? 'Trigger now' : `Send nudge #${sentCount + 1}`}
                                </Button>
                                {(sentCount > 0 || unreadCount > 0) && (
                                    <Button variant="ghost" size="sm" onClick={onClearAll}>
                                        <RotateCcw style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                        Reset
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col items-end gap-sm">
                            {phase === 'showing' && (
                                <NotifBubble
                                    config={config}
                                    secsLeft={secsLeft}
                                    staySecs={staySecs}
                                    onOpen={onClearAll}
                                    onDismiss={onDismissPopup}
                                />
                            )}

                            <button
                                type="button"
                                style={themeVars}
                                onClick={onClearAll}
                                title="Click to open and clear unread count"
                                className="relative flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-md)]"
                            >
                                <LauncherIcon id={l.icon} sizeToken="var(--icon-md)" mode={iconAnimMode === 'loop' ? 'loop' : 'off'} />
                                {l.showUnreadBadge !== false && unreadCount > 0 && (
                                    <span className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-color)] px-xs text-2xs font-semibold text-[var(--accent-contrast)] ring-2 ring-[var(--bg-tertiary)]">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Timing mode</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={mode}
                            onChange={val => onPatch(c => { c.launcher.triggerMode = val as LauncherTriggerMode; return c; })}
                            items={[
                                { id: 'ai', label: 'AI decides timing' },
                                { id: 'fixed', label: 'Fixed schedule' },
                            ]}
                        />
                    </div>

                    {mode === 'ai' ? (
                        <div className="flex flex-col gap-lg">
                            <div className="grid gap-lg md:grid-cols-2">
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">AI eagerness</span>
                                    <Tabs
                                        variant="segment"
                                        size="md"
                                        fullWidth
                                        value={eagerness}
                                        onChange={val => onPatch(c => { c.launcher.aiEagerness = val as LauncherAiEagerness; return c; })}
                                        items={[
                                            { id: 'quiet', label: 'Quiet' },
                                            { id: 'balanced', label: 'Balanced' },
                                            { id: 'proactive', label: 'Proactive' },
                                        ]}
                                    />
                                    <span className="text-xs text-[var(--text-muted)]">{EAGERNESS_META[eagerness]}</span>
                                </div>

                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Signals AI may watch</span>
                                    <div className="flex min-h-[var(--control-h-md)] flex-wrap items-center gap-xs">
                                        {AI_SIGNAL_LIST.map(sig => (
                                            <Tag
                                                key={sig.id}
                                                selected={signals.includes(sig.id)}
                                                disabled={!canEdit}
                                                onClick={() => toggleSignal(sig.id)}
                                            >
                                                {sig.label}
                                            </Tag>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-lg md:grid-cols-2">
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Notification budget (per visit)</span>
                                    <ElasticSlider
                                        min={1}
                                        max={5}
                                        step={1}
                                        value={budget}
                                        formatValue={v => `${v} max`}
                                        disabled={!canEdit}
                                        ariaLabel="Notification budget"
                                        onChange={v => onPatch(c => { c.launcher.notificationBudget = v; return c; })}
                                    />
                                </div>
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Stay visible before folding</span>
                                    <ElasticSlider
                                        min={0}
                                        max={60}
                                        step={2}
                                        value={staySecs}
                                        formatValue={v => (v === 0 ? 'Always' : `${v}s`)}
                                        disabled={!canEdit}
                                        ariaLabel="Stay visible"
                                        onChange={v => onPatch(c => { c.launcher.teaserDurationSecs = v; return c; })}
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="grid gap-lg md:grid-cols-2">
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Trigger rule</span>
                                <Dropdown
                                    trigger="button"
                                    size="md"
                                    select="single"
                                    aria-label="Trigger rule"
                                    icon={FIXED_SITUATION_OPTS.find(o => o.value === situation)?.icon}
                                    disabled={!canEdit}
                                    value={situation}
                                    options={FIXED_SITUATION_OPTS}
                                    onChange={val => onPatch(c => { c.launcher.triggerSituation = val as LauncherTriggerSituation; return c; })}
                                />
                            </div>

                            {situation === 'time' && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Show after delay</span>
                                    <ElasticSlider
                                        min={1}
                                        max={60}
                                        step={1}
                                        value={l.teaserDelaySecs || 6}
                                        formatValue={v => `${v}s`}
                                        disabled={!canEdit}
                                        ariaLabel="Show after delay"
                                        onChange={v => onPatch(c => { c.launcher.teaserDelaySecs = v; return c; })}
                                    />
                                </div>
                            )}

                            {situation === 'scroll' && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Trigger at scroll depth</span>
                                    <ElasticSlider
                                        min={15}
                                        max={95}
                                        step={5}
                                        value={l.scrollDepthPct || 50}
                                        formatValue={v => `${v}%`}
                                        disabled={!canEdit}
                                        ariaLabel="Scroll depth"
                                        onChange={v => onPatch(c => { c.launcher.scrollDepthPct = v; return c; })}
                                    />
                                </div>
                            )}

                            {situation === 'idle' && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Idle before triggering</span>
                                    <ElasticSlider
                                        min={5}
                                        max={120}
                                        step={5}
                                        value={l.idleTriggerSecs || 20}
                                        formatValue={v => `${v}s`}
                                        disabled={!canEdit}
                                        ariaLabel="Idle seconds"
                                        onChange={v => onPatch(c => { c.launcher.idleTriggerSecs = v; return c; })}
                                    />
                                </div>
                            )}

                            {situation === 'exit' && (
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Exit sensitivity</span>
                                    <Tabs
                                        variant="segment"
                                        size="md"
                                        fullWidth
                                        value={l.exitSensitivity || 'normal'}
                                        onChange={val => onPatch(c => { c.launcher.exitSensitivity = val as LauncherExitSensitivity; return c; })}
                                        items={[
                                            { id: 'strict', label: 'Strict' },
                                            { id: 'normal', label: 'Normal' },
                                            { id: 'gentle', label: 'Gentle' },
                                        ]}
                                    />
                                </div>
                            )}

                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Stay visible before folding</span>
                                <ElasticSlider
                                    min={0}
                                    max={60}
                                    step={2}
                                    value={staySecs}
                                    formatValue={v => (v === 0 ? 'Always' : `${v}s`)}
                                    disabled={!canEdit}
                                    ariaLabel="Stay visible"
                                    onChange={v => onPatch(c => { c.launcher.teaserDurationSecs = v; return c; })}
                                />
                            </div>
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Cooldown between nudges</span>
                                <ElasticSlider
                                    min={10}
                                    max={120}
                                    step={5}
                                    value={l.teaserCooldownSecs || 20}
                                    formatValue={v => `${v}s`}
                                    disabled={!canEdit}
                                    ariaLabel="Cooldown between nudges"
                                    onChange={v => onPatch(c => { c.launcher.teaserCooldownSecs = v; return c; })}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-tertiary)] px-md">
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                            Fold hidden popups into unread badge count
                        </span>
                        <ToggleSwitch
                            size="sm"
                            active={l.showUnreadBadge !== false}
                            disabled={!canEdit}
                            aria-label="Fold hidden popups into unread badge count"
                            onToggle={() => onPatch(c => { c.launcher.showUnreadBadge = c.launcher.showUnreadBadge === false; return c; })}
                        />
                    </div>
                </>
            )}
        </Card>
    );
}
