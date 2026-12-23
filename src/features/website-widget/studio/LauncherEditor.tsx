import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { LAUNCHER_ICON_OPTIONS, LauncherIcon } from './WidgetIcons';
import type {
    LauncherBadgeTone,
    LauncherClickEffect,
    LauncherEntranceAnimation,
    LauncherHoverEffect,
    LauncherIdleAnimation,
    LauncherShape,
    WidgetStudioConfig,
} from './types';
import './launcherMotion.css';

const SHAPE_OPTIONS: Array<{ id: LauncherShape; label: string; radiusCls: string; glyphCls: string }> = [
    { id: 'circle', label: 'Circle', radiusCls: 'rounded-full', glyphCls: 'h-3.5 w-3.5 rounded-full' },
    { id: 'rounded', label: 'Rounded', radiusCls: 'rounded-lg', glyphCls: 'h-3.5 w-3.5 rounded-[4px]' },
    { id: 'square', label: 'Square', radiusCls: 'rounded-sm', glyphCls: 'h-3.5 w-3.5 rounded-[2px]' },
    { id: 'pill', label: 'Pill', radiusCls: 'rounded-full px-md', glyphCls: 'h-3 w-6 rounded-full' },
];

const BADGE_SWATCHES: Array<{ id: LauncherBadgeTone; label: string; cssVar: string }> = [
    { id: 'danger', label: 'Red', cssVar: 'var(--status-error)' },
    { id: 'success', label: 'Green', cssVar: 'var(--status-success)' },
    { id: 'warning', label: 'Amber', cssVar: 'var(--status-warning)' },
    { id: 'info', label: 'Blue', cssVar: 'var(--status-info)' },
    { id: 'accent', label: 'Accent', cssVar: 'var(--accent-color)' },
];

const IDLE_OPTS: Array<{ value: LauncherIdleAnimation; label: string }> = [
    { value: 'none', label: 'None — Stay still' },
    { value: 'ripple', label: 'Ripple — Sonar wave ring' },
    { value: 'pulse', label: 'Pulse — Soft breathing' },
    { value: 'float', label: 'Float — Gentle bob' },
    { value: 'glow', label: 'Glow — Accent aura' },
    { value: 'bounce', label: 'Bounce — Playful hop' },
    { value: 'swing', label: 'Swing — Pendulum sway' },
    { value: 'beat', label: 'Heartbeat — Double throb' },
];

const ENTRANCE_OPTS: Array<{ value: LauncherEntranceAnimation; label: string }> = [
    { value: 'none', label: 'None — Instant' },
    { value: 'popup', label: 'Pop up — Rise & bounce' },
    { value: 'slide', label: 'Slide in — From edge' },
    { value: 'fade', label: 'Fade — Soft reveal' },
    { value: 'zoom', label: 'Zoom — Scale in' },
    { value: 'elastic', label: 'Elastic — Spring snap' },
];

const HOVER_OPTS: Array<{ value: LauncherHoverEffect; label: string }> = [
    { value: 'none', label: 'None — Static hover' },
    { value: 'magnetic', label: 'Magnetic — Follows cursor' },
    { value: 'scale', label: 'Scale — Smooth lift' },
    { value: 'bounce', label: 'Lift — Upward hop' },
    { value: 'tilt', label: 'Tilt — Playful lean' },
    { value: 'glow', label: 'Glow — Bright halo' },
];

const CLICK_OPTS: Array<{ value: LauncherClickEffect; label: string }> = [
    { value: 'none', label: 'None — No burst' },
    { value: 'ripple', label: 'Ripple — Shockwave ring' },
    { value: 'pop', label: 'Pop — Tactile press' },
    { value: 'shake', label: 'Shake — Quick alert' },
    { value: 'flip', label: 'Flip — 3D spin' },
];

