import {
    ArrowDownRight,
    Bell,
    Clock,
    Droplet,
    LogOut,
    MessageSquare,
    MousePointerClick,
    Music,
    Play,
    Radio,
    RotateCcw,
    Sparkles,
    Timer,
    Volume2,
    VolumeX,
    Waves,
    Wind,
    type LucideIcon,
} from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { NotifBubble, widgetThemeVars, type NotifSimState } from './NotifBubble';
import { playNotificationSound } from './notifSound';
import { LauncherIcon } from './WidgetIcons';
import type {
    LauncherAiEagerness,
    LauncherExitSensitivity,
    LauncherIconAnimationMode,
    LauncherMessageSource,
    LauncherSoundPreset,
    LauncherTriggerMode,
    LauncherTriggerSituation,
    WidgetStudioConfig,
} from './types';

const BEHAVIOR_OPTS: Array<{ value: LauncherTriggerSituation; label: string; icon: LucideIcon }> = [
    { value: 'time', label: 'Time on page', icon: Clock },
    { value: 'scroll', label: 'Scroll depth', icon: ArrowDownRight },
    { value: 'idle', label: 'Idle visitor', icon: Timer },
    { value: 'exit', label: 'Exit intent', icon: LogOut },
    { value: 'return', label: 'Return visit', icon: RotateCcw },
    { value: 'intent', label: 'High-intent page', icon: MousePointerClick },
];

const SOUND_OPTS: Array<{ value: LauncherSoundPreset; label: string; icon: LucideIcon }> = [
    { value: 'none', label: 'None (silent)', icon: VolumeX },
    { value: 'chime', label: 'Chime (warm)', icon: Sparkles },
    { value: 'ripple', label: 'Ripple (airy)', icon: Waves },
    { value: 'pop', label: 'Pop (tactile)', icon: Droplet },
    { value: 'bell', label: 'Bell (glass)', icon: Bell },
    { value: 'pulse', label: 'Pulse (soft)', icon: Radio },
    { value: 'sparkle', label: 'Sparkle (bright)', icon: Sparkles },
    { value: 'note', label: 'Note (modern)', icon: Music },
    { value: 'whisper', label: 'Whisper (calm)', icon: Wind },
];

const AI_STYLE_DESC: Record<LauncherAiEagerness, string> = {
    silent: 'Minimal nudges — only when the visitor clearly needs help.',
    medium: 'Balanced timing and frequency using selected behaviors.',
    progressive: 'Proactive outreach — adapts count and timing automatically.',
};

