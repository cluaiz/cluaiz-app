import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
    Activity,
    ArrowDownRight,
    ArrowLeftRight,
    ArrowUpRight,
    Bell,
    Circle,
    Clock,
    Cloud,
    Flame,
    LogOut,
    Maximize2,
    MessageSquare,
    Minus,
    MousePointer,
    Pause,
    Play,
    RefreshCw,
    Repeat,
    RotateCcw,
    RotateCw,
    Sparkles,
    Sun,
    Timer,
    Zap,
    ZoomIn,
    type LucideIcon,
} from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { ColorField } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { contrastColor } from '@cluaiz/ui/theme';
import { LAUNCHER_ICON_OPTIONS, LauncherIcon } from './WidgetIcons';
import type {
    LauncherClickEffect,
    LauncherEntranceAnimation,
    LauncherHoverEffect,
    LauncherIconAnimationMode,
    LauncherIdleAnimation,
    LauncherShape,
    LauncherTriggerMode,
    LauncherTriggerSituation,
    WidgetStudioConfig,
} from './types';
import './launcherMotion.css';

const SHAPE_OPTIONS: Array<{ id: LauncherShape; label: string; radiusCls: string; glyphCls: string }> = [
    { id: 'circle', label: 'Circle', radiusCls: 'rounded-full', glyphCls: 'h-3 w-3 rounded-full' },
    { id: 'rounded', label: 'Rounded', radiusCls: 'rounded-lg', glyphCls: 'h-3 w-3 rounded-sm' },
    { id: 'square', label: 'Square', radiusCls: 'rounded-sm', glyphCls: 'h-3 w-3 rounded-none' },
    { id: 'pill', label: 'Pill', radiusCls: 'rounded-full px-md', glyphCls: 'h-2.5 w-4 rounded-full' },
];

const ICON_ANIM_OPTS: Array<{ value: LauncherIconAnimationMode; label: string; icon: LucideIcon }> = [
    { value: 'off', label: 'Off (always static)', icon: Pause },
    { value: 'hover', label: 'On hover only', icon: MousePointer },
    { value: 'loop', label: 'Always (infinite loop)', icon: Repeat },
    { value: 'click', label: 'On click only', icon: Zap },
];

const SITUATION_OPTS: Array<{ value: LauncherTriggerSituation; label: string; icon: LucideIcon }> = [
    { value: 'smart', label: 'Smart (AI decides)', icon: Sparkles },
    { value: 'time', label: 'Time on page', icon: Clock },
    { value: 'scroll', label: 'Scroll depth', icon: ArrowDownRight },
    { value: 'exit', label: 'Exit intent', icon: LogOut },
    { value: 'idle', label: 'Idle visitor', icon: Timer },
];

const IDLE_OPTS: Array<{ value: LauncherIdleAnimation; label: string; icon: LucideIcon }> = [
    { value: 'none', label: 'None', icon: Minus },
    { value: 'ripple', label: 'Ripple', icon: Activity },
    { value: 'pulse', label: 'Pulse', icon: Circle },
    { value: 'float', label: 'Float', icon: Cloud },
    { value: 'glow', label: 'Glow', icon: Sparkles },
    { value: 'bounce', label: 'Bounce', icon: Zap },
    { value: 'swing', label: 'Swing', icon: Repeat },
    { value: 'beat', label: 'Heartbeat', icon: Flame },
];

const ENTRANCE_OPTS: Array<{ value: LauncherEntranceAnimation; label: string; icon: LucideIcon }> = [
    { value: 'none', label: 'None', icon: Minus },
    { value: 'popup', label: 'Pop up', icon: ArrowUpRight },
    { value: 'slide', label: 'Slide in', icon: ArrowLeftRight },
    { value: 'fade', label: 'Fade', icon: Sun },
    { value: 'zoom', label: 'Zoom', icon: Maximize2 },
    { value: 'elastic', label: 'Elastic', icon: Zap },
];

const HOVER_OPTS: Array<{ value: LauncherHoverEffect; label: string; icon: LucideIcon }> = [
    { value: 'none', label: 'None', icon: Minus },
    { value: 'magnetic', label: 'Magnetic', icon: Sparkles },
    { value: 'scale', label: 'Scale', icon: ZoomIn },
    { value: 'bounce', label: 'Lift', icon: ArrowUpRight },
    { value: 'tilt', label: 'Tilt', icon: RotateCw },
    { value: 'glow', label: 'Glow', icon: Flame },
];

