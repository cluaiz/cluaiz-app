import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { ICON_CLICK_BEHAVIORS, ICON_HOVER_BEHAVIORS, ROBOT_CLICK_BEHAVIORS, ROBOT_HOVER_BEHAVIORS } from './design';
import { useWidgetDesign } from './designContext';

export function BehaviorDesigner() {
    const { widgetConfig, updateBehavior } = useWidgetDesign();
    const isRobot = widgetConfig.icon.type === 'robot';
    const category = isRobot ? 'robot' : 'icon';
    const hoverBehaviors = isRobot ? ROBOT_HOVER_BEHAVIORS : ICON_HOVER_BEHAVIORS;
    const clickBehaviors = isRobot ? ROBOT_CLICK_BEHAVIORS : ICON_CLICK_BEHAVIORS;
    const currentHover = widgetConfig.behavior[category].hover;
    const currentClick = widgetConfig.behavior[category].click;

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader actions={<Badge tone="neutral">{isRobot ? 'Robot mode' : 'Icon mode'}</Badge>}>
                    <CardTitle>{isRobot ? 'Robot reactions' : 'Icon reactions'}</CardTitle>
                    <CardDescription>
                        {isRobot
                            ? 'Choose how the robot responds to hover and click.'
                            : 'Choose how the launcher icon responds to hover and click.'}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-lg">
                    <div className="space-y-sm">
                        <div className="text-sm font-medium text-[var(--text-secondary)]">Hover</div>
                        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
                            {hoverBehaviors.map(item => (
                                <Card
                                    key={item.id}
                                    padding="md"
                                    interactive
                                    selected={currentHover === item.id}
                                    className="bg-[var(--bg-primary)]"
                                    onClick={() => updateBehavior(category, 'hover', item.id as never)}
                                >
                                    <div className="space-y-xs text-center">
                                        <div className="text-base font-semibold text-[var(--text-primary)]">{item.name}</div>
                                        <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-sm">
                        <div className="text-sm font-medium text-[var(--text-secondary)]">Click</div>
                        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
                            {clickBehaviors.map(item => (
                                <Card
                                    key={item.id}
                                    padding="md"
                                    interactive
                                    selected={currentClick === item.id}
                                    className="bg-[var(--bg-primary)]"
                                    onClick={() => updateBehavior(category, 'click', item.id as never)}
                                >
                                    <div className="space-y-xs text-center">
                                        <div className="text-base font-semibold text-[var(--text-primary)]">{item.name}</div>
                                        <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
