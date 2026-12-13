import { ElasticSlider } from '@cluaiz/ui/choice';
import { useWidgetDesign } from './designContext';

export function PositionDesigner() {
    const { widgetConfig, updatePosition } = useWidgetDesign();
    return (
        <div className="space-y-2xl animate-in fade-in slide-in-from-bottom-4 duration-slow">
            <div>
                <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-sm">Corner Position</h3>
                <p className="text-[var(--text-secondary)] text-base mb-xl">Choose where your widget appears on the page</p>

                <div className="grid grid-cols-2 gap-lg max-w-2xl">
                    {([
                        { h: 'right', v: 'bottom', label: 'Bottom Right', icon: '↘️' },
                        { h: 'left', v: 'bottom', label: 'Bottom Left', icon: '↙️' },
                        { h: 'right', v: 'top', label: 'Top Right', icon: '↗️' },
                        { h: 'left', v: 'top', label: 'Top Left', icon: '↖️' }
                    ] as const).map(({ h, v, label, icon }) => (
                        <button
                            key={label}
                            onClick={() => {
                                updatePosition('horizontal', h);
                                updatePosition('vertical', v);
                            }}
                            className={`p-xl rounded-[var(--radius-lg)] border-2 transition-all duration-slow ${widgetConfig.position.horizontal === h && widgetConfig.position.vertical === v
                                ? 'border-[var(--status-success)] bg-[var(--status-success)]/10 shadow-[var(--shadow-lg)] shadow-[color:var(--status-success)]/20'
                                : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                                }`}
                        >
                            <div className="text-4xl mb-sm">{icon}</div>
                            <div className={`font-semibold ${widgetConfig.position.horizontal === h && widgetConfig.position.vertical === v
                                ? 'text-[var(--status-success)]'
                                : 'text-white'
                                }`}>{label}</div>
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-xl max-w-3xl">
                <div>
                    <div className="flex justify-between mb-lg">
                        <h3 className="text-xl font-semibold text-[var(--text-primary)]">Horizontal Offset</h3>
                        <span className="text-[var(--accent-color)] font-semibold">{widgetConfig.position.offsetX}px</span>
                    </div>
                    <ElasticSlider
                        min={0}
                        max={100}
                        value={widgetConfig.position.offsetX}
                        onChange={(val) => updatePosition('offsetX', val)}
                        ariaLabel="Horizontal Offset"
                        formatValue={(v) => `${v}px`}
                    />
                </div>

                <div>
                    <div className="flex justify-between mb-lg">
                        <h3 className="text-xl font-semibold text-[var(--text-primary)]">Vertical Offset</h3>
                        <span className="text-[var(--accent-color)] font-semibold">{widgetConfig.position.offsetY}px</span>
                    </div>
                    <ElasticSlider
                        min={0}
                        max={100}
                        value={widgetConfig.position.offsetY}
                        onChange={(val) => updatePosition('offsetY', val)}
                        ariaLabel="Vertical Offset"
                        formatValue={(v) => `${v}px`}
                    />
                </div>
            </div>
        </div>
    );
}
