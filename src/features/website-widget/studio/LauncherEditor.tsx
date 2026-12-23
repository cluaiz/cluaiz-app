import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { LAUNCHER_ICON_OPTIONS, LauncherIcon } from './WidgetIcons';
import type {
    LauncherClickEffect,
    LauncherEntranceAnimation,
    LauncherHoverEffect,
    LauncherIdleAnimation,
    LauncherShape,
    LauncherSize,
    WidgetStudioConfig,
} from './types';
import './launcherMotion.css';

const SIZE_META: Record<LauncherSize, { label: string; px: number; icon: number; cls: string }> = {
    sm: { label: 'Small', px: 40, icon: 16, cls: 'h-10 min-w-10' },
    md: { label: 'Medium', px: 48, icon: 20, cls: 'h-12 min-w-12' },
    lg: { label: 'Large', px: 56, icon: 22, cls: 'h-14 min-w-14' },
};

const SHAPE_OPTIONS: Array<{ id: LauncherShape; label: string; radiusCls: string; glyphCls: string }> = [
    { id: 'circle', label: 'Circle', radiusCls: 'rounded-full', glyphCls: 'h-4 w-4 rounded-full' },
    { id: 'rounded', label: 'Rounded', radiusCls: 'rounded-lg', glyphCls: 'h-4 w-4 rounded-[5px]' },
    { id: 'square', label: 'Square', radiusCls: 'rounded-sm', glyphCls: 'h-4 w-4 rounded-[2px]' },
    { id: 'pill', label: 'Pill', radiusCls: 'rounded-full px-md', glyphCls: 'h-3.5 w-7 rounded-full' },
];

const IDLE_OPTIONS: Array<{ id: LauncherIdleAnimation; label: string; desc: string }> = [
    { id: 'none', label: 'None', desc: 'Stay still' },
    { id: 'ripple', label: 'Ripple', desc: 'Sonar wave ring' },
    { id: 'pulse', label: 'Pulse', desc: 'Soft breathing' },
    { id: 'float', label: 'Float', desc: 'Gentle hover bob' },
    { id: 'glow', label: 'Glow', desc: 'Accent aura' },
    { id: 'bounce', label: 'Bounce', desc: 'Playful hop' },
    { id: 'swing', label: 'Swing', desc: 'Pendulum sway' },
    { id: 'beat', label: 'Heartbeat', desc: 'Double throb' },
];

const ENTRANCE_OPTIONS: Array<{ id: LauncherEntranceAnimation; label: string; desc: string }> = [
    { id: 'none', label: 'None', desc: 'Instant' },
    { id: 'popup', label: 'Pop up', desc: 'Rise & bounce' },
    { id: 'slide', label: 'Slide in', desc: 'From edge' },
    { id: 'fade', label: 'Fade', desc: 'Soft reveal' },
    { id: 'zoom', label: 'Zoom', desc: 'Scale in' },
    { id: 'elastic', label: 'Elastic', desc: 'Spring snap' },
];

const HOVER_OPTIONS: Array<{ id: LauncherHoverEffect; label: string; desc: string }> = [
    { id: 'none', label: 'None', desc: 'No reaction' },
    { id: 'magnetic', label: 'Magnetic', desc: 'Follows cursor' },
    { id: 'scale', label: 'Scale', desc: 'Smooth lift' },
    { id: 'bounce', label: 'Lift', desc: 'Upward hop' },
    { id: 'tilt', label: 'Tilt', desc: 'Playful lean' },
    { id: 'glow', label: 'Glow', desc: 'Bright halo' },
];