const CLICK_OPTS: Array<{ value: LauncherClickEffect; label: string; icon: LucideIcon }> = [
    { value: 'none', label: 'None', icon: Minus },
    { value: 'ripple', label: 'Ripple burst', icon: Activity },
    { value: 'pop', label: 'Pop', icon: Zap },
    { value: 'shake', label: 'Shake', icon: Repeat },
    { value: 'flip', label: 'Flip', icon: RefreshCw },
];

const CORNERS = [
    { h: 'left', v: 'top', label: 'Top left', posCls: 'left-sm top-sm' },
    { h: 'right', v: 'top', label: 'Top right', posCls: 'right-sm top-sm' },
    { h: 'left', v: 'bottom', label: 'Bottom left', posCls: 'left-sm bottom-sm' },
    { h: 'right', v: 'bottom', label: 'Bottom right', posCls: 'right-sm bottom-sm' },
] as const;

const launcherIconToken = (sizePx: number) =>
    sizePx <= 42 ? 'var(--icon-md)' : sizePx >= 60 ? 'calc(var(--icon-lg) + var(--space-xs))' : 'var(--icon-lg)';

export function LauncherEditor({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const l = config.launcher;
    const w = config.window;
    const sizePx = Math.max(36, Math.min(72, l.sizePx || (l.size === 'sm' ? 40 : l.size === 'lg' ? 56 : 48)));
    const shapeMeta = SHAPE_OPTIONS.find(s => s.id === l.shape) ?? SHAPE_OPTIONS[0];
    const iconScale = Math.max(0.7, Math.min(1.3, l.iconScale || 1));
    const iconAnimMode: LauncherIconAnimationMode = l.iconAnimationMode ?? (l.animatedIcon ? 'loop' : 'off');
    const isCustomBrand = w.accentMode === 'custom' && Boolean(w.customAccent);
    const budget = Math.max(1, l.notificationBudget || 2);
    const triggerMode: LauncherTriggerMode = l.triggerMode ?? 'ai';
    const triggerSituation: LauncherTriggerSituation = l.triggerSituation ?? 'smart';

    const stageRef = useRef<HTMLDivElement>(null);
    const [mag, setMag] = useState({ x: 0, y: 0 });
    const [enterKey, setEnterKey] = useState(0);
    const [entering, setEntering] = useState(false);
    const [burstKey, setBurstKey] = useState(0);
    const [bursting, setBursting] = useState(false);

    // Linked live notification simulation: idle -> popup visible -> auto-hide -> unread badge increments!
    const [notifOpen, setNotifOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [sentCount, setSentCount] = useState(0);
    const [simState, setSimState] = useState<'idle' | 'waiting' | 'showing' | 'folded'>('idle');

    const enterTimer = useRef<number | null>(null);
    const burstTimer = useRef<number | null>(null);
    const showTimer = useRef<number | null>(null);
    const hideTimer = useRef<number | null>(null);

    const clearSimTimers = () => {
        if (showTimer.current !== null) { window.clearTimeout(showTimer.current); showTimer.current = null; }
        if (hideTimer.current !== null) { window.clearTimeout(hideTimer.current); hideTimer.current = null; }
    };

    useEffect(() => () => {
        if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
        if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
        clearSimTimers();
    }, []);

    // Automatically reset simulation when auto-trigger is turned OFF
    useEffect(() => {
        if (!l.showTeaser) {
            clearSimTimers();
            setNotifOpen(false);
            setUnreadCount(0);
            setSentCount(0);
            setSimState('idle');
        }
    }, [l.showTeaser]);

    const fireNotification = (immediate = false) => {
        if (!l.showTeaser) return;
        clearSimTimers();
        const nextSent = sentCount >= budget ? 1 : sentCount + 1;
        const baseUnread = sentCount >= budget ? 0 : unreadCount;
        const showDelayMs = immediate ? 0 : Math.min(l.teaserDelaySecs || 4, 8) * 1000;
        const visibleMs = l.teaserDurationSecs === 0 ? 0 : Math.min(l.teaserDurationSecs || 10, 12) * 1000;

        if (!immediate) setSimState('waiting');
        showTimer.current = window.setTimeout(() => {
            setSentCount(nextSent);
            setNotifOpen(true);
            setSimState('showing');
            if (visibleMs > 0) {
                hideTimer.current = window.setTimeout(() => {
                    setNotifOpen(false);
                    if (l.showUnreadBadge !== false) setUnreadCount(Math.min(budget, baseUnread + 1));
                    setSimState('folded');
                }, visibleMs);
            }
        }, showDelayMs);
    };

    const resetSim = () => {
        clearSimTimers();
        setNotifOpen(false);
        setUnreadCount(0);
        setSentCount(0);
        setSimState('idle');
    };

    const brandVars = {
        '--cw-spd': String(l.motionSpeed || 1),
        '--cw-amp': String(l.motionIntensity || 1),
        ...(isCustomBrand
            ? {
                '--accent-color': w.customAccent,
                '--accent-contrast': contrastColor(w.customAccent),
            }
            : {}),
        animationDelay: entering && l.entranceDelaySecs > 0 ? `${l.entranceDelaySecs}s` : undefined,
    } as CSSProperties;

    const replayEntrance = () => {
        setEnterKey(k => k + 1);
        setEntering(true);
        if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
        const totalMs = Math.round(700 / (l.motionSpeed || 1)) + Math.round((l.entranceDelaySecs || 0) * 1000);
        enterTimer.current = window.setTimeout(() => setEntering(false), totalMs);
    };

    const triggerClick = () => {
        if (notifOpen || unreadCount > 0) {
            setNotifOpen(false);
            setUnreadCount(0);
            setSimState('idle');
        }
        if (l.clickEffect === 'none') return;
        setBurstKey(k => k + 1);
        setBursting(true);
        if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
        burstTimer.current = window.setTimeout(() => setBursting(false), 540);
    };

    const handleStageMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (l.hoverEffect !== 'magnetic' || !stageRef.current) return;
        const rect = stageRef.current.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        if (Math.hypot(dx, dy) > 150) {
            if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 });
            return;
        }
        const strength = l.magneticStrength || 0.28;
        setMag({ x: Math.max(-26, Math.min(26, dx * strength)), y: Math.max(-20, Math.min(20, dy * strength)) });
    };

    const idleCls = !entering && !bursting && l.idleAnimation !== 'none' ? `cw-l-idle-${l.idleAnimation}` : '';
    const enterCls = entering && l.entranceAnimation !== 'none' ? `cw-l-enter-${l.entranceAnimation}` : '';
    const hoverCls = l.hoverEffect !== 'none' && l.hoverEffect !== 'magnetic' ? `cw-l-hover-${l.hoverEffect}` : '';
    const clickCls = bursting && l.clickEffect !== 'none' && l.clickEffect !== 'ripple' ? `cw-l-click-${l.clickEffect}` : '';

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-lg pb-2xl">
            {/* 1. Chat bubble: live preview stage + all linked visual controls (40px height lock) */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-sm">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">Chat bubble</h2>
                    <div className="flex items-center gap-xs">
                        <Badge tone="neutral" size="sm">{sizePx}px</Badge>
                        <Badge tone="neutral" size="sm">{shapeMeta.label}</Badge>
                        <Badge tone={iconAnimMode === 'off' ? 'neutral' : 'success'} size="sm" dot={iconAnimMode !== 'off'}>
                            {iconAnimMode === 'off' ? 'Static' : iconAnimMode === 'loop' ? 'Loop' : iconAnimMode === 'hover' ? 'Hover' : 'Click'}
                        </Badge>
                    </div>
                </div>

                <div
                    ref={stageRef}
                    style={brandVars}
                    onPointerMove={handleStageMove}
                    onPointerLeave={() => { if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 }); }}
                    className="cw-stage-grid relative flex h-48 w-full items-center justify-center overflow-hidden rounded-md"
                >
                    <span className="pointer-events-none absolute left-md top-sm flex items-center gap-xs text-xs text-[var(--text-muted)]">
                        <Sparkles style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                        {simState === 'waiting'
                            ? `Waiting ${Math.min(l.teaserDelaySecs || 4, 8)}s before AI sends…`
                            : simState === 'showing'
                                ? 'Popup visible — auto-folds into badge count when hidden'
                                : simState === 'folded'
                                    ? `Folded into unread badge (${unreadCount}/${budget})`
                                    : l.hoverEffect === 'magnetic'
                                        ? 'Move cursor to pull · Click to burst'
                                        : 'Hover & click to test'}
                    </span>

                    <div className="flex flex-col items-end gap-sm">
                        {l.showTeaser && notifOpen && (
                            <div className="animate-pop flex max-w-xs items-center gap-sm rounded-lg bg-[var(--bg-secondary)] px-md py-sm text-xs text-[var(--text-primary)] shadow-[var(--shadow-md)]">
                                <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent-color)]" aria-hidden="true" />
                                <span>AI proactive message #{sentCount} appears here</span>
                            </div>
                        )}

                        <div
                            className="cw-l-mag"
                            style={{
                                ...brandVars,
                                transform: l.hoverEffect === 'magnetic' ? `translate3d(${mag.x}px, ${mag.y}px, 0)` : undefined,
                            }}
                        >
                            <button
                                key={`l-${enterKey}`}
                                type="button"
                                onClick={triggerClick}
                                style={{ ...brandVars, height: sizePx, minWidth: sizePx }}
                                className={`cw-l-btn relative flex cursor-pointer items-center justify-center gap-xs bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-lg)] ${shapeMeta.radiusCls} ${idleCls} ${enterCls} ${hoverCls} ${clickCls}`}
                                aria-label="Test live launcher button"
                            >
                                <LauncherIcon
                                    id={l.icon}
                                    sizeToken={`calc(${launcherIconToken(sizePx)} * ${iconScale})`}
                                    mode={iconAnimMode}
                                    activeClick={bursting}
                                />
                                {l.shape === 'pill' && (
                                    <span className="whitespace-nowrap text-xs font-semibold">
                                        {l.label || 'Chat with us'}
                                    </span>
                                )}
                                {l.showTeaser && l.showUnreadBadge !== false && unreadCount > 0 && (
                                    <span className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-color)] px-xs text-2xs font-semibold text-[var(--accent-contrast)] ring-2 ring-[var(--bg-tertiary)]">
                                        {unreadCount}
                                    </span>
                                )}
                                {bursting && l.clickEffect === 'ripple' && (
                                    <span key={`r-${burstKey}`} className="cw-l-burst-ring" aria-hidden="true" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Row 1: Icon | Bubble size */}
                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Icon</span>
                        <div className="grid h-[var(--control-h-md)] grid-cols-6 gap-xs">
                            {LAUNCHER_ICON_OPTIONS.map(({ id, label }) => {
                                const selected = l.icon === id;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        disabled={!canEdit}
                                        title={label}
                                        aria-label={label}
                                        aria-pressed={selected}
                                        onClick={() => onPatch(c => { c.launcher.icon = id; return c; })}
                                        className={`state-layer flex h-[var(--control-h-md)] cursor-pointer items-center justify-center rounded-md transition-colors ${
                                            selected
                                                ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                : 'bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <LauncherIcon id={id} sizeToken="var(--icon-md)" mode={iconAnimMode === 'loop' ? 'loop' : 'off'} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Bubble size</span>
                        <ElasticSlider
                            min={36}
                            max={72}
                            step={2}
                            value={sizePx}
                            formatValue={v => `${v}px`}
                            disabled={!canEdit}
                            ariaLabel="Bubble size"
                            onChange={v =>
                                onPatch(c => {
                                    c.launcher.sizePx = v;
                                    c.launcher.size = v <= 42 ? 'sm' : v >= 54 ? 'lg' : 'md';
                                    return c;
                                })
                            }
                        />
                    </div>
                </div>

                {/* Row 2: Shape | Brand color */}
                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Shape</span>
                        <div className="grid h-[var(--control-h-md)] grid-cols-4 gap-xs">
                            {SHAPE_OPTIONS.map(shape => {
                                const selected = l.shape === shape.id;
                                return (
                                    <button
                                        key={shape.id}
                                        type="button"
                                        disabled={!canEdit}
                                        aria-pressed={selected}
                                        onClick={() => onPatch(c => { c.launcher.shape = shape.id; return c; })}
                                        className={`state-layer flex h-[var(--control-h-md)] cursor-pointer items-center justify-center gap-xs rounded-md px-sm text-xs font-medium transition-colors ${
                                            selected
                                                ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                : 'bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <span
                                            className={`shrink-0 ${shape.glyphCls}`}
                                            style={{ backgroundColor: isCustomBrand ? w.customAccent : 'var(--accent-color)' }}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{shape.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Brand color</span>
                        <div className="flex h-[var(--control-h-md)] items-center gap-sm">
                            <Tabs
                                variant="segment"
                                size="md"
                                value={w.accentMode}
                                onChange={val => onPatch(c => { c.window.accentMode = val as WidgetStudioConfig['window']['accentMode']; return c; })}
                                items={[
                                    { id: 'theme', label: 'Theme' },
                                    { id: 'custom', label: 'Custom' },
                                ]}
                            />
                            {w.accentMode === 'custom' && (
                                <div className="min-w-0 flex-1">
                                    <ColorField
                                        label="Hex"
                                        value={w.customAccent}
                                        disabled={!canEdit}
                                        onChange={hex => onPatch(c => { c.window.customAccent = hex; return c; })}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Row 3: Icon animation Dropdown (balanced clean row) */}
                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Icon animation</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Icon animation"
                            icon={ICON_ANIM_OPTS.find(o => o.value === iconAnimMode)?.icon}
                            disabled={!canEdit}
                            value={iconAnimMode}
                            options={ICON_ANIM_OPTS}
                            onChange={val => {
                                const next = val as LauncherIconAnimationMode;
                                onPatch(c => {
                                    c.launcher.iconAnimationMode = next;
                                    c.launcher.animatedIcon = next !== 'off';
                                    return c;
                                });
                            }}
                        />
                    </div>
                    {l.shape === 'pill' ? (
                        <Input
                            label="Pill label"
                            labelPosition="stacked"
                            leftIcon={<MessageSquare style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />}
                            value={l.label}
                            disabled={!canEdit}
                            placeholder="Chat with us"
                            onChange={e => onPatch(c => { c.launcher.label = e.target.value; return c; })}
                        />
                    ) : (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Icon scale</span>
                            <ElasticSlider
                                min={0.7}
                                max={1.3}
                                step={0.05}
                                value={iconScale}
                                formatValue={v => `${Math.round(v * 100)}%`}
                                disabled={!canEdit}
                                ariaLabel="Icon scale"
                                onChange={v => onPatch(c => { c.launcher.iconScale = v; return c; })}
                            />
                        </div>
                    )}
                </div>
            </Card>

            {/* 2. Unified Proactive Notifications & Auto-trigger */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex items-start gap-sm">
                        <span className="mt-xs flex h-[var(--control-h-sm)] w-[var(--control-h-sm)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Bell style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                        </span>
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Notifications & auto-trigger</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                When AI sends a proactive popup and it hides, it folds into the launcher unread count automatically.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-sm">
                        {l.showTeaser && (
                            <>
                                <Button variant="outline" size="default" onClick={() => fireNotification(true)}>
                                    <Play style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                                    Trigger now
                                </Button>
                                {(notifOpen || unreadCount > 0 || simState === 'waiting') && (
                                    <Button variant="ghost" size="default" onClick={resetSim}>
                                        Reset
                                    </Button>
                                )}
                            </>
                        )}
                        <ToggleSwitch
                            size="sm"
                            active={l.showTeaser}
                            disabled={!canEdit}
                            aria-label="Toggle proactive notifications and auto-trigger"
                            onToggle={() => onPatch(c => { c.launcher.showTeaser = !c.launcher.showTeaser; return c; })}
                        />
                    </div>
                </div>

                {l.showTeaser && (
                    <>
                        <div className="grid gap-lg md:grid-cols-2">
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Timing mode</span>
                                <Tabs
                                    variant="segment"
                                    size="md"
                                    fullWidth
                                    value={triggerMode}
                                    onChange={val => onPatch(c => { c.launcher.triggerMode = val as LauncherTriggerMode; return c; })}
                                    items={[
                                        { id: 'ai', label: 'AI decides timing' },
                                        { id: 'fixed', label: 'Fixed schedule' },
                                    ]}
                                />
                            </div>
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Trigger situation</span>
                                <Dropdown
                                    trigger="button"
                                    size="md"
                                    select="single"
                                    aria-label="Trigger situation"
                                    icon={SITUATION_OPTS.find(o => o.value === triggerSituation)?.icon}
                                    disabled={!canEdit}
                                    value={triggerSituation}
                                    options={SITUATION_OPTS}
                                    onChange={val => onPatch(c => { c.launcher.triggerSituation = val as LauncherTriggerSituation; return c; })}
                                />
                            </div>
                        </div>

                        <div className="grid gap-lg md:grid-cols-2">
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">
                                    {triggerMode === 'ai' ? 'Max wait before first nudge' : 'Initial delay'}
                                </span>
                                <ElasticSlider
                                    min={1}
                                    max={30}
                                    value={l.teaserDelaySecs}
                                    formatValue={v => `${v}s`}
                                    disabled={!canEdit}
                                    ariaLabel="Initial delay"
                                    onChange={v => onPatch(c => { c.launcher.teaserDelaySecs = v; return c; })}
                                />
                            </div>
                            <div className="flex flex-col gap-xs">
                                <span className="text-xs font-medium text-[var(--text-secondary)]">Stay visible before folding</span>
                                <ElasticSlider
                                    min={0}
                                    max={60}
                                    step={2}
                                    value={l.teaserDurationSecs}
                                    formatValue={v => (v === 0 ? 'Always' : `${v}s`)}
                                    disabled={!canEdit}
                                    ariaLabel="Stay visible"
                                    onChange={v => onPatch(c => { c.launcher.teaserDurationSecs = v; return c; })}
                                />
                            </div>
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

                        <div className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-tertiary)] px-md">
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                                Show unread count badge when popup hides
                            </span>
                            <ToggleSwitch
                                size="sm"
                                active={l.showUnreadBadge !== false}
                                disabled={!canEdit}
                                aria-label="Show unread count badge"
                                onToggle={() => onPatch(c => { c.launcher.showUnreadBadge = c.launcher.showUnreadBadge === false; return c; })}
                            />
                        </div>
                    </>
                )}
            </Card>

            {/* 3. Motion & interactions */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-md">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Motion & interactions</h3>
                    <div className="flex items-center gap-xs">
                        <Button variant="outline" size="default" onClick={replayEntrance}>
                            <RotateCcw style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                            Replay
                        </Button>
                        <Button variant="outline" size="default" onClick={triggerClick}>
                            <Zap style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                            Test click
                        </Button>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Idle animation</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Idle animation"
                            icon={IDLE_OPTS.find(o => o.value === l.idleAnimation)?.icon}
                            disabled={!canEdit}
                            value={l.idleAnimation}
                            options={IDLE_OPTS}
                            onChange={val => onPatch(c => { c.launcher.idleAnimation = val as LauncherIdleAnimation; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Entrance animation</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Entrance animation"
                            icon={ENTRANCE_OPTS.find(o => o.value === l.entranceAnimation)?.icon}
                            disabled={!canEdit}
                            value={l.entranceAnimation}
                            options={ENTRANCE_OPTS}
                            onChange={val => {
                                onPatch(c => { c.launcher.entranceAnimation = val as LauncherEntranceAnimation; return c; });
                                window.setTimeout(replayEntrance, 30);
                            }}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Hover reaction</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Hover reaction"
                            icon={HOVER_OPTS.find(o => o.value === l.hoverEffect)?.icon}
                            disabled={!canEdit}
                            value={l.hoverEffect}
                            options={HOVER_OPTS}
                            onChange={val => onPatch(c => { c.launcher.hoverEffect = val as LauncherHoverEffect; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Click reaction</span>
                        <Dropdown
                            trigger="button"
                            size="md"
                            select="single"
                            aria-label="Click reaction"
                            icon={CLICK_OPTS.find(o => o.value === l.clickEffect)?.icon}
                            disabled={!canEdit}
                            value={l.clickEffect}
                            options={CLICK_OPTS}
                            onChange={val => {
                                onPatch(c => { c.launcher.clickEffect = val as LauncherClickEffect; return c; });
                                window.setTimeout(triggerClick, 30);
                            }}
                        />
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Speed</span>
                        <ElasticSlider
                            min={0.5}
                            max={2}
                            step={0.1}
                            value={l.motionSpeed}
                            formatValue={v => `${v.toFixed(1)}x`}
                            disabled={!canEdit}
                            ariaLabel="Animation speed"
                            onChange={v => onPatch(c => { c.launcher.motionSpeed = v; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Intensity</span>
                        <ElasticSlider
                            min={0.5}
                            max={1.5}
                            step={0.1}
                            value={l.motionIntensity}
                            formatValue={v => (v <= 0.7 ? 'Subtle' : v >= 1.3 ? 'Strong' : 'Normal')}
                            disabled={!canEdit}
                            ariaLabel="Animation intensity"
                            onChange={v => onPatch(c => { c.launcher.motionIntensity = v; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Entrance delay</span>
                        <ElasticSlider
                            min={0}
                            max={5}
                            step={0.5}
                            value={l.entranceDelaySecs}
                            formatValue={v => `${v.toFixed(1)}s`}
                            disabled={!canEdit}
                            ariaLabel="Entrance delay"
                            onChange={v => onPatch(c => { c.launcher.entranceDelaySecs = v; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Loop pause</span>
                        <ElasticSlider
                            min={0}
                            max={8}
                            step={1}
                            value={l.loopDelaySecs}
                            formatValue={v => (v === 0 ? 'None' : `${v}s`)}
                            disabled={!canEdit}
                            ariaLabel="Loop pause"
                            onChange={v => onPatch(c => { c.launcher.loopDelaySecs = v; return c; })}
                        />
                    </div>
                </div>

                {l.hoverEffect === 'magnetic' && (
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Magnetic pull</span>
                        <ElasticSlider
                            min={0.1}
                            max={0.5}
                            step={0.05}
                            value={l.magneticStrength}
                            formatValue={v => `${Math.round(v * 100)}%`}
                            disabled={!canEdit}
                            ariaLabel="Magnetic pull"
                            onChange={v => onPatch(c => { c.launcher.magneticStrength = v; return c; })}
                        />
                    </div>
                )}
            </Card>

            {/* 4. Screen position */}
            <Card variant="plain" padding="lg" className="gap-md">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Screen position</h3>
                <div className="grid items-center gap-lg md:grid-cols-2">
                    <div className="relative h-32 w-full rounded-md bg-[var(--bg-tertiary)]">
                        <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center gap-xs text-xs text-[var(--text-muted)]">
                            <span>Viewport</span>
                            <code className="font-mono">{l.vertical}-{l.horizontal} ({l.offsetX}px, {l.offsetY}px)</code>
                        </div>
                        {CORNERS.map(corner => {
                            const active = l.horizontal === corner.h && l.vertical === corner.v;
                            return (
                                <button
                                    key={`${corner.v}-${corner.h}`}
                                    type="button"
                                    disabled={!canEdit}
                                    aria-label={corner.label}
                                    title={corner.label}
                                    onClick={() => onPatch(c => {
                                        c.launcher.horizontal = corner.h;
                                        c.launcher.vertical = corner.v;
                                        return c;
                                    })}
                                    className={`state-layer absolute flex h-[var(--control-h-sm)] w-[var(--control-h-sm)] cursor-pointer items-center justify-center rounded-md transition-colors ${corner.posCls} ${
                                        active
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]'
                                            : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                                    }`}
                                >
                                    <span className={`h-2 w-2 rounded-full ${active ? 'bg-[var(--accent-contrast)]' : 'bg-[var(--text-muted)]'}`} />
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-col justify-center gap-md">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Horizontal offset (X)</span>
                            <ElasticSlider
                                min={8}
                                max={64}
                                value={l.offsetX}
                                formatValue={v => `${v}px`}
                                disabled={!canEdit}
                                ariaLabel="Horizontal offset"
                                onChange={v => onPatch(c => { c.launcher.offsetX = v; return c; })}
                            />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-secondary)]">Vertical offset (Y)</span>
                            <ElasticSlider
                                min={8}
                                max={64}
                                value={l.offsetY}
                                formatValue={v => `${v}px`}
                                disabled={!canEdit}
                                ariaLabel="Vertical offset"
                                onChange={v => onPatch(c => { c.launcher.offsetY = v; return c; })}
                            />
                        </div>
                    </div>
                </div>
            </Card>
        </div>
    );
}
