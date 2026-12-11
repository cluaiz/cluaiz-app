import { useWidgetDesign } from './designContext';

export function PositionDesigner() {
    const { widgetConfig, updatePosition } = useWidgetDesign();
    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">Corner Position</h3>
                <p className="text-[var(--text-secondary)] text-sm mb-6">Choose where your widget appears on the page</p>

                <div className="grid grid-cols-2 gap-4 max-w-2xl">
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
                            className={`p-6 rounded-2xl border-2 transition-all duration-300 ${widgetConfig.position.horizontal === h && widgetConfig.position.vertical === v
                                ? 'border-green-500 bg-green-500/10 shadow-lg shadow-green-500/20'
                                : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                                }`}
                        >
                            <div className="text-3xl mb-2">{icon}</div>
                            <div className={`font-semibold ${widgetConfig.position.horizontal === h && widgetConfig.position.vertical === v
                                ? 'text-green-400'
                                : 'text-white'
                                }`}>{label}</div>
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-6 max-w-3xl">
                <div>
                    <div className="flex justify-between mb-4">
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Horizontal Offset</h3>
                        <span className="text-blue-400 font-semibold">{widgetConfig.position.offsetX}px</span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={widgetConfig.position.offsetX}
                        onChange={(e) => updatePosition('offsetX', parseInt(e.target.value))}
                        className="w-full premium-slider"
                    />
                </div>

                <div>
                    <div className="flex justify-between mb-4">
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Vertical Offset</h3>
                        <span className="text-blue-400 font-semibold">{widgetConfig.position.offsetY}px</span>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value={widgetConfig.position.offsetY}
                        onChange={(e) => updatePosition('offsetY', parseInt(e.target.value))}
                        className="w-full premium-slider"
                    />
                </div>
            </div>
        </div>
    );
}
