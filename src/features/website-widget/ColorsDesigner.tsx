import { ElasticSlider, ToggleSwitch } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetConfig } from './design';
import { useWidgetDesign, type ColorPart, type IconPart } from './designContext';

const SOLID_SWATCHES = [
    '#FFFFFF', '#94A3B8', '#475569', '#0F172A', '#000000',
    '#FECACA', '#EF4444', '#B91C1C', '#7F1D1D',
    '#FED7AA', '#F97316', '#C2410C', '#7C2D12',
    '#FEF08A', '#FACC15', '#A16207', '#713F12',
    '#BBF7D0', '#4ADE80', '#16A34A', '#14532D',
    '#BFDBFE', '#60A5FA', '#2563EB', '#1E3A8A',
    '#DDD6FE', '#8B5CF6', '#6D28D9', '#4C1D95',
    '#FBCFE8', '#EC4899', '#DB2777', '#831843',
] as const;

const GRADIENT_SWATCHES = [
    { c1: '#3B82F6', c2: '#1E40AF' }, { c1: '#8B5CF6', c2: '#EC4899' },
    { c1: '#EC4899', c2: '#BE185D' }, { c1: '#14B8A6', c2: '#0D9488' },
    { c1: '#F59E0B', c2: '#DC2626' }, { c1: '#06B6D4', c2: '#0369A1' },
    { c1: '#A855F7', c2: '#7C3AED' }, { c1: '#10B981', c2: '#059669' },
    { c1: '#34D399', c2: '#10B981' }, { c1: '#FB7185', c2: '#F43F5E' },
    { c1: '#C084FC', c2: '#9333EA' }, { c1: '#FBBF24', c2: '#F59E0B' },
    { c1: '#F472B6', c2: '#DB2777' }, { c1: '#60A5FA', c2: '#3B82F6' },
    { c1: '#4ADE80', c2: '#22C55E' }, { c1: '#FB923C', c2: '#F97316' },
] as const;

const ROBOT_KEY_MAP: Record<ColorPart, keyof WidgetConfig['robot']> = {
    body: 'bodyColor',
    eyes: 'eyeColor',
    cheeks: 'cheekColor',
    lips: 'lipColor',
    ears: 'earColor',
    eyebrows: 'eyebrowColor',
};

function SwatchGrid({
    colors,
    selected,
    onPick,
}: {
    colors: readonly string[];
    selected: string;
    onPick: (color: string) => void;
}) {
    return (
        <div className="grid grid-cols-8 gap-sm">
            {colors.map(color => (
                <button
                    key={color}
                    type="button"
                    aria-label={color}
                    aria-pressed={selected === color}
                    onClick={() => onPick(color)}
                    className={`aspect-square rounded-md border transition-colors ${
                        selected === color ? 'border-2 border-[var(--text-primary)]' : 'border-[var(--border-color)]'
                    }`}
                    style={{ backgroundColor: color }}
                />
            ))}
        </div>
    );
}

function GradientGrid({
    selectedStart,
    selectedEnd,
    onPick,
}: {
    selectedStart: string;
    selectedEnd: string;
    onPick: (c1: string, c2: string) => void;
}) {
    return (
        <div className="grid grid-cols-8 gap-sm">
            {GRADIENT_SWATCHES.map(g => {
                const active = selectedStart === g.c1 && selectedEnd === g.c2;
                return (
                    <button
                        key={`${g.c1}-${g.c2}`}
                        type="button"
                        aria-label={`${g.c1} to ${g.c2}`}
                        aria-pressed={active}
                        onClick={() => onPick(g.c1, g.c2)}
                        className={`aspect-square rounded-md border transition-colors ${
                            active ? 'border-2 border-[var(--text-primary)]' : 'border-[var(--border-color)]'
                        }`}
                        style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                    />
                );
            })}
        </div>
    );
}