export function NotificationsCard({
    config,
    canEdit,
    notifSim,
    notifPaused = false,
    onNotifHoverChange,
    onTriggerNow,
    onDismissPopup,
    onClearAll,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    notifSim: NotifSimState;
    notifPaused?: boolean;
    onNotifHoverChange?: (hovered: boolean) => void;
    onTriggerNow: () => void;
    onDismissPopup: () => void;
    onClearAll: () => void;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const l = config.launcher;
    const mode: LauncherTriggerMode = l.triggerMode ?? 'ai';
    const activeBehaviors: LauncherTriggerSituation[] =
        Array.isArray(l.triggerBehaviors) && l.triggerBehaviors.length > 0
            ? l.triggerBehaviors
            : ['time'];
    const hasBehavior = (b: LauncherTriggerSituation) => activeBehaviors.includes(b);
    const aiStyle: LauncherAiEagerness =
        l.aiEagerness === 'silent' || l.aiEagerness === 'progressive' ? l.aiEagerness : 'medium';
    const sound: LauncherSoundPreset = l.notificationSound ?? 'chime';
    const messageSource: LauncherMessageSource = l.messageSource ?? 'ai';
    const budget = Math.max(1, l.notificationBudget || 2);
    const scrollCount = Math.max(1, Math.min(3, l.scrollTriggerCount || 1));
    const iconAnimMode: LauncherIconAnimationMode = l.iconAnimationMode ?? (l.animatedIcon ? 'loop' : 'off');
    const themeVars = widgetThemeVars(config);
    const { phase, sentCount, unreadCount, secsLeft } = notifSim;
    const showUnreadBadge = phase !== 'showing' && unreadCount > 0;

    const updateBehaviors = (nextVals: string[]) => {
        const valid = nextVals.filter((v): v is LauncherTriggerSituation =>
            BEHAVIOR_OPTS.some(o => o.value === v),
        );
        onPatch(c => {
            c.launcher.triggerBehaviors = valid.length > 0 ? valid : ['time'];
            return c;
        });
    };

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
                            SMS-style popups pause on hover and show an unread count only after closing.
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
                    <div className="cw-stage-grid relative flex min-h-40 flex-col justify-between gap-md rounded-md p-md">
                        <div className="flex flex-wrap items-center justify-between gap-sm">
                            <div className="flex flex-wrap items-center gap-xs">
                                <Badge
                                    tone={
                                        phase === 'showing'
                                            ? notifPaused
                                                ? 'accent'
                                                : 'success'
                                            : phase === 'folded'
                                                ? 'accent'
                                                : phase === 'exhausted'
                                                    ? 'warning'
                                                    : 'neutral'
                                    }
                                    size="sm"
                                    dot={phase === 'showing'}
                                >
                                    {phase === 'showing'
                                        ? notifPaused
                                            ? `Held on hover · ${secsLeft}s left`
                                            : `Visible · folds in ${secsLeft}s`
                                        : phase === 'folded'
                                            ? `Folded into badge (${unreadCount})`
                                            : phase === 'exhausted'
                                                ? `Cycle complete (${budget}/${budget})`
                                                : 'Ready to test'}
                                </Badge>
                                {mode === 'fixed' && <Badge tone="neutral" size="sm">Sent {sentCount}/{budget}</Badge>}
                            </div>
                            <div className="flex items-center gap-xs">
                                <Button variant="outline" size="sm" onClick={onTriggerNow}>
                                    <Play style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                                    {phase === 'exhausted' ? 'Repeat cycle' : sentCount === 0 ? 'Trigger now' : `Send nudge #${sentCount + 1}`}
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
                                    paused={notifPaused}
                                    align="right"
                                    onHoverChange={onNotifHoverChange}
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
                                {showUnreadBadge && (
                                    <span className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-color)] px-xs text-2xs font-semibold text-[var(--accent-contrast)] ring-2 ring-[var(--bg-tertiary)]">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="grid gap-lg md:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Timing mode</span>
                            <Tabs
                                variant="segment"
                                size="md"
                                fullWidth
                                value={mode}
                                onChange={val => onPatch(c => { c.launcher.triggerMode = val as LauncherTriggerMode; return c; })}
                                items={[
                                    { id: 'ai', label: 'AI decides' },
                                    { id: 'fixed', label: 'Fixed schedule' },
                                ]}
                            />
                        </div>

                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Popup sound</span>
                            <div className="flex h-[var(--control-h-md)] items-center gap-xs">
                                <div className="flex min-w-0 flex-1 flex-col">
                                    <Dropdown
                                        trigger="button"
                                        size="md"
                                        select="single"
                                        aria-label="Popup sound"
                                        icon={SOUND_OPTS.find(o => o.value === sound)?.icon}
                                        disabled={!canEdit}
                                        value={sound}
                                        options={SOUND_OPTS}
                                        onChange={val => {
                                            const next = val as LauncherSoundPreset;
                                            onPatch(c => { c.launcher.notificationSound = next; return c; });
                                            playNotificationSound(next);
                                        }}
                                    />
                                </div>
                                <IconButton
                                    size="md"
                                    className="shrink-0 rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)]"
                                    disabled={sound === 'none'}
                                    aria-label="Preview popup sound"
                                    title="Preview sound"
                                    onClick={() => playNotificationSound(sound)}
                                >
                                    <Volume2 style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                                </IconButton>
                            </div>
                        </div>
                    </div>

                    {mode === 'ai' ? (
                        <div className="grid gap-lg md:grid-cols-2">
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">AI style</span>
                                <Tabs
                                    variant="segment"
                                    size="md"
                                    fullWidth
                                    value={aiStyle}
                                    onChange={val => onPatch(c => { c.launcher.aiEagerness = val as LauncherAiEagerness; return c; })}
                                    items={[
                                        { id: 'silent', label: 'Silent' },
                                        { id: 'medium', label: 'Medium' },
                                        { id: 'progressive', label: 'Progressive' },
                                    ]}
                                />
                                <span className="text-xs text-[var(--text-muted)]">{AI_STYLE_DESC[aiStyle]}</span>
                            </div>

                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Allowed behaviors</span>
                                <Dropdown
                                    trigger="button"
                                    size="md"
                                    select="multiple"
                                    aria-label="Allowed behaviors"
                                    placeholder="Select behaviors"
                                    disabled={!canEdit}
                                    values={activeBehaviors}
                                    options={BEHAVIOR_OPTS}
                                    onValuesChange={updateBehaviors}
                                />
                                <span className="text-xs text-[var(--text-muted)]">
                                    AI picks timing and count across {activeBehaviors.length} enabled behavior{activeBehaviors.length === 1 ? '' : 's'}.
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-lg">
                            <div className="grid gap-lg md:grid-cols-2">
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Trigger behaviors</span>
                                    <Dropdown
                                        trigger="button"
                                        size="md"
                                        select="multiple"
                                        aria-label="Trigger behaviors"
                                        placeholder="Select behaviors"
                                        disabled={!canEdit}
                                        values={activeBehaviors}
                                        options={BEHAVIOR_OPTS}
                                        onValuesChange={updateBehaviors}
                                    />
                                </div>

                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Notifications per cycle</span>
                                    <ElasticSlider
                                        min={1}
                                        max={5}
                                        step={1}
                                        value={budget}
                                        formatValue={v => `${v} max`}
                                        disabled={!canEdit}
                                        ariaLabel="Notifications per cycle"
                                        onChange={v => onPatch(c => { c.launcher.notificationBudget = v; return c; })}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-lg md:grid-cols-2">
                                {hasBehavior('time') && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Time on page delay</span>
                                        <ElasticSlider
                                            min={1}
                                            max={60}
                                            step={1}
                                            value={l.teaserDelaySecs || 6}
                                            formatValue={v => `${v}s`}
                                            disabled={!canEdit}
                                            ariaLabel="Time on page delay"
                                            onChange={v => onPatch(c => { c.launcher.teaserDelaySecs = v; return c; })}
                                        />
                                    </div>
                                )}

                                {hasBehavior('scroll') && (
                                    <>
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-xs font-medium text-[var(--text-secondary)]">Scroll depth threshold</span>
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
                                        <div className="flex flex-col gap-xs">
                                            <span className="text-xs font-medium text-[var(--text-secondary)]">Scroll triggers</span>
                                            <Tabs
                                                variant="segment"
                                                size="md"
                                                fullWidth
                                                value={String(scrollCount)}
                                                onChange={val => onPatch(c => { c.launcher.scrollTriggerCount = Number(val); return c; })}
                                                items={[
                                                    { id: '1', label: '1 trigger' },
                                                    { id: '2', label: '2 triggers' },
                                                    { id: '3', label: '3 triggers' },
                                                ]}
                                            />
                                        </div>
                                    </>
                                )}

                                {hasBehavior('idle') && (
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

                                {hasBehavior('exit') && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Exit intent sensitivity</span>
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

                                {hasBehavior('return') && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">Return visit trigger</span>
                                        <ElasticSlider
                                            min={2}
                                            max={5}
                                            step={1}
                                            value={l.returnVisitCount || 2}
                                            formatValue={v => `Visit #${v}`}
                                            disabled={!canEdit}
                                            ariaLabel="Return visit trigger"
                                            onChange={v => onPatch(c => { c.launcher.returnVisitCount = v; return c; })}
                                        />
                                    </div>
                                )}

                                {hasBehavior('intent') && (
                                    <div className="flex flex-col gap-xs">
                                        <span className="text-xs font-medium text-[var(--text-secondary)]">High-intent dwell time</span>
                                        <ElasticSlider
                                            min={5}
                                            max={60}
                                            step={1}
                                            value={l.intentDwellSecs || 12}
                                            formatValue={v => `${v}s`}
                                            disabled={!canEdit}
                                            ariaLabel="High-intent dwell time"
                                            onChange={v => onPatch(c => { c.launcher.intentDwellSecs = v; return c; })}
                                        />
                                    </div>
                                )}

                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Repeat cooldown</span>
                                    <ElasticSlider
                                        min={10}
                                        max={120}
                                        step={5}
                                        value={l.teaserCooldownSecs || 20}
                                        formatValue={v => `${v}s`}
                                        disabled={!canEdit}
                                        ariaLabel="Repeat cooldown"
                                        onChange={v => onPatch(c => { c.launcher.teaserCooldownSecs = v; return c; })}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-lg md:grid-cols-2">
                                <div className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">Message source</span>
                                    <Tabs
                                        variant="segment"
                                        size="md"
                                        fullWidth
                                        value={messageSource}
                                        onChange={val => onPatch(c => { c.launcher.messageSource = val as LauncherMessageSource; return c; })}
                                        items={[
                                            { id: 'ai', label: 'AI message' },
                                            { id: 'custom', label: 'Custom message' },
                                        ]}
                                    />
                                </div>
                                {messageSource === 'custom' && (
                                    <Input
                                        label="Custom popup text"
                                        labelPosition="stacked"
                                        leftIcon={<MessageSquare style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />}
                                        value={l.teaserMessage}
                                        disabled={!canEdit}
                                        placeholder="Hi! Need help choosing a plan?"
                                        onChange={e => onPatch(c => { c.launcher.teaserMessage = e.target.value; return c; })}
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}
        </Card>
    );
}
