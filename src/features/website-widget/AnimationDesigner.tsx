import { Button } from '@cluaiz/ui/button';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { ENTRANCE_ANIMATIONS } from './design';
import { useWidgetDesign } from './designContext';

const BOX_ANIMS = ['none', 'pulse', 'glow', 'ripple', 'morph', 'shake', 'bounce', 'swing', 'beat', 'tilt'] as const;

export function AnimationDesigner() {
    const {
        widgetConfig,
        activeMotionTab,
        setActiveMotionTab,
        setActiveSection,
        updateTheme,
        updateAnimation,
        isRobot,
        currentAnimations,
        currentAnimation,
    } = useWidgetDesign();

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            {!isRobot && (
                <Tabs<'icon' | 'box'>
                    variant="segment"
                    size="sm"
                    aria-label="Motion target"
                    value={activeMotionTab}
                    onChange={setActiveMotionTab}
                    items={[
                        { id: 'icon', label: 'Icon animation' },
                        { id: 'box', label: 'Box animation' },
                    ]}
                />
            )}

            {(activeMotionTab === 'icon' || isRobot) && (
                <>
                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>{isRobot ? 'Character motion' : 'Icon motion'}</CardTitle>
                            <CardDescription>
                                {isRobot
                                    ? 'Choose how the robot moves while idle.'
                                    : 'Choose the idle animation for your launcher icon.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-md lg:grid-cols-3">
                                {currentAnimations.map(({ id, name, desc }) => {
                                    const selected = currentAnimation === id;
                                    return (
                                        <Card
                                            key={id}
                                            padding="md"
                                            interactive
                                            selected={selected}
                                            className="bg-[var(--bg-primary)]"
                                            onClick={() => updateAnimation(isRobot ? 'robot' : 'simple', id)}
                                        >
                                            <div className="space-y-xs text-center">
                                                <div className="text-base font-semibold text-[var(--text-primary)]">{name}</div>
                                                <div className="text-xs text-[var(--text-secondary)]">{desc}</div>
                                            </div>
                                        </Card>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Entrance animation</CardTitle>
                            <CardDescription>How the widget appears when a page loads.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-md lg:grid-cols-3">
                                {ENTRANCE_ANIMATIONS.map(({ id, name, desc }) => (
                                    <Card
                                        key={id}
                                        padding="md"
                                        interactive
                                        selected={widgetConfig.animation.entrance === id}
                                        className="bg-[var(--bg-primary)]"
                                        onClick={() => updateAnimation('entrance', id)}
                                    >
                                        <div className="space-y-xs text-center">
                                            <div className="text-base font-semibold text-[var(--text-primary)]">{name}</div>
                                            <div className="text-xs text-[var(--text-secondary)]">{desc}</div>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Fine-tune motion</CardTitle>
                            <CardDescription>Adjust speed and intensity for the launcher animation.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-lg md:grid-cols-2">
                            <div className="space-y-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-base font-medium text-[var(--text-primary)]">Speed</span>
                                    <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.animation.speed}x</span>
                                </div>
                                <ElasticSlider
                                    min={0.5}
                                    max={2}
                                    step={0.5}
                                    value={widgetConfig.animation.speed}
                                    onChange={val => updateAnimation('speed', val)}
                                    ariaLabel="Animation Speed"
                                    formatValue={v => `${v}x`}
                                />
                            </div>
                            <div className="space-y-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-base font-medium text-[var(--text-primary)]">Intensity</span>
                                    <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.animation.intensity}</span>
                                </div>
                                <ElasticSlider
                                    min={0.5}
                                    max={1.5}
                                    step={0.5}
                                    value={widgetConfig.animation.intensity}
                                    onChange={val => updateAnimation('intensity', val)}
                                    ariaLabel="Animation Intensity"
                                    formatValue={v => (v === 0.5 ? 'Subtle' : v === 1.0 ? 'Normal' : 'Strong')}
                                />
                            </div>
                        </CardContent>
                    </Card>
                </>
            )}

            {activeMotionTab === 'box' && !isRobot && (
                !widgetConfig.theme.showBox ? (
                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Background box is disabled</CardTitle>
                            <CardDescription>
                                Turn on Show background in Colors before configuring box animations.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Button variant="outline" size="sm" onClick={() => setActiveSection('colors')}>
                                Open Colors
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>Box animation</CardTitle>
                            <CardDescription>Choose how the background container animates when visible.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-lg">
                            <div className="grid grid-cols-2 gap-sm sm:grid-cols-5">
                                {BOX_ANIMS.map(anim => {
                                    const selected = (widgetConfig.theme.boxAnimation || 'none') === anim;
                                    return (
                                        <Button
                                            key={anim}
                                            size="sm"
                                            variant={selected ? 'default' : 'outline'}
                                            onClick={() => updateTheme('boxAnimation', anim)}
                                        >
                                            {anim}
                                        </Button>
                                    );
                                })}
                            </div>

                            {widgetConfig.theme.boxAnimation && widgetConfig.theme.boxAnimation !== 'none' && (
                                <div className="grid gap-lg md:grid-cols-2">
                                    <div className="space-y-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-base font-medium text-[var(--text-primary)]">Speed</span>
                                            <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.animation.speed}x</span>
                                        </div>
                                        <ElasticSlider
                                            min={0.25}
                                            max={2}
                                            step={0.05}
                                            value={widgetConfig.animation.speed}
                                            onChange={val => updateAnimation('speed', val)}
                                            ariaLabel="Box animation speed"
                                            formatValue={v => `${v}x`}
                                        />
                                    </div>
                                    <div className="space-y-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-base font-medium text-[var(--text-primary)]">Intensity</span>
                                            <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.animation.intensity}</span>
                                        </div>
                                        <ElasticSlider
                                            min={0.5}
                                            max={2}
                                            step={0.1}
                                            value={widgetConfig.animation.intensity}
                                            onChange={val => updateAnimation('intensity', val)}
                                            ariaLabel="Box animation intensity"
                                            formatValue={v => `${v}`}
                                        />
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )
            )}
        </div>
    );
}