const CORNERS = [
    { h: 'left', v: 'top', label: 'Top left', posCls: 'left-sm top-sm' },
    { h: 'right', v: 'top', label: 'Top right', posCls: 'right-sm top-sm' },
    { h: 'left', v: 'bottom', label: 'Bottom left', posCls: 'left-sm bottom-sm' },
    { h: 'right', v: 'bottom', label: 'Bottom right', posCls: 'right-sm bottom-sm' },
] as const;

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
    const sizePx = Math.max(36, Math.min(72, l.sizePx || (l.size === 'sm' ? 40 : l.size === 'lg' ? 56 : 48)));
    const iconPx = Math.round(sizePx * 0.42);
    const shapeMeta = SHAPE_OPTIONS.find(s => s.id === l.shape) ?? SHAPE_OPTIONS[0];
    const badgeVar = (BADGE_SWATCHES.find(s => s.id === l.badgeColor) ?? BADGE_SWATCHES[0]).cssVar;

    const stageRef = useRef<HTMLDivElement>(null);
    const [mag, setMag] = useState({ x: 0, y: 0 });
    const [enterKey, setEnterKey] = useState(0);
    const [entering, setEntering] = useState(false);
    const [burstKey, setBurstKey] = useState(0);
    const [bursting, setBursting] = useState(false);
    const [teaserVisible, setTeaserVisible] = useState(l.showTeaser);
    const enterTimer = useRef<number | null>(null);
    const burstTimer = useRef<number | null>(null);
    const teaserTimer = useRef<number | null>(null);

    useEffect(() => {
        setTeaserVisible(l.showTeaser);
    }, [l.showTeaser]);

    useEffect(() => () => {
        if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
        if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
        if (teaserTimer.current !== null) window.clearTimeout(teaserTimer.current);
    }, []);

    const motionVars = {
        '--cw-spd': String(l.motionSpeed || 1),
        '--cw-amp': String(l.motionIntensity || 1),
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
        if (l.clickEffect === 'none') return;
        setBurstKey(k => k + 1);
        setBursting(true);
        if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
        burstTimer.current = window.setTimeout(() => setBursting(false), 540);
    };

    const previewTeaser = () => {
        setTeaserVisible(false);
        if (teaserTimer.current !== null) window.clearTimeout(teaserTimer.current);
        window.setTimeout(() => {
            setTeaserVisible(true);
            if (l.teaserDurationSecs > 0) {
                teaserTimer.current = window.setTimeout(
                    () => setTeaserVisible(false),
                    Math.min(l.teaserDurationSecs, 12) * 1000,
                );
            }
        }, 180);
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
            {/* 1. Chat bubble & live interactive preview inside ONE container */}
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                    <div>
                        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Chat bubble</h2>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Preview, icon, shape, size, and notification dot together in one studio box.
                        </p>
                    </div>
                    <div className="flex items-center gap-xs">
                        <Badge tone="neutral" size="sm">{sizePx}px</Badge>
                        <Badge tone="neutral" size="sm">{shapeMeta.label}</Badge>
                        <Badge tone={l.animatedIcon ? 'success' : 'neutral'} size="sm" dot={l.animatedIcon}>
                            {l.animatedIcon ? 'Animated' : 'Static'}
                        </Badge>
                    </div>
                </div>

                <div
                    ref={stageRef}
                    onPointerMove={handleStageMove}
                    onPointerLeave={() => { if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 }); }}
                    className="cw-stage-grid relative flex min-h-48 w-full flex-col items-center justify-center overflow-hidden rounded-md p-xl"
                >
                    <span className="pointer-events-none absolute left-md top-sm flex items-center gap-xs text-xs text-[var(--text-muted)]">
                        <Lucide.Sparkles size={12} aria-hidden="true" />
                        {l.hoverEffect === 'magnetic' ? 'Move cursor to pull · Click to burst' : 'Hover & click to test live'}
                    </span>

                    <div className="flex flex-col items-end gap-sm">
                        {teaserVisible && (
                            <div className="animate-pop flex max-w-xs items-center gap-sm rounded-lg bg-[var(--bg-secondary)] px-md py-sm text-xs text-[var(--text-primary)] shadow-[var(--shadow-md)]">
                                <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: badgeVar }}
                                    aria-hidden="true"
                                />
                                <span className="truncate">{l.teaserMessage || 'Hi! How can we help?'}</span>
                            </div>
                        )}

                        <div
                            className="cw-l-mag"
                            style={{
                                ...motionVars,
                                transform: l.hoverEffect === 'magnetic' ? `translate3d(${mag.x}px, ${mag.y}px, 0)` : undefined,
                            }}
                        >
                            <button
                                key={`l-${enterKey}`}
                                type="button"
                                onClick={triggerClick}
                                style={{
                                    ...motionVars,
                                    height: sizePx,
                                    minWidth: sizePx,
                                }}
                                className={`cw-l-btn relative flex cursor-pointer items-center justify-center gap-xs bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-lg)] ${shapeMeta.radiusCls} ${idleCls} ${enterCls} ${hoverCls} ${clickCls}`}
                                aria-label="Test live launcher button"
                            >
                                <LauncherIcon id={l.icon} size={iconPx} animated={l.animatedIcon} />
                                {l.shape === 'pill' && (
                                    <span className="whitespace-nowrap text-xs font-semibold">
                                        {l.label || 'Chat with us'}
                                    </span>
                                )}
                                {l.showUnreadBadge && (
                                    <span
                                        className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full px-xs text-2xs font-semibold text-[var(--bg-primary)]"
                                        style={{ backgroundColor: badgeVar }}
                                    >
                                        {l.badgeCount > 0 ? l.badgeCount : ''}
                                    </span>
                                )}
                                {bursting && l.clickEffect === 'ripple' && (
                                    <span key={`r-${burstKey}`} className="cw-l-burst-ring" aria-hidden="true" />
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="pointer-events-none absolute bottom-sm right-md flex items-center gap-xs text-xs text-[var(--text-muted)]">
                        <span>{l.idleAnimation}</span>
                        <span>·</span>
                        <span>{l.hoverEffect}</span>
                        <span>·</span>
                        <span>{l.clickEffect}</span>
                    </div>
                </div>

                {/* Controls grouped neatly inside the same Chat bubble box */}
                <div className="grid gap-lg md:grid-cols-2">
                    <div className="flex flex-col gap-md">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Icon glyph</span>
                            <div className="grid grid-cols-6 gap-xs">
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
                                            className={`state-layer flex h-10 cursor-pointer items-center justify-center rounded-md transition-colors ${
                                                selected
                                                    ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                    : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                            }`}
                                        >
                                            <LauncherIcon id={id} size={17} animated={l.animatedIcon} />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Shape</span>
                            <div className="grid grid-cols-4 gap-xs">
                                {SHAPE_OPTIONS.map(shape => {
                                    const selected = l.shape === shape.id;
                                    return (
                                        <button
                                            key={shape.id}
                                            type="button"
                                            disabled={!canEdit}
                                            aria-pressed={selected}
                                            onClick={() => onPatch(c => { c.launcher.shape = shape.id; return c; })}
                                            className={`state-layer flex cursor-pointer flex-col items-center gap-xs rounded-md py-sm transition-colors ${
                                                selected
                                                    ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                    : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                            }`}
                                        >
                                            <span className={`bg-[var(--accent-color)] ${shape.glyphCls}`} aria-hidden="true" />
                                            <span className="text-xs font-medium">{shape.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {l.shape === 'pill' && (
                            <Input
                                label="Pill label"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                leftIcon={<Lucide.MessageSquare size={14} aria-hidden="true" />}
                                value={l.label}
                                disabled={!canEdit}
                                placeholder="Chat with us"
                                onChange={e => onPatch(c => { c.launcher.label = e.target.value; return c; })}
                            />
                        )}
                    </div>

                    <div className="flex flex-col gap-md">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Bubble size</span>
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

                        <div className="flex items-center justify-between gap-md rounded-md bg-[var(--bg-tertiary)] px-md py-sm">
                            <span className="text-xs font-medium text-[var(--text-primary)]">Animated SVG icon</span>
                            <ToggleSwitch
                                size="sm"
                                active={l.animatedIcon}
                                disabled={!canEdit}
                                aria-label="Toggle animated SVG icon"
                                onToggle={() => onPatch(c => { c.launcher.animatedIcon = !c.launcher.animatedIcon; return c; })}
                            />
                        </div>

                        <div className="flex flex-col gap-sm rounded-md bg-[var(--bg-tertiary)] px-md py-sm">
                            <div className="flex items-center justify-between gap-md">
                                <span className="text-xs font-medium text-[var(--text-primary)]">Notification dot / badge</span>
                                <ToggleSwitch
                                    size="sm"
                                    active={l.showUnreadBadge}
                                    disabled={!canEdit}
                                    aria-label="Toggle notification badge"
                                    onToggle={() => onPatch(c => { c.launcher.showUnreadBadge = !c.launcher.showUnreadBadge; return c; })}
                                />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-sm">
                                <div className="flex items-center gap-xs">
                                    {BADGE_SWATCHES.map(swatch => {
                                        const active = l.badgeColor === swatch.id;
                                        return (
                                            <button
                                                key={swatch.id}
                                                type="button"
                                                disabled={!canEdit}
                                                title={swatch.label}
                                                aria-label={`Popup color ${swatch.label}`}
                                                onClick={() => onPatch(c => { c.launcher.badgeColor = swatch.id; return c; })}
                                                className={`h-5 w-5 cursor-pointer rounded-full transition-transform ${
                                                    active ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-tertiary)]' : ''
                                                }`}
                                                style={{ backgroundColor: swatch.cssVar }}
                                            />
                                        );
                                    })}
                                </div>
                                <div className="flex items-center gap-xs">
                                    {[0, 1, 2, 3].map(num => (
                                        <button
                                            key={num}
                                            type="button"
                                            disabled={!canEdit}
                                            onClick={() => onPatch(c => { c.launcher.badgeCount = num; return c; })}
                                            className={`h-6 min-w-6 cursor-pointer rounded-sm px-xs text-2xs font-medium transition-colors ${
                                                l.badgeCount === num
                                                    ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                    : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                                            }`}
                                        >
                                            {num === 0 ? 'Dot' : num}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            {/* 2. Auto-trigger greeting card */}
            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Auto-trigger greeting</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Pop up a proactive welcome bubble automatically after a short delay.
                        </p>
                    </div>
                    <div className="flex items-center gap-sm">
                        <Button variant="outline" size="sm" onClick={previewTeaser}>
                            <Lucide.Play size={12} aria-hidden="true" />
                            Preview
                        </Button>
                        <ToggleSwitch
                            size="sm"
                            active={l.showTeaser}
                            disabled={!canEdit}
                            aria-label="Toggle auto-trigger greeting"
                            onToggle={() => onPatch(c => { c.launcher.showTeaser = !c.launcher.showTeaser; return c; })}
                        />
                    </div>
                </div>

                <div className="grid gap-md md:grid-cols-2">
                    <Input
                        label="Greeting message"
                        labelPosition="stacked"
                        sizeVariant="sm"
                        leftIcon={<Lucide.Sparkles size={14} aria-hidden="true" />}
                        value={l.teaserMessage}
                        disabled={!canEdit}
                        placeholder="Hi! Need help choosing a plan?"
                        onChange={e => onPatch(c => { c.launcher.teaserMessage = e.target.value; return c; })}
                    />
                    <div className="grid gap-md sm:grid-cols-2">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Show after delay</span>
                            <ElasticSlider
                                min={1}
                                max={30}
                                value={l.teaserDelaySecs}
                                formatValue={v => `${v}s`}
                                disabled={!canEdit}
                                ariaLabel="Auto-trigger delay"
                                onChange={v => onPatch(c => { c.launcher.teaserDelaySecs = v; return c; })}
                            />
                        </div>
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Stay visible</span>
                            <ElasticSlider
                                min={0}
                                max={60}
                                step={2}
                                value={l.teaserDurationSecs}
                                formatValue={v => (v === 0 ? 'Always' : `${v}s`)}
                                disabled={!canEdit}
                                ariaLabel="Auto-trigger duration"
                                onChange={v => onPatch(c => { c.launcher.teaserDurationSecs = v; return c; })}
                            />
                        </div>
                    </div>
                </div>
            </Card>

            {/* 3. Animation & timing (compact Dropdowns + delay/speed sliders) */}
            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Animation & timing</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Pick compact idle & entrance presets and fine-tune speed, delay, and pause.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={replayEntrance}>
                        <Lucide.RotateCcw size={13} aria-hidden="true" />
                        Replay entrance
                    </Button>
                </div>

                <div className="grid gap-md sm:grid-cols-2">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Idle animation</span>
                        <Dropdown
                            trigger="button"
                            size="sm"
                            select="single"
                            aria-label="Idle animation"
                            disabled={!canEdit}
                            value={l.idleAnimation}
                            options={IDLE_OPTS}
                            onChange={val => onPatch(c => { c.launcher.idleAnimation = val as LauncherIdleAnimation; return c; })}
                        />
                    </div>
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Entrance animation</span>
                        <Dropdown
                            trigger="button"
                            size="sm"
                            select="single"
                            aria-label="Entrance animation"
                            disabled={!canEdit}
                            value={l.entranceAnimation}
                            options={ENTRANCE_OPTS}
                            onChange={val => {
                                onPatch(c => { c.launcher.entranceAnimation = val as LauncherEntranceAnimation; return c; });
                                window.setTimeout(replayEntrance, 30);
                            }}
                        />
                    </div>
                </div>

                <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-4">
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Speed</span>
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
                        <span className="text-xs font-medium text-[var(--text-muted)]">Intensity</span>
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
                        <span className="text-xs font-medium text-[var(--text-muted)]">Entrance delay</span>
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
                        <span className="text-xs font-medium text-[var(--text-muted)]">Loop pause</span>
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
            </Card>

            {/* 4. Hover reaction & Click reaction as TWO SEPARATE clean cards */}
            <div className="grid gap-lg sm:grid-cols-2">
                <Card variant="plain" padding="lg" className="gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Hover reaction</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            How the button responds when a visitor moves their cursor near it.
                        </p>
                    </div>
                    <Dropdown
                        trigger="button"
                        size="sm"
                        select="single"
                        aria-label="Hover reaction"
                        disabled={!canEdit}
                        value={l.hoverEffect}
                        options={HOVER_OPTS}
                        onChange={val => onPatch(c => { c.launcher.hoverEffect = val as LauncherHoverEffect; return c; })}
                    />
                    {l.hoverEffect === 'magnetic' && (
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Magnetic pull</span>
                            <ElasticSlider
                                min={0.1}
                                max={0.5}
                                step={0.05}
                                value={l.magneticStrength}
                                formatValue={v => `${Math.round(v * 100)}%`}
                                disabled={!canEdit}
                                ariaLabel="Magnetic strength"
                                onChange={v => onPatch(c => { c.launcher.magneticStrength = v; return c; })}
                            />
                        </div>
                    )}
                </Card>

                <Card variant="plain" padding="lg" className="gap-md">
                    <div className="flex items-start justify-between gap-sm">
                        <div>
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Click reaction</h3>
                            <p className="mt-xs text-xs text-[var(--text-secondary)]">
                                Burst feedback played the moment a visitor clicks.
                            </p>
                        </div>
                        <Button variant="outline" size="sm" onClick={triggerClick}>
                            <Lucide.Zap size={12} aria-hidden="true" />
                            Test
                        </Button>
                    </div>
                    <Dropdown
                        trigger="button"
                        size="sm"
                        select="single"
                        aria-label="Click reaction"
                        disabled={!canEdit}
                        value={l.clickEffect}
                        options={CLICK_OPTS}
                        onChange={val => {
                            onPatch(c => { c.launcher.clickEffect = val as LauncherClickEffect; return c; });
                            window.setTimeout(triggerClick, 30);
                        }}
                    />
                </Card>
            </div>

            {/* 5. Screen position card */}
            <Card variant="plain" padding="lg" className="gap-md">
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Screen position</h3>
                    <p className="mt-xs text-xs text-[var(--text-secondary)]">
                        Click a viewport corner or drag the floating button directly.
                    </p>
                </div>

                <div className="grid items-center gap-lg sm:grid-cols-2">
                    <div className="relative h-36 w-full rounded-md bg-[var(--bg-tertiary)] p-sm">
                        <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center gap-xs text-xs text-[var(--text-muted)]">
                            <span>Website viewport</span>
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
                                    className={`state-layer absolute flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${corner.posCls} ${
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

                    <div className="flex flex-col gap-md">
                        <div className="flex flex-col gap-xs">
                            <span className="text-xs font-medium text-[var(--text-muted)]">Horizontal offset (X)</span>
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
                            <span className="text-xs font-medium text-[var(--text-muted)]">Vertical offset (Y)</span>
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