const CLICK_OPTIONS: Array<{ id: LauncherClickEffect; label: string; desc: string }> = [
    { id: 'none', label: 'None', desc: 'No burst' },
    { id: 'ripple', label: 'Ripple', desc: 'Shockwave ring' },
    { id: 'pop', label: 'Pop', desc: 'Tactile press' },
    { id: 'shake', label: 'Shake', desc: 'Quick alert' },
    { id: 'flip', label: 'Flip', desc: '3D spin' },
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
    const sizeMeta = SIZE_META[l.size] ?? SIZE_META.md;
    const shapeMeta = SHAPE_OPTIONS.find(s => s.id === l.shape) ?? SHAPE_OPTIONS[0];
    const stageRef = useRef<HTMLDivElement>(null);
    const [mag, setMag] = useState({ x: 0, y: 0 });
    const [enterKey, setEnterKey] = useState(0);
    const [entering, setEntering] = useState(false);
    const [burstKey, setBurstKey] = useState(0);
    const [bursting, setBursting] = useState(false);
    const enterTimer = useRef<number | null>(null);
    const burstTimer = useRef<number | null>(null);

    const motionVars = {
        '--cw-spd': String(l.motionSpeed || 1),
        '--cw-amp': String(l.motionIntensity || 1),
    } as CSSProperties;

    const replayEntrance = () => {
        setEnterKey(k => k + 1);
        setEntering(true);
        if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
        enterTimer.current = window.setTimeout(() => setEntering(false), Math.round(700 / (l.motionSpeed || 1)));
    };

    const triggerClick = () => {
        if (l.clickEffect === 'none') return;
        setBurstKey(k => k + 1);
        setBursting(true);
        if (burstTimer.current !== null) window.clearTimeout(burstTimer.current);
        burstTimer.current = window.setTimeout(() => setBursting(false), 540);
    };

    const handleStageMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (l.hoverEffect !== 'magnetic' || !stageRef.current) return;
        const rect = stageRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 140) {
            if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 });
            return;
        }
        const strength = 0.28 * (l.motionIntensity || 1);
        setMag({
            x: Math.max(-24, Math.min(24, dx * strength)),
            y: Math.max(-18, Math.min(18, dy * strength)),
        });
    };

    const resetMag = () => {
        if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 });
    };

    const idleCls = !entering && !bursting && l.idleAnimation !== 'none' ? `cw-l-idle-${l.idleAnimation}` : '';
    const enterCls = entering && l.entranceAnimation !== 'none' ? `cw-l-enter-${l.entranceAnimation}` : '';
    const hoverCls = l.hoverEffect !== 'none' && l.hoverEffect !== 'magnetic' ? `cw-l-hover-${l.hoverEffect}` : '';
    const clickCls = bursting && l.clickEffect !== 'none' && l.clickEffect !== 'ripple' ? `cw-l-click-${l.clickEffect}` : '';

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-lg pb-2xl">
            <Card variant="plain" padding="md" className="gap-md">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                    <div className="flex flex-wrap items-center gap-xs">
                        <span className="text-lg font-semibold text-[var(--text-primary)]">Launcher studio</span>
                        <Badge tone="neutral" size="sm">{sizeMeta.px}px</Badge>
                        <Badge tone="neutral" size="sm">{shapeMeta.label}</Badge>
                        <Badge tone={l.animatedIcon ? 'success' : 'neutral'} size="sm" dot={l.animatedIcon}>
                            {l.animatedIcon ? 'Animated icon' : 'Static icon'}
                        </Badge>
                    </div>
                    <Button variant="outline" size="sm" onClick={replayEntrance}>
                        <Lucide.RotateCcw size={14} aria-hidden="true" />
                        Replay entrance
                    </Button>
                </div>

                <div
                    ref={stageRef}
                    onPointerMove={handleStageMove}
                    onPointerLeave={resetMag}
                    className="cw-stage-grid relative flex min-h-52 w-full flex-col items-center justify-center overflow-hidden rounded-md p-xl"
                >
                    <div className="pointer-events-none absolute left-md top-md flex items-center gap-xs text-xs text-[var(--text-muted)]">
                        <Lucide.Sparkles size={12} aria-hidden="true" />
                        <span>
                            {l.hoverEffect === 'magnetic'
                                ? 'Move cursor near button to feel magnetic pull · Click to test burst'
                                : 'Hover and click the launcher to test real-time motion'}
                        </span>
                    </div>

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
                            style={motionVars}
                            className={`cw-l-btn relative flex cursor-pointer items-center justify-center gap-xs bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-lg)] ${sizeMeta.cls} ${shapeMeta.radiusCls} ${idleCls} ${enterCls} ${hoverCls} ${clickCls}`}
                            aria-label="Test live launcher animation"
                        >
                            <LauncherIcon id={l.icon} size={sizeMeta.icon} animated={l.animatedIcon} />
                            {l.shape === 'pill' && (
                                <span className="whitespace-nowrap text-xs font-semibold">
                                    {l.label || 'Chat with us'}
                                </span>
                            )}
                            {l.showUnreadBadge && (
                                <span className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--status-error)] px-xs text-2xs font-semibold text-[var(--bg-primary)]">
                                    1
                                </span>
                            )}
                            {bursting && l.clickEffect === 'ripple' && (
                                <span key={`r-${burstKey}`} className="cw-l-burst-ring" aria-hidden="true" />
                            )}
                        </button>
                    </div>

                    <div className="pointer-events-none absolute bottom-sm right-md flex items-center gap-xs text-xs text-[var(--text-muted)]">
                        <span>Idle: {l.idleAnimation}</span>
                        <span>·</span>
                        <span>Hover: {l.hoverEffect}</span>
                        <span>·</span>
                        <span>Click: {l.clickEffect}</span>
                    </div>
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-start justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Icon & animated SVG</h3>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Pick a launcher glyph and toggle live animated icon motion on or off.
                        </p>
                    </div>
                    <Badge tone={l.animatedIcon ? 'accent' : 'neutral'} size="sm">
                        {l.animatedIcon ? 'Motion ON' : 'Static'}
                    </Badge>
                </div>

                <div className="grid grid-cols-2 gap-sm sm:grid-cols-3">
                    {LAUNCHER_ICON_OPTIONS.map(({ id, label }) => {
                        const selected = l.icon === id;
                        return (
                            <button
                                key={id}
                                type="button"
                                disabled={!canEdit}
                                aria-pressed={selected}
                                onClick={() => onPatch(c => { c.launcher.icon = id; return c; })}
                                className={`state-layer flex items-center gap-sm rounded-md px-md py-sm text-left transition-colors ${
                                    selected
                                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                        : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                                }`}
                            >
                                <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
                                        selected
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                            : 'bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                    }`}
                                >
                                    <LauncherIcon id={id} size={16} animated={l.animatedIcon} />
                                </span>
                                <span className="flex min-w-0 flex-1 items-center justify-between gap-xs">
                                    <span className="truncate text-sm font-medium">{label}</span>
                                    {selected && <Lucide.Check size={14} className="text-[var(--accent-color)]" aria-hidden="true" />}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="grid gap-sm sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-md rounded-md bg-[var(--bg-tertiary)] px-md py-sm">
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--text-primary)]">Animated SVG icon</div>
                            <div className="text-xs text-[var(--text-secondary)]">Subtle live motion inside the button icon.</div>
                        </div>
                        <ToggleSwitch
                            size="sm"
                            active={l.animatedIcon}
                            disabled={!canEdit}
                            aria-label="Toggle animated SVG icon"
                            onToggle={() => onPatch(c => { c.launcher.animatedIcon = !c.launcher.animatedIcon; return c; })}
                        />
                    </div>
                    <div className="flex items-center justify-between gap-md rounded-md bg-[var(--bg-tertiary)] px-md py-sm">
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--text-primary)]">Unread count badge</div>
                            <div className="text-xs text-[var(--text-secondary)]">Show a red dot when replies arrive.</div>
                        </div>
                        <ToggleSwitch
                            size="sm"
                            active={l.showUnreadBadge}
                            disabled={!canEdit}
                            aria-label="Toggle unread count badge"
                            onToggle={() => onPatch(c => { c.launcher.showUnreadBadge = !c.launcher.showUnreadBadge; return c; })}
                        />
                    </div>
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-md">
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Shape & size</h3>
                    <p className="mt-xs text-sm text-[var(--text-secondary)]">
                        Choose button geometry and scale to match your website header and footer.
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-sm sm:grid-cols-4">
                    {SHAPE_OPTIONS.map(shape => {
                        const selected = l.shape === shape.id;
                        return (
                            <button
                                key={shape.id}
                                type="button"
                                disabled={!canEdit}
                                aria-pressed={selected}
                                onClick={() => onPatch(c => { c.launcher.shape = shape.id; return c; })}
                                className={`state-layer flex flex-col items-center gap-sm rounded-md px-md py-md transition-colors ${
                                    selected
                                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                        : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                }`}
                            >
                                <span className={`bg-[var(--accent-color)] ${shape.glyphCls}`} aria-hidden="true" />
                                <span className="text-sm font-medium">{shape.label}</span>
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-muted)]">Launcher size</span>
                    <Tabs
                        variant="segment"
                        size="sm"
                        value={l.size}
                        onChange={val => onPatch(c => { c.launcher.size = val as LauncherSize; return c; })}
                        items={[
                            { id: 'sm', label: 'Small · 40px' },
                            { id: 'md', label: 'Medium · 48px' },
                            { id: 'lg', label: 'Large · 56px' },
                        ]}
                    />
                </div>

                {l.shape === 'pill' && (
                    <Input
                        label="Pill label text"
                        labelPosition="stacked"
                        sizeVariant="sm"
                        value={l.label}
                        disabled={!canEdit}
                        placeholder="Chat with us"
                        onChange={e => onPatch(c => { c.launcher.label = e.target.value; return c; })}
                    />
                )}
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Motion & real-time interactions</h3>
                    <p className="mt-xs text-sm text-[var(--text-secondary)]">
                        Configure idle loops, entrance choreography, cursor magnet, and click bursts.
                    </p>
                </div>

                <div className="flex flex-col gap-sm">
                    <span className="text-xs font-medium text-[var(--text-muted)]">Idle animation</span>
                    <div className="grid grid-cols-2 gap-sm sm:grid-cols-4">
                        {IDLE_OPTIONS.map(opt => {
                            const selected = l.idleAnimation === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    disabled={!canEdit}
                                    aria-pressed={selected}
                                    onClick={() => onPatch(c => { c.launcher.idleAnimation = opt.id; return c; })}
                                    className={`state-layer flex flex-col gap-xs rounded-md px-md py-sm text-left transition-colors ${
                                        selected
                                            ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                            : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                    }`}
                                >
                                    <span className="flex items-center justify-between text-sm font-medium text-[var(--text-primary)]">
                                        <span>{opt.label}</span>
                                        {selected && <Lucide.Check size={12} className="text-[var(--accent-color)]" aria-hidden="true" />}
                                    </span>
                                    <span className="text-xs text-[var(--text-muted)]">{opt.desc}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="flex flex-col gap-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Entrance animation</span>
                        <Button variant="ghost" size="sm" onClick={replayEntrance}>
                            <Lucide.Play size={12} aria-hidden="true" />
                            Test entrance
                        </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-sm sm:grid-cols-3">
                        {ENTRANCE_OPTIONS.map(opt => {
                            const selected = l.entranceAnimation === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    disabled={!canEdit}
                                    aria-pressed={selected}
                                    onClick={() => {
                                        onPatch(c => { c.launcher.entranceAnimation = opt.id; return c; });
                                        window.setTimeout(replayEntrance, 30);
                                    }}
                                    className={`state-layer flex flex-col gap-xs rounded-md px-md py-sm text-left transition-colors ${
                                        selected
                                            ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                            : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                    }`}
                                >
                                    <span className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</span>
                                    <span className="text-xs text-[var(--text-muted)]">{opt.desc}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="grid gap-md sm:grid-cols-2">
                    <div className="flex flex-col gap-sm">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Hover reaction</span>
                        <div className="grid grid-cols-2 gap-xs">
                            {HOVER_OPTIONS.map(opt => {
                                const selected = l.hoverEffect === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        disabled={!canEdit}
                                        aria-pressed={selected}
                                        onClick={() => onPatch(c => { c.launcher.hoverEffect = opt.id; return c; })}
                                        className={`state-layer flex flex-col rounded-md px-sm py-xs text-left transition-colors ${
                                            selected
                                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <span className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</span>
                                        <span className="text-xs text-[var(--text-muted)]">{opt.desc}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex flex-col gap-sm">
                        <span className="text-xs font-medium text-[var(--text-muted)]">Click reaction</span>
                        <div className="grid grid-cols-2 gap-xs">
                            {CLICK_OPTIONS.map(opt => {
                                const selected = l.clickEffect === opt.id;
                                return (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        disabled={!canEdit}
                                        aria-pressed={selected}
                                        onClick={() => {
                                            onPatch(c => { c.launcher.clickEffect = opt.id; return c; });
                                            window.setTimeout(triggerClick, 30);
                                        }}
                                        className={`state-layer flex flex-col rounded-md px-sm py-xs text-left transition-colors ${
                                            selected
                                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] ring-1 ring-[var(--accent-color)]'
                                                : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                                        }`}
                                    >
                                        <span className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</span>
                                        <span className="text-xs text-[var(--text-muted)]">{opt.desc}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="grid gap-lg sm:grid-cols-2">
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
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-md">
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Screen position</h3>
                    <p className="mt-xs text-sm text-[var(--text-secondary)]">
                        Click a viewport corner or drag the live floating button to snap it anywhere.
                    </p>
                </div>

                <div className="grid items-center gap-lg sm:grid-cols-2">
                    <div className="relative h-40 w-full rounded-md bg-[var(--bg-tertiary)] p-sm">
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
                                    className={`state-layer absolute flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-colors ${corner.posCls} ${
                                        active
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]'
                                            : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                                    }`}
                                >
                                    <span className={`h-2.5 w-2.5 rounded-full ${active ? 'bg-[var(--accent-contrast)]' : 'bg-[var(--text-muted)]'}`} />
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
