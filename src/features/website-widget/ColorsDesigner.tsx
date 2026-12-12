import { useWidgetDesign } from './designContext';
import type { WidgetConfig } from './design';

export function ColorsDesigner() {
    const { widgetConfig, activeColorPart, setActiveColorPart, activeIconPart, setActiveIconPart, updateTheme, updateRobot } = useWidgetDesign();
    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {widgetConfig.icon.type === 'robot' ? (
                <>


                    <div>
                        <div className="space-y-6">
                            {/* Part Selector Tabs */}
                            <div className="flex flex-wrap gap-2 p-1 bg-black/20 rounded-lg border border-white/10">
                                {['body', 'eyes', 'cheeks', 'lips', 'ears', 'eyebrows'].map((part) => (
                                    <button
                                        key={part}
                                        onClick={() => setActiveColorPart(part as any)}
                                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 ${activeColorPart === part
                                            ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                                            : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                            }`}
                                    >
                                        {part}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-semibold text-[var(--text-primary)] capitalize">{activeColorPart} Color</h3>
                                    <p className="text-[var(--text-secondary)] text-sm">
                                        {activeColorPart === 'body' && widgetConfig.robot.useGradient
                                            ? 'Select a gradient for the body'
                                            : `Choose a solid color for ${activeColorPart}`}
                                    </p>
                                </div>

                                {/* Gradient Toggle - Only for Body */}
                                {activeColorPart === 'body' && (
                                    <button
                                        onClick={() => updateRobot('useGradient', !widgetConfig.robot.useGradient)}
                                        className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wider transition-all border ${widgetConfig.robot.useGradient
                                            ? 'bg-blue-600/20 text-blue-400 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                                            : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
                                            }`}
                                    >
                                        {widgetConfig.robot.useGradient ? 'GRADIENT MODE' : 'SOLID MODE'}
                                    </button>
                                )}
                            </div>

                            {/* Color Grid */}
                            {activeColorPart === 'body' && widgetConfig.robot.useGradient ? (
                                /* Gradient Grid (16) */
                                <div className="grid grid-cols-8 gap-3 max-w-4xl">
                                    {[
                                        { c1: '#3B82F6', c2: '#1E40AF' }, { c1: '#8B5CF6', c2: '#EC4899' },
                                        { c1: '#EC4899', c2: '#BE185D' }, { c1: '#14B8A6', c2: '#0D9488' },
                                        { c1: '#F59E0B', c2: '#DC2626' }, { c1: '#06B6D4', c2: '#0369A1' },
                                        { c1: '#A855F7', c2: '#7C3AED' }, { c1: '#10B981', c2: '#059669' },
                                        { c1: '#34D399', c2: '#10B981' }, { c1: '#FB7185', c2: '#F43F5E' },
                                        { c1: '#C084FC', c2: '#9333EA' }, { c1: '#FBBF24', c2: '#F59E0B' },
                                        { c1: '#F472B6', c2: '#DB2777' }, { c1: '#60A5FA', c2: '#3B82F6' },
                                        { c1: '#4ADE80', c2: '#22C55E' }, { c1: '#FB923C', c2: '#F97316' }
                                    ].map((g, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => {
                                                updateRobot('gradientColor1', g.c1);
                                                updateRobot('gradientColor2', g.c2);
                                                updateRobot('gradientAngle', 135);
                                            }}
                                            className={`aspect-square rounded-lg transition-all duration-300 ${widgetConfig.robot.gradientColor1 === g.c1 && widgetConfig.robot.gradientColor2 === g.c2
                                                ? 'ring-4 ring-white shadow-xl z-10'
                                                : 'hover:ring-2 hover:ring-white/50 shadow-md'
                                                }`}
                                            style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                                        />
                                    ))}
                                </div>
                            ) : (
                                /* Solid Grid (32) */
                                <div className="grid grid-cols-8 gap-3 max-w-4xl">
                                    {[
                                        '#FFFFFF', '#94A3B8', '#475569', '#0F172A', '#000000', // Grays
                                        '#FECACA', '#EF4444', '#B91C1C', '#7F1D1D', // Reds
                                        '#FED7AA', '#F97316', '#C2410C', '#7C2D12', // Oranges
                                        '#FEF08A', '#FACC15', '#A16207', '#713F12', // Yellows
                                        '#BBF7D0', '#4ADE80', '#16A34A', '#14532D', // Greens
                                        '#BFDBFE', '#60A5FA', '#2563EB', '#1E3A8A', // Blues
                                        '#DDD6FE', '#8B5CF6', '#6D28D9', '#4C1D95', // Violets
                                        '#FBCFE8', '#EC4899', '#DB2777', '#831843'  // Pinks
                                    ].map(color => {
                                        const keyMap: Record<string, keyof WidgetConfig['robot']> = { body: 'bodyColor', eyes: 'eyeColor', cheeks: 'cheekColor', lips: 'lipColor', ears: 'earColor', eyebrows: 'eyebrowColor' };
                                        const targetKey = keyMap[activeColorPart];
                                        const isActive = widgetConfig.robot[targetKey] === color;

                                        return (
                                            <button
                                                key={color}
                                                onClick={() => updateRobot(targetKey as any, color)}
                                                className={`aspect-square rounded-lg transition-all duration-300 ${isActive
                                                    ? 'ring-4 ring-white shadow-xl z-10'
                                                    : 'hover:ring-2 hover:ring-white/50 shadow-md'
                                                    }`}
                                                style={{ backgroundColor: color }}
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            {/* Custom Input */}
                            {!widgetConfig.robot.useGradient &&
                                <div className="mt-4 flex w-fit items-center gap-4 bg-white/5 p-3 rounded-lg border border-white/10">
                                    <label className="text-sm font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                    <div className=" flex gap-2  items-center bg-white/5 rounded-lg border border-white/20 p-2">
                                        {(() => {
                                            const keyMap: Record<string, keyof WidgetConfig['robot']> = { body: 'bodyColor', eyes: 'eyeColor', cheeks: 'cheekColor', lips: 'lipColor', ears: 'earColor', eyebrows: 'eyebrowColor' };
                                            const targetKey = keyMap[activeColorPart];
                                            const value = widgetConfig.robot[targetKey] as string;

                                            return (
                                                <>
                                                    <div className="w-6 h-6 rounded border border-white/20" style={{ backgroundColor: value }} />
                                                    <span className="text-[var(--text-secondary)] font-mono">#</span>
                                                    <input
                                                        type="text"
                                                        value={value?.replace('#', '') || ''}
                                                        onChange={(e) => updateRobot(targetKey as any, '#' + e.target.value.replace('#', ''))}
                                                        className="flex-1 bg-transparent border-none text-white font-mono text-sm focus:ring-0 px-1"
                                                        placeholder="000000"
                                                        maxLength={6}
                                                    />
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                            }

                            {/* Gradient Inputs if Body + UseGradient */}
                            {activeColorPart === 'body' && widgetConfig.robot.useGradient && (
                                <div className="mt-4 flex gap-6">
                                    <div className="flex items-center w-fit gap-3 bg-white/5 p-3 rounded-lg border border-white/10">
                                        <label className="text-xs font-semibold text-slate-400">Start:</label>
                                        <div className=" flex gap-2  items-center bg-white/5 rounded-lg border border-white/20 p-2">
                                            <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: widgetConfig.robot.gradientColor1 }} />
                                            <span className="text-slate-500 font-mono text-xs">#</span>
                                            <input
                                                type="text"
                                                value={widgetConfig.robot.gradientColor1.replace('#', '')}
                                                onChange={(e) => updateRobot('gradientColor1', '#' + e.target.value.replace('#', ''))}
                                                className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-xs focus:ring-0 p-1"
                                                placeholder="Start"
                                                maxLength={6}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center w-fit gap-3 bg-white/5 p-3 rounded-lg border border-white/10">
                                        <label className="text-xs font-semibold text-slate-400">End:</label>
                                        <div className=" flex gap-2  items-center bg-white/5 rounded-lg border border-white/20 p-2">
                                            <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: widgetConfig.robot.gradientColor2 }} />
                                            <span className="text-slate-500 font-mono text-xs">#</span>
                                            <input
                                                type="text"
                                                value={widgetConfig.robot.gradientColor2.replace('#', '')}
                                                onChange={(e) => updateRobot('gradientColor2', '#' + e.target.value.replace('#', ''))}
                                                className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-xs focus:ring-0 p-1"
                                                placeholder="End"
                                                maxLength={6}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : (
                <div>
                    <div className="space-y-6">
                        {/* Icon Part Selector */}
                        <div className="flex p-1 bg-black/20 rounded-lg border border-white/10">
                            {['box', 'icon'].map((part) => (
                                <button
                                    key={part}
                                    onClick={() => setActiveIconPart(part as any)}
                                    className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold uppercase tracking-wider transition-all duration-200 ${activeIconPart === part
                                        ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                                        : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                        }`}
                                >
                                    {part}
                                </button>
                            ))}
                        </div>

                        <h3 className="text-lg font-semibold text-[var(--text-primary)] capitalize">{activeIconPart} Design</h3>

                        {/* Box Color Logic */}
                        {activeIconPart === 'box' && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between mb-2 bg-white/5 p-3 rounded-lg border border-white/10">
                                    <div>
                                        <h3 className="text-sm font-semibold text-white">Show Background</h3>
                                        <p className="text-xs text-slate-500">Enable container box</p>
                                    </div>
                                    <div className="flex bg-black/40 p-1 rounded-lg border border-white/10">
                                        <button onClick={() => updateTheme('showBox', true)} className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${widgetConfig.theme.showBox ? 'bg-blue-500 text-white shadow' : 'text-slate-500 hover:text-white'}`}>On</button>
                                        <button onClick={() => updateTheme('showBox', false)} className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${!widgetConfig.theme.showBox ? 'bg-red-500 text-white shadow' : 'text-slate-500 hover:text-white'}`}>Off</button>
                                    </div>
                                </div>
                                <div className={`space-y-4 transition-all duration-300 ${!widgetConfig.theme.showBox ? 'opacity-30 pointer-events-none grayscale blur-sm' : ''}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="text-sm font-semibold text-white">Background Style</h3>
                                        <button
                                            onClick={() => updateTheme('useGradient', !widgetConfig.theme.useGradient)}
                                            className={`px-4 py-2 rounded-lg font-semibold text-xs transition-all duration-300 ${widgetConfig.theme.useGradient
                                                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg'
                                                : 'bg-white/10 text-slate-400 hover:bg-white/20'
                                                }`}
                                        >
                                            {widgetConfig.theme.useGradient ? '🎨 Gradient' : 'Solid'}
                                        </button>
                                    </div>

                                    {!widgetConfig.theme.useGradient ? (
                                        /* Solid Mode */
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-8 gap-3 max-w-4xl">
                                                {[
                                                    '#FFFFFF', '#94A3B8', '#475569', '#0F172A', '#000000',
                                                    '#FECACA', '#EF4444', '#B91C1C', '#7F1D1D',
                                                    '#FED7AA', '#F97316', '#C2410C', '#7C2D12',
                                                    '#FEF08A', '#FACC15', '#A16207', '#713F12',
                                                    '#BBF7D0', '#4ADE80', '#16A34A', '#14532D',
                                                    '#BFDBFE', '#60A5FA', '#2563EB', '#1E3A8A',
                                                    '#DDD6FE', '#8B5CF6', '#6D28D9', '#4C1D95',
                                                    '#FBCFE8', '#EC4899', '#DB2777', '#831843'
                                                ].map(color => (
                                                    <button
                                                        key={color}
                                                        onClick={() => {
                                                            updateTheme('primaryColor', color);
                                                            updateTheme('secondaryColor', color);
                                                        }}
                                                        className={`aspect-square rounded-lg transition-all duration-300 ${widgetConfig.theme.primaryColor === color && widgetConfig.theme.secondaryColor === color
                                                            ? 'ring-4 ring-white shadow-xl z-10'
                                                            : 'hover:ring-2 hover:ring-white/50 shadow-md'
                                                            }`}
                                                        style={{ backgroundColor: color }}
                                                    />
                                                ))}
                                            </div>
                                            {/* Custom Solid Input */}
                                            <div className="mt-4 flex w-fit items-center gap-4 bg-white/5 p-3 rounded-lg border border-white/10">
                                                <label className="text-sm font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                                <div className="flex gap-2 items-center bg-white/5 rounded-lg border border-white/20 p-2">
                                                    <div className="w-6 h-6 rounded border border-white/20" style={{ backgroundColor: widgetConfig.theme.primaryColor }} />
                                                    <span className="text-[var(--text-secondary)] font-mono">#</span>
                                                    <input
                                                        type="text"
                                                        value={widgetConfig.theme.primaryColor.replace('#', '')}
                                                        onChange={(e) => {
                                                            const val = '#' + e.target.value.replace('#', '');
                                                            updateTheme('primaryColor', val);
                                                            updateTheme('secondaryColor', val);
                                                        }}
                                                        className="flex-1 bg-transparent border-none text-white font-mono text-sm focus:ring-0 px-1"
                                                        placeholder="000000"
                                                        maxLength={6}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Gradient Mode */

                                        <div className="space-y-4">
                                            <div className="grid grid-cols-8 gap-3 max-w-4xl">
                                                {[
                                                    { c1: '#3B82F6', c2: '#1E40AF' }, { c1: '#8B5CF6', c2: '#EC4899' },
                                                    { c1: '#EC4899', c2: '#BE185D' }, { c1: '#14B8A6', c2: '#0D9488' },
                                                    { c1: '#F59E0B', c2: '#DC2626' }, { c1: '#06B6D4', c2: '#0369A1' },
                                                    { c1: '#A855F7', c2: '#7C3AED' }, { c1: '#10B981', c2: '#059669' },
                                                    { c1: '#34D399', c2: '#10B981' }, { c1: '#FB7185', c2: '#F43F5E' },
                                                    { c1: '#C084FC', c2: '#9333EA' }, { c1: '#FBBF24', c2: '#F59E0B' },
                                                    { c1: '#F472B6', c2: '#DB2777' }, { c1: '#60A5FA', c2: '#3B82F6' },
                                                    { c1: '#4ADE80', c2: '#22C55E' }, { c1: '#FB923C', c2: '#F97316' }
                                                ].map((g, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => {
                                                            updateTheme('primaryColor', g.c1);
                                                            updateTheme('secondaryColor', g.c2);
                                                        }}
                                                        className={`aspect-square rounded-lg transition-all duration-300 ${widgetConfig.theme.primaryColor === g.c1
                                                            ? 'ring-4 ring-white shadow-xl z-10'
                                                            : 'hover:ring-2 hover:ring-white/50 shadow-md'
                                                            }`}
                                                        style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                                                    />
                                                ))}
                                            </div>

                                            {/* Manual Gradient Inputs */}
                                            <div className="mt-4 flex gap-6">
                                                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-lg border border-white/10 w-fit">
                                                    <label className="text-xs font-semibold text-slate-400">Start:</label>
                                                    <div className="flex-1 flex gap-2 items-center bg-black/20 rounded border border-white/10 p-2">
                                                        <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: widgetConfig.theme.primaryColor }} />
                                                        <input
                                                            type="text"
                                                            value={widgetConfig.theme.primaryColor.replace('#', '')}
                                                            onChange={(e) => updateTheme('primaryColor', '#' + e.target.value.replace('#', ''))}
                                                            className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-xs focus:ring-0 p-1"
                                                            maxLength={6}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-lg border border-white/10 w-fit">
                                                    <label className="text-xs font-semibold text-slate-400">End:</label>
                                                    <div className="flex-1 flex gap-2 items-center bg-black/20 rounded border border-white/10 p-2">
                                                        <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: widgetConfig.theme.secondaryColor }} />
                                                        <input
                                                            type="text"
                                                            value={widgetConfig.theme.secondaryColor.replace('#', '')}
                                                            onChange={(e) => updateTheme('secondaryColor', '#' + e.target.value.replace('#', ''))}
                                                            className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-xs focus:ring-0 p-1"
                                                            maxLength={6}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                    )}
                                </div>
                            </div>
                        )}

                        {/* Icon Foreground Color */}
                        {activeIconPart === 'icon' && (
                            <div className="space-y-6">
                                {/* Shape & Size Controls */}
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10 space-y-5">
                                    {/* Radius Control */}
                                    <div>
                                        <div className="flex justify-between mb-2">
                                            <h4 className="text-sm font-semibold text-white">Box Softness</h4>
                                            <span className="text-blue-400 font-mono text-xs">{widgetConfig.theme.boxRadius}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0"
                                            max="50"
                                            step="1"
                                            value={widgetConfig.theme.boxRadius}
                                            onChange={(e) => updateTheme('boxRadius', parseInt(e.target.value))}
                                            className="w-full premium-slider"
                                        />
                                    </div>

                                    {/* Scale Control */}
                                    <div>
                                        <div className="flex justify-between mb-2">
                                            <h4 className="text-sm font-semibold text-white">Icon Size</h4>
                                            <span className="text-blue-400 font-mono text-xs">{Math.round((widgetConfig.theme.iconScale || 1) * 100)}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0.5"
                                            max="1.5"
                                            step="0.05"
                                            value={widgetConfig.theme.iconScale || 1}
                                            onChange={(e) => updateTheme('iconScale', parseFloat(e.target.value))}
                                            className="w-full premium-slider"
                                        />
                                    </div>
                                </div>



                                <div className="grid grid-cols-8 gap-3 max-w-4xl">
                                    {[
                                        '#FFFFFF', '#000000', '#F8FAFC', '#94A3B8',
                                        '#EF4444', '#F97316', '#FACC15', '#22C55E',
                                        '#3B82F6', '#8B5CF6', '#EC4899', '#F43F5E',
                                        '#1E293B', '#14B8A6', '#6366F1', '#A855F7'
                                    ].map(color => (
                                        <button
                                            key={color}
                                            onClick={() => updateTheme('iconColor', color)}
                                            className={`aspect-square rounded-lg transition-all duration-300 ${widgetConfig.theme.iconColor === color
                                                ? 'ring-4 ring-white shadow-xl z-10'
                                                : 'hover:ring-2 hover:ring-white/50 shadow-md'
                                                }`}
                                            style={{ backgroundColor: color }}
                                        />
                                    ))}
                                </div>
                                {/* Custom Icon Color Input */}
                                <div className="mt-4 flex items-center gap-4 bg-white/5 p-3 rounded-lg border border-white/10 w-fit">
                                    <label className="text-sm font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                    <div className="flex-1 flex gap-2 items-center bg-white/5 rounded-lg border border-white/20 p-2">
                                        <div className="w-6 h-6 rounded border border-white/20" style={{ backgroundColor: widgetConfig.theme.iconColor || '#FFF' }} />
                                        <span className="text-[var(--text-secondary)] font-mono">#</span>
                                        <input
                                            type="text"
                                            value={widgetConfig.theme.iconColor?.replace('#', '') || ''}
                                            onChange={(e) => updateTheme('iconColor', '#' + e.target.value.replace('#', ''))}
                                            className="flex-1 bg-transparent border-none text-white font-mono text-sm focus:ring-0 px-1"
                                            maxLength={6}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
