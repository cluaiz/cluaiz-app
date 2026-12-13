import { ElasticSlider } from '@cluaiz/ui/choice';
import { Input } from '@cluaiz/ui/input';
import { useWidgetDesign } from './designContext';
import type { WidgetConfig } from './design';

export function ColorsDesigner() {
    const { widgetConfig, activeColorPart, setActiveColorPart, activeIconPart, setActiveIconPart, updateTheme, updateRobot } = useWidgetDesign();
    return (
        <div className="space-y-2xl animate-in fade-in slide-in-from-bottom-4 duration-slow">
            {widgetConfig.icon.type === 'robot' ? (
                <>


                    <div>
                        <div className="space-y-xl">
                            {/* Part Selector Tabs */}
                            <div className="flex flex-wrap gap-sm p-xs bg-black/20 rounded-[var(--radius-lg)] border border-white/10">
                                {['body', 'eyes', 'cheeks', 'lips', 'ears', 'eyebrows'].map((part) => (
                                    <button
                                        key={part}
                                        onClick={() => setActiveColorPart(part as any)}
                                        className={`flex-1 px-md py-sm rounded-[var(--radius-md)] text-sm font-semibold uppercase tracking-wider transition-all duration-normal ${activeColorPart === part
                                            ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] border border-[var(--accent-color)]/30 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                                            : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                            }`}
                                    >
                                        {part}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-semibold text-[var(--text-primary)] capitalize">{activeColorPart} Color</h3>
                                    <p className="text-[var(--text-secondary)] text-base">
                                        {activeColorPart === 'body' && widgetConfig.robot.useGradient
                                            ? 'Select a gradient for the body'
                                            : `Choose a solid color for ${activeColorPart}`}
                                    </p>
                                </div>

                                {/* Gradient Toggle - Only for Body */}
                                {activeColorPart === 'body' && (
                                    <button
                                        onClick={() => updateRobot('useGradient', !widgetConfig.robot.useGradient)}
                                        className={`px-lg py-sm rounded-[var(--radius-md)] text-sm font-semibold tracking-wider transition-all border ${widgetConfig.robot.useGradient
                                            ? 'bg-[var(--accent-color)]/20 text-[var(--accent-color)] border-[var(--accent-color)]/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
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
                                <div className="grid grid-cols-8 gap-md max-w-4xl">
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
                                            className={`aspect-square rounded-[var(--radius-lg)] transition-all duration-slow ${widgetConfig.robot.gradientColor1 === g.c1 && widgetConfig.robot.gradientColor2 === g.c2
                                                ? 'ring-4 ring-white shadow-[var(--shadow-overlay)] z-sticky'
                                                : 'hover:ring-2 hover:ring-white/50 shadow-[var(--shadow-md)]'
                                                }`}
                                            style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                                        />
                                    ))}
                                </div>
                            ) : (
                                /* Solid Grid (32) */
                                <div className="grid grid-cols-8 gap-md max-w-4xl">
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
                                                className={`aspect-square rounded-[var(--radius-md)] transition-all duration-slow ${isActive
                                                    ? 'ring-4 ring-white shadow-[var(--shadow-overlay)] z-sticky'
                                                    : 'hover:ring-2 hover:ring-white/50 shadow-[var(--shadow-md)]'
                                                    }`}
                                                style={{ backgroundColor: color }}
                                            />
                                        );
                                    })}
                                </div>
                            )}

                            {/* Custom Input */}
                            {!widgetConfig.robot.useGradient &&
                                <div className="mt-lg flex w-fit items-center gap-lg bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10">
                                    <label className="text-base font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                    <div className=" flex gap-sm  items-center bg-white/5 rounded-[var(--radius-lg)] border border-white/20 p-sm">
                                        {(() => {
                                            const keyMap: Record<string, keyof WidgetConfig['robot']> = { body: 'bodyColor', eyes: 'eyeColor', cheeks: 'cheekColor', lips: 'lipColor', ears: 'earColor', eyebrows: 'eyebrowColor' };
                                            const targetKey = keyMap[activeColorPart];
                                            const value = widgetConfig.robot[targetKey] as string;

                                            return (
                                                <>
                                                    <div className="w-6 h-6 rounded-sm border border-white/20" style={{ backgroundColor: value }} />
                                                    <span className="text-[var(--text-secondary)] font-mono">#</span>
                                                    <Input
                                                        variant="bare"
                                                        type="text"
                                                        value={value?.replace('#', '') || ''}
                                                        onChange={(e) => updateRobot(targetKey as any, '#' + e.target.value.replace('#', ''))}
                                                        className="flex-1 bg-transparent border-none text-white font-mono text-base focus:ring-0 px-xs"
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
                                <div className="mt-lg flex gap-xl">
                                    <div className="flex items-center w-fit gap-md bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10">
                                        <label className="text-sm font-semibold text-slate-400">Start:</label>
                                        <div className=" flex gap-sm  items-center bg-white/5 rounded-[var(--radius-lg)] border border-white/20 p-sm">
                                            <div className="w-4 h-4 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.robot.gradientColor1 }} />
                                            <span className="text-slate-500 font-mono text-sm">#</span>
                                            <Input
                                                variant="bare"
                                                type="text"
                                                value={widgetConfig.robot.gradientColor1.replace('#', '')}
                                                onChange={(e) => updateRobot('gradientColor1', '#' + e.target.value.replace('#', ''))}
                                                className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-sm focus:ring-0 p-xs"
                                                placeholder="Start"
                                                maxLength={6}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center w-fit gap-md bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10">
                                        <label className="text-sm font-semibold text-slate-400">End:</label>
                                        <div className=" flex gap-sm  items-center bg-white/5 rounded-[var(--radius-lg)] border border-white/20 p-sm">
                                            <div className="w-4 h-4 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.robot.gradientColor2 }} />
                                            <span className="text-slate-500 font-mono text-sm">#</span>
                                            <Input
                                                variant="bare"
                                                type="text"
                                                value={widgetConfig.robot.gradientColor2.replace('#', '')}
                                                onChange={(e) => updateRobot('gradientColor2', '#' + e.target.value.replace('#', ''))}
                                                className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-sm focus:ring-0 p-xs"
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
                    <div className="space-y-xl">
                        {/* Icon Part Selector */}
                        <div className="flex p-xs bg-black/20 rounded-[var(--radius-lg)] border border-white/10">
                            {['box', 'icon'].map((part) => (
                                <button
                                    key={part}
                                    onClick={() => setActiveIconPart(part as any)}
                                    className={`flex-1 px-md py-sm rounded-[var(--radius-md)] text-base font-semibold uppercase tracking-wider transition-all duration-normal ${activeIconPart === part
                                        ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                                        : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                                        }`}
                                >
                                    {part}
                                </button>
                            ))}
                        </div>

                        <h3 className="text-xl font-semibold text-[var(--text-primary)] capitalize">{activeIconPart} Design</h3>

                        {/* Box Color Logic */}
                        {activeIconPart === 'box' && (
                            <div className="space-y-lg">
                                <div className="flex items-center justify-between mb-sm bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10">
                                    <div>
                                        <h3 className="text-base font-semibold text-white">Show Background</h3>
                                        <p className="text-sm text-slate-500">Enable container box</p>
                                    </div>
                                    <div className="flex bg-black/40 p-xs rounded-[var(--radius-lg)] border border-white/10">
                                        <button onClick={() => updateTheme('showBox', true)} className={`px-md py-xs rounded-[var(--radius-md)] text-sm font-medium transition-all ${widgetConfig.theme.showBox ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]' : 'text-slate-500 hover:text-white'}`}>On</button>
                                        <button onClick={() => updateTheme('showBox', false)} className={`px-md py-xs rounded-[var(--radius-md)] text-sm font-medium transition-all ${!widgetConfig.theme.showBox ? 'bg-[var(--status-error)] text-white shadow-[var(--shadow-sm)]' : 'text-slate-500 hover:text-white'}`}>Off</button>
                                    </div>
                                </div>
                                <div className={`space-y-lg transition-all duration-slow ${!widgetConfig.theme.showBox ? 'opacity-30 pointer-events-none grayscale blur-sm' : ''}`}>
                                    <div className="flex items-center justify-between mb-sm">
                                        <h3 className="text-base font-semibold text-white">Background Style</h3>
                                        <button
                                            onClick={() => updateTheme('useGradient', !widgetConfig.theme.useGradient)}
                                            className={`px-lg py-sm rounded-[var(--radius-md)] font-semibold text-sm transition-all duration-slow ${widgetConfig.theme.useGradient
                                                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-[var(--shadow-lg)]'
                                                : 'bg-white/10 text-slate-400 hover:bg-white/20'
                                                }`}
                                        >
                                            {widgetConfig.theme.useGradient ? '🎨 Gradient' : 'Solid'}
                                        </button>
                                    </div>

                                    {!widgetConfig.theme.useGradient ? (
                                        /* Solid Mode */
                                        <div className="space-y-lg">
                                            <div className="grid grid-cols-8 gap-md max-w-4xl">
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
                                                        className={`aspect-square rounded-[var(--radius-lg)] transition-all duration-slow ${widgetConfig.theme.primaryColor === color && widgetConfig.theme.secondaryColor === color
                                                            ? 'ring-4 ring-white shadow-[var(--shadow-overlay)] z-sticky'
                                                            : 'hover:ring-2 hover:ring-white/50 shadow-[var(--shadow-md)]'
                                                            }`}
                                                        style={{ backgroundColor: color }}
                                                    />
                                                ))}
                                            </div>
                                            {/* Custom Solid Input */}
                                            <div className="mt-lg flex w-fit items-center gap-lg bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10">
                                                <label className="text-base font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                                <div className="flex gap-sm items-center bg-white/5 rounded-[var(--radius-lg)] border border-white/20 p-sm">
                                                    <div className="w-6 h-6 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.theme.primaryColor }} />
                                                    <span className="text-[var(--text-secondary)] font-mono">#</span>
                                                    <Input
                                                        variant="bare"
                                                        type="text"
                                                        value={widgetConfig.theme.primaryColor.replace('#', '')}
                                                        onChange={(e) => {
                                                            const val = '#' + e.target.value.replace('#', '');
                                                            updateTheme('primaryColor', val);
                                                            updateTheme('secondaryColor', val);
                                                        }}
                                                        className="flex-1 bg-transparent border-none text-white font-mono text-base focus:ring-0 px-xs"
                                                        placeholder="000000"
                                                        maxLength={6}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Gradient Mode */

                                        <div className="space-y-lg">
                                            <div className="grid grid-cols-8 gap-md max-w-4xl">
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
                                                        className={`aspect-square rounded-[var(--radius-lg)] transition-all duration-slow ${widgetConfig.theme.primaryColor === g.c1
                                                            ? 'ring-4 ring-white shadow-[var(--shadow-overlay)] z-sticky'
                                                            : 'hover:ring-2 hover:ring-white/50 shadow-[var(--shadow-md)]'
                                                            }`}
                                                        style={{ background: `linear-gradient(135deg, ${g.c1}, ${g.c2})` }}
                                                    />
                                                ))}
                                            </div>

                                            {/* Manual Gradient Inputs */}
                                            <div className="mt-lg flex gap-xl">
                                                <div className="flex items-center gap-md bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10 w-fit">
                                                    <label className="text-sm font-semibold text-slate-400">Start:</label>
                                                    <div className="flex-1 flex gap-sm items-center bg-black/20 rounded-sm border border-white/10 p-sm">
                                                        <div className="w-4 h-4 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.theme.primaryColor }} />
                                                        <Input
                                                            variant="bare"
                                                            type="text"
                                                            value={widgetConfig.theme.primaryColor.replace('#', '')}
                                                            onChange={(e) => updateTheme('primaryColor', '#' + e.target.value.replace('#', ''))}
                                                            className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-sm focus:ring-0 p-xs"
                                                            maxLength={6}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-md bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10 w-fit">
                                                    <label className="text-sm font-semibold text-slate-400">End:</label>
                                                    <div className="flex-1 flex gap-sm items-center bg-black/20 rounded-sm border border-white/10 p-sm">
                                                        <div className="w-4 h-4 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.theme.secondaryColor }} />
                                                        <Input
                                                            variant="bare"
                                                            type="text"
                                                            value={widgetConfig.theme.secondaryColor.replace('#', '')}
                                                            onChange={(e) => updateTheme('secondaryColor', '#' + e.target.value.replace('#', ''))}
                                                            className="flex-1 min-w-0 bg-transparent border-none text-white font-mono text-sm focus:ring-0 p-xs"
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
                            <div className="space-y-xl">
                                {/* Shape & Size Controls */}
                                <div className="bg-white/5 p-lg rounded-[var(--radius-lg)] border border-white/10 space-y-5">
                                    {/* Radius Control */}
                                    <div>
                                        <div className="flex justify-between mb-sm">
                                            <h4 className="text-base font-semibold text-white">Box Softness</h4>
                                            <span className="text-[var(--accent-color)] font-mono text-sm">{widgetConfig.theme.boxRadius}%</span>
                                        </div>
                                        <ElasticSlider
                                            min={0}
                                            max={50}
                                            step={1}
                                            value={widgetConfig.theme.boxRadius}
                                            onChange={(val) => updateTheme('boxRadius', val)}
                                            ariaLabel="Box Softness"
                                            formatValue={(v) => `${v}%`}
                                        />
                                    </div>

                                    {/* Scale Control */}
                                    <div>
                                        <div className="flex justify-between mb-sm">
                                            <h4 className="text-base font-semibold text-white">Icon Size</h4>
                                            <span className="text-[var(--accent-color)] font-mono text-sm">{Math.round((widgetConfig.theme.iconScale || 1) * 100)}%</span>
                                        </div>
                                        <ElasticSlider
                                            min={0.5}
                                            max={1.5}
                                            step={0.05}
                                            value={widgetConfig.theme.iconScale || 1}
                                            onChange={(val) => updateTheme('iconScale', val)}
                                            ariaLabel="Icon Size"
                                            formatValue={(v) => `${Math.round(v * 100)}%`}
                                        />
                                    </div>
                                </div>



                                <div className="grid grid-cols-8 gap-md max-w-4xl">
                                    {[
                                        '#FFFFFF', '#000000', '#F8FAFC', '#94A3B8',
                                        '#EF4444', '#F97316', '#FACC15', '#22C55E',
                                        '#3B82F6', '#8B5CF6', '#EC4899', '#F43F5E',
                                        '#1E293B', '#14B8A6', '#6366F1', '#A855F7'
                                    ].map(color => (
                                        <button
                                            key={color}
                                            onClick={() => updateTheme('iconColor', color)}
                                            className={`aspect-square rounded-[var(--radius-md)] transition-all duration-slow ${widgetConfig.theme.iconColor === color
                                                ? 'ring-4 ring-white shadow-[var(--shadow-overlay)] z-sticky'
                                                : 'hover:ring-2 hover:ring-white/50 shadow-[var(--shadow-md)]'
                                                }`}
                                            style={{ backgroundColor: color }}
                                        />
                                    ))}
                                </div>
                                {/* Custom Icon Color Input */}
                                <div className="mt-lg flex items-center gap-lg bg-white/5 p-md rounded-[var(--radius-lg)] border border-white/10 w-fit">
                                    <label className="text-base font-semibold text-white whitespace-nowrap">Custom Hex:</label>
                                    <div className="flex-1 flex gap-sm items-center bg-white/5 rounded-[var(--radius-lg)] border border-white/20 p-sm">
                                        <div className="w-6 h-6 rounded-sm border border-white/20" style={{ backgroundColor: widgetConfig.theme.iconColor || '#FFF' }} />
                                        <span className="text-[var(--text-secondary)] font-mono">#</span>
                                        <Input
                                            variant="bare"
                                            type="text"
                                            value={widgetConfig.theme.iconColor?.replace('#', '') || ''}
                                            onChange={(e) => updateTheme('iconColor', '#' + e.target.value.replace('#', ''))}
                                            className="flex-1 bg-transparent border-none text-white font-mono text-base focus:ring-0 px-xs"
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
