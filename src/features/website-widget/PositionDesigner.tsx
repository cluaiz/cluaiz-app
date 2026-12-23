import { ElasticSlider } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { useWidgetDesign } from './designContext';

const CORNERS = [
    { h: 'left', v: 'top', label: 'Top Left' },
    { h: 'right', v: 'top', label: 'Top Right' },
    { h: 'left', v: 'bottom', label: 'Bottom Left' },
    { h: 'right', v: 'bottom', label: 'Bottom Right' },
] as const;

export function PositionDesigner() {
    const { widgetConfig, updatePosition } = useWidgetDesign();

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader>
                    <CardTitle>Corner position</CardTitle>
                    <CardDescription>Choose where the widget launcher appears on your website.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-md">
                        {CORNERS.map(({ h, v, label }) => {
                            const selected =
                                widgetConfig.position.horizontal === h && widgetConfig.position.vertical === v;
                            return (
                                <Card
                                    key={label}
                                    padding="md"
                                    interactive
                                    selected={selected}
                                    className="bg-[var(--bg-primary)]"
                                    onClick={() => {
                                        updatePosition('horizontal', h);
                                        updatePosition('vertical', v);
                                    }}
                                >
                                    <div className="text-center text-base font-semibold text-[var(--text-primary)]">
                                        {label}
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            <Card padding="md">
                <CardHeader>
                    <CardTitle>Offsets</CardTitle>
                    <CardDescription>Distance from the chosen screen corner in pixels.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-lg">
                    <div className="space-y-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-base font-medium text-[var(--text-primary)]">Horizontal offset</span>
                            <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.position.offsetX}px</span>
                        </div>
                        <ElasticSlider
                            min={0}
                            max={100}
                            value={widgetConfig.position.offsetX}
                            onChange={val => updatePosition('offsetX', val)}
                            ariaLabel="Horizontal Offset"
                            formatValue={v => `${v}px`}
                        />
                    </div>
                    <div className="space-y-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-base font-medium text-[var(--text-primary)]">Vertical offset</span>
                            <span className="text-sm text-[var(--text-secondary)]">{widgetConfig.position.offsetY}px</span>
                        </div>
                        <ElasticSlider
                            min={0}
                            max={100}
                            value={widgetConfig.position.offsetY}
                            onChange={val => updatePosition('offsetY', val)}
                            ariaLabel="Vertical Offset"
                            formatValue={v => `${v}px`}
                        />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