export function ColorsDesigner() {
    const {
        widgetConfig,
        activeColorPart,
        setActiveColorPart,
        activeIconPart,
        setActiveIconPart,
        updateTheme,
        updateRobot,
    } = useWidgetDesign();

    if (widgetConfig.icon.type === 'robot') {
        const targetKey = ROBOT_KEY_MAP[activeColorPart];
        const value = String(widgetConfig.robot[targetKey] ?? '');
        const useGradient = activeColorPart === 'body' && widgetConfig.robot.useGradient;

        return (
            <div className="website-widget-designer flex flex-col gap-lg">
                <Tabs<ColorPart>
                    variant="segment"
                    size="sm"
                    aria-label="Robot color part"
                    value={activeColorPart}
                    onChange={setActiveColorPart}
                    items={[
                        { id: 'body', label: 'Body' },
                        { id: 'eyes', label: 'Eyes' },
                        { id: 'cheeks', label: 'Cheeks' },
                        { id: 'lips', label: 'Lips' },
                        { id: 'ears', label: 'Ears' },
                        { id: 'eyebrows', label: 'Eyebrows' },
                    ]}
                />

                <Card padding="md">
                    <CardHeader
                        actions={
                            activeColorPart === 'body' && (
                                <div className="flex items-center gap-sm">
                                    <span className="text-sm text-[var(--text-secondary)]">Gradient</span>
                                    <ToggleSwitch
                                        size="sm"
                                        aria-label="Use robot body gradient"
                                        active={widgetConfig.robot.useGradient}
                                        onToggle={() => updateRobot('useGradient', !widgetConfig.robot.useGradient)}
                                    />
                                </div>
                            )
                        }
                    >
                        <CardTitle className="capitalize">{activeColorPart} color</CardTitle>
                        <CardDescription>
                            {useGradient ? 'Pick a gradient for the robot body.' : `Pick a solid color for ${activeColorPart}.`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-lg">
                        {useGradient ? (
                            <>
                                <GradientGrid
                                    selectedStart={widgetConfig.robot.gradientColor1}
                                    selectedEnd={widgetConfig.robot.gradientColor2}
                                    onPick={(c1, c2) => {
                                        updateRobot('gradientColor1', c1);
                                        updateRobot('gradientColor2', c2);
                                        updateRobot('gradientAngle', 135);
                                    }}
                                />
                                <div className="grid gap-md md:grid-cols-2">
                                    <Input
                                        label="Start hex"
                                        labelPosition="stacked"
                                        value={widgetConfig.robot.gradientColor1}
                                        onChange={e => updateRobot('gradientColor1', e.target.value)}
                                        maxLength={7}
                                    />
                                    <Input
                                        label="End hex"
                                        labelPosition="stacked"
                                        value={widgetConfig.robot.gradientColor2}
                                        onChange={e => updateRobot('gradientColor2', e.target.value)}
                                        maxLength={7}
                                    />
                                </div>
                            </>
                        ) : (
                            <>
                                <SwatchGrid
                                    colors={SOLID_SWATCHES}
                                    selected={value}
                                    onPick={color => updateRobot(targetKey, color as never)}
                                />
                                <Input
                                    label="Custom hex"
                                    labelPosition="stacked"
                                    value={value}
                                    onChange={e => updateRobot(targetKey, e.target.value as never)}
                                    maxLength={7}
                                />
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            <Tabs<IconPart>
                variant="segment"
                size="sm"
                aria-label="Icon color part"
                value={activeIconPart}
                onChange={setActiveIconPart}
                items={[
                    { id: 'box', label: 'Box' },
                    { id: 'icon', label: 'Icon' },
                ]}
            />

            {activeIconPart === 'box' ? (
                <Card padding="md">
                    <CardHeader
                        actions={
                            <div className="flex items-center gap-sm">
                                <span className="text-sm text-[var(--text-secondary)]">Show box</span>
                                <ToggleSwitch
                                    size="sm"
                                    aria-label="Show background box"
                                    active={widgetConfig.theme.showBox}
                                    onToggle={() => updateTheme('showBox', !widgetConfig.theme.showBox)}
                                />
                            </div>
                        }
                    >
                        <CardTitle>Background box</CardTitle>
                        <CardDescription>Toggle the launcher background and pick solid or gradient fill.</CardDescription>
                    </CardHeader>
                    <CardContent className={`space-y-lg ${!widgetConfig.theme.showBox ? 'opacity-disabled pointer-events-none' : ''}`}>
                        <Tabs<'solid' | 'gradient'>
                            variant="segment"
                            size="sm"
                            aria-label="Background fill style"
                            value={widgetConfig.theme.useGradient ? 'gradient' : 'solid'}
                            onChange={mode => updateTheme('useGradient', mode === 'gradient')}
                            items={[
                                { id: 'solid', label: 'Solid' },
                                { id: 'gradient', label: 'Gradient' },
                            ]}
                        />
                        {widgetConfig.theme.useGradient ? (
                            <>
                                <GradientGrid
                                    selectedStart={widgetConfig.theme.primaryColor}
                                    selectedEnd={widgetConfig.theme.secondaryColor}
                                    onPick={(c1, c2) => {
                                        updateTheme('primaryColor', c1);
                                        updateTheme('secondaryColor', c2);
                                    }}
                                />
                                <div className="grid gap-md md:grid-cols-2">
                                    <Input
                                        label="Start hex"
                                        labelPosition="stacked"
                                        value={widgetConfig.theme.primaryColor}
                                        onChange={e => updateTheme('primaryColor', e.target.value)}
                                        maxLength={7}
                                    />
                                    <Input
                                        label="End hex"
                                        labelPosition="stacked"
                                        value={widgetConfig.theme.secondaryColor}
                                        onChange={e => updateTheme('secondaryColor', e.target.value)}
                                        maxLength={7}
                                    />
                                </div>
                            </>
                        ) : (
                            <>
                                <SwatchGrid
                                    colors={SOLID_SWATCHES}
                                    selected={widgetConfig.theme.primaryColor}
                                    onPick={color => {
                                        updateTheme('primaryColor', color);
                                        updateTheme('secondaryColor', color);
                                    }}
                                />
                                <Input
                                    label="Custom hex"
                                    labelPosition="stacked"
                                    value={widgetConfig.theme.primaryColor}
                                    onChange={e => {
                                        updateTheme('primaryColor', e.target.value);
                                        updateTheme('secondaryColor', e.target.value);
                                    }}
                                    maxLength={7}
                                />
                            </>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-lg">
                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Shape and scale</CardTitle>
                            <CardDescription>Control box corner radius and icon scale.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-lg">
                            <div className="space-y-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-base font-medium text-[var(--text-primary)]">Box softness</span>
                                    <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.theme.boxRadius}%</span>
                                </div>
                                <ElasticSlider
                                    min={0}
                                    max={50}
                                    step={1}
                                    value={widgetConfig.theme.boxRadius}
                                    onChange={val => updateTheme('boxRadius', val)}
                                    ariaLabel="Box Softness"
                                    formatValue={v => `${v}%`}
                                />
                            </div>
                            <div className="space-y-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-base font-medium text-[var(--text-primary)]">Icon scale</span>
                                    <span className="text-sm text-[var(--text-secondary)]">{Math.round((widgetConfig.theme.iconScale || 1) * 100)}%</span>
                                </div>
                                <ElasticSlider
                                    min={0.5}
                                    max={1.5}
                                    step={0.05}
                                    value={widgetConfig.theme.iconScale || 1}
                                    onChange={val => updateTheme('iconScale', val)}
                                    ariaLabel="Icon Size"
                                    formatValue={v => `${Math.round(v * 100)}%`}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Icon color</CardTitle>
                            <CardDescription>Pick the foreground color for the launcher icon.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-lg">
                            <SwatchGrid
                                colors={SOLID_SWATCHES.slice(0, 16)}
                                selected={widgetConfig.theme.iconColor}
                                onPick={color => updateTheme('iconColor', color)}
                            />
                            <Input
                                label="Custom hex"
                                labelPosition="stacked"
                                value={widgetConfig.theme.iconColor}
                                onChange={e => updateTheme('iconColor', e.target.value)}
                                maxLength={7}
                            />
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
