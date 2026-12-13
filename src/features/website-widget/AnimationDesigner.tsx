import { ElasticSlider } from '@cluaiz/ui/choice';
import { useWidgetDesign } from './designContext';
import { ENTRANCE_ANIMATIONS } from './design';

export function AnimationDesigner() {
    const { widgetConfig, activeMotionTab, setActiveMotionTab, setActiveSection, updateTheme, updateAnimation, isRobot, currentAnimations, currentAnimation } = useWidgetDesign();
    return (
        <div className="space-y-xl animate-in fade-in slide-in-from-bottom-4 duration-slow">
            {/* Sub-Tabs for Icon vs Box Animations */}
            {/* Sub-Tabs for Icon vs Box Animations - Hide for Robot */}
            {!isRobot && (
                <div className="flex gap-md p-xs bg-white/5 rounded-[var(--radius-lg)] border border-white/10">
                    <button
                        onClick={() => setActiveMotionTab('icon')}
                        className={`flex-1 px-xl py-md rounded-[var(--radius-md)] text-base font-medium transition-all ${activeMotionTab === 'icon'
                            ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[var(--shadow-lg)]'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                    >
                        {isRobot ? '🤖 Icon Animation' : '⚡ Icon Animation'}
                    </button>
                    <button
                        onClick={() => setActiveMotionTab('box')}
                        className={`flex-1 px-xl py-md rounded-[var(--radius-md)] text-base font-medium transition-all ${activeMotionTab === 'box'
                            ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[var(--shadow-lg)]'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                    >
                        📦 Box Animation
                    </button>
                </div>
            )}

            {/* Icon Animation Tab */}
            {/* Icon Animation Tab */}
            {(activeMotionTab === 'icon' || isRobot) && (
                <>
                    <div>
                        <div className="mb-xl">
                            <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-sm">
                                {isRobot ? '🤖 Character Personality' : '✨ Energy Style'}
                            </h3>
                            <p className="text-[var(--text-secondary)] text-base">
                                {isRobot
                                    ? 'Choose how your bot expresses its personality when idle'
                                    : 'Select the abstract animation that matches your brand energy'
                                }
                            </p>
                        </div>

                        {/* Motion Selection Grid (3x2) */}
                        <div className="grid grid-cols-3 gap-lg max-w-4xl">
                            {currentAnimations.map(({ id, name, desc, emoji }) => (
                                <button
                                    key={id}
                                    onClick={() => updateAnimation(isRobot ? 'robot' : 'simple', id)}
                                    className={`group relative p-xl rounded-[var(--radius-md)] border-2 transition-all duration-slow overflow-hidden ${currentAnimation === id
                                        ? 'border-purple-500 bg-purple-500/10 shadow-[var(--shadow-lg)] shadow-purple-500/30 scale-105'
                                        : 'border-white/10 hover:border-white/20 hover:bg-white/5 hover:scale-102'
                                        }`}
                                >
                                    {/* Preview Dot with Animation */}
                                    <div className="flex justify-center mb-lg">
                                        <div className={`w-16 h-16 rounded-full flex items-center justify-center text-4xl transition-all duration-slow ${currentAnimation === id
                                            ? 'bg-purple-500/20 scale-110'
                                            : 'bg-white/5 group-hover:bg-white/10'
                                            }`}>
                                            <span className={`${currentAnimation === id ? 'motion-preview-active' : ''
                                                }`}>
                                                {emoji}
                                            </span>
                                        </div>
                                    </div>

                                    <h4 className={`font-semibold mb-sm text-center transition-colors ${currentAnimation === id ? 'text-purple-400' : 'text-white'
                                        }`}>
                                        {name}
                                    </h4>
                                    <p className="text-sm text-slate-500 text-center">{desc}</p>

                                    {/* Active Indicator */}
                                    {currentAnimation === id && (
                                        <div className="absolute top-3 right-3">
                                            <div className="w-3 h-3 bg-purple-500 rounded-full animate-pulse" />
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Entrance Animation */}
                    <div>
                        <div className="mb-xl">
                            <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-sm">🎬 Entrance Animation</h3>
                            <p className="text-[var(--text-secondary)] text-base">How your widget appears when the page loads</p>
                        </div>

                        <div className="grid grid-cols-3 gap-lg max-w-3xl">
                            {ENTRANCE_ANIMATIONS.map(({ id, name, desc, emoji }) => (
                                <button
                                    key={id}
                                    onClick={() => updateAnimation('entrance', id)}
                                    className={`p-5 rounded-[var(--radius-md)] border-2 transition-all duration-slow ${widgetConfig.animation.entrance === id
                                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/10 shadow-[var(--shadow-lg)] shadow-[color:var(--accent-color)]/20'
                                        : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                                        }`}
                                >
                                    <div className="text-3xl mb-sm text-center">{emoji}</div>
                                    <h4 className={`font-semibold text-base mb-xs text-center ${widgetConfig.animation.entrance === id ? 'text-[var(--accent-color)]' : 'text-white'
                                        }`}>
                                        {name}
                                    </h4>
                                    <p className="text-sm text-slate-500 text-center">{desc}</p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Deep Animation Controls */}
                    <div className="bg-gradient-to-br from-slate-900/50 to-slate-800/50 border border-slate-700/50 rounded-[var(--radius-lg)] p-xl max-w-4xl">
                        <div className="mb-xl">
                            <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-sm">⚙️ Fine-Tune Animation</h3>
                            <p className="text-[var(--text-secondary)] text-base">Adjust speed and intensity for perfect animation feel</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2xl">
                            {/* Speed Control */}
                            <div>
                                <div className="flex justify-between mb-lg">
                                    <label className="text-base font-medium text-slate-300">Animation Speed</label>
                                    <span className="text-[var(--accent-color)] font-semibold text-base">
                                        {widgetConfig.animation.speed === 0.5 ? 'Slow' :
                                            widgetConfig.animation.speed === 1.0 ? 'Normal' :
                                                widgetConfig.animation.speed === 1.5 ? 'Fast' : 'Very Fast'}
                                    </span>
                                </div>
                                <div className="space-y-sm">
                                    <ElasticSlider
                                        min={0.5}
                                        max={2}
                                        step={0.5}
                                        value={widgetConfig.animation.speed}
                                        onChange={(val) => updateAnimation('speed', val)}
                                        ariaLabel="Animation Speed"
                                        formatValue={(v) => `${v}x`}
                                    />
                                    <div className="flex justify-between text-sm text-slate-500">
                                        <span>0.5x</span>
                                        <span>1.0x</span>
                                        <span>1.5x</span>
                                        <span>2.0x</span>
                                    </div>
                                </div>
                                <p className="text-sm text-slate-500 mt-md">
                                    {widgetConfig.animation.speed < 1 ? '🐌 Slower animations feel more relaxed and professional' :
                                        widgetConfig.animation.speed === 1 ? '⚡ Normal speed works for most use cases' :
                                            '🚀 Faster animations grab attention and feel energetic'}
                                </p>
                            </div>

                            {/* Intensity Control */}
                            <div>
                                <div className="flex justify-between mb-lg">
                                    <label className="text-base font-medium text-slate-300">Animation Intensity</label>
                                    <span className="text-purple-400 font-semibold text-base">
                                        {widgetConfig.animation.intensity === 0.5 ? 'Subtle' :
                                            widgetConfig.animation.intensity === 1.0 ? 'Normal' : 'Strong'}
                                    </span>
                                </div>
                                <div className="space-y-sm">
                                    <ElasticSlider
                                        min={0.5}
                                        max={1.5}
                                        step={0.5}
                                        value={widgetConfig.animation.intensity}
                                        onChange={(val) => updateAnimation('intensity', val)}
                                        ariaLabel="Animation Intensity"
                                        formatValue={(v) => v === 0.5 ? 'Subtle' : v === 1.0 ? 'Normal' : 'Strong'}
                                    />
                                    <div className="flex justify-between text-sm text-slate-500">
                                        <span>Subtle</span>
                                        <span>Normal</span>
                                        <span>Strong</span>
                                    </div>
                                </div>
                                <p className="text-sm text-slate-500 mt-md">
                                    {widgetConfig.animation.intensity < 1 ? '✨ Subtle movements are elegant and non-distracting' :
                                        widgetConfig.animation.intensity === 1 ? '💫 Normal intensity balances visibility and subtlety' :
                                            '💥 Strong animations are bold and eye-catching'}
                                </p>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Box Animation Tab */}
            {activeMotionTab === 'box' && (
                <>
                    {!widgetConfig.theme.showBox ? (
                        <div className="bg-gradient-to-r from-orange-500/10 to-[var(--status-error)]/10 border border-orange-500/20 rounded-[var(--radius-lg)] p-2xl max-w-4xl">
                            <div className="flex items-start gap-lg">
                                <div className="text-6xl">📦</div>
                                <div>
                                    <h3 className="text-2xl font-bold text-white mb-md">Background Box is Disabled</h3>
                                    <p className="text-slate-300 mb-lg">
                                        Box animations can only be configured when the background box is visible.
                                    </p>
                                    <div className="bg-black/20 rounded-[var(--radius-lg)] p-lg border border-orange-500/30">
                                        <p className="text-base text-slate-400 mb-sm">
                                            <strong className="text-white">To enable box animations:</strong>
                                        </p>
                                        <ol className="text-base text-slate-400 space-y-xs ml-lg list-decimal">
                                            <li>Go to the <strong className="text-orange-400">Colors</strong> tab</li>
                                            <li>Find the <strong className="text-orange-400">"Show Background Box"</strong> toggle</li>
                                            <li>Turn it <strong className="text-[var(--status-success)]">ON</strong></li>
                                            <li>Return here to configure animations</li>
                                        </ol>
                                    </div>
                                    <button
                                        onClick={() => setActiveSection('colors')}
                                        className="mt-lg px-5 py-2.5 bg-gradient-to-r from-orange-600 to-[var(--status-error)] hover:from-orange-700 hover:to-red-700 text-white rounded-[var(--radius-md)] font-medium text-base transition-all hover:scale-105 shadow-[var(--shadow-lg)]"
                                    >
                                        → Go to Colors Tab
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <div className="mb-xl">
                                <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-sm">
                                    Box Animation <span className="text-base font-normal text-slate-400">(Background Box)</span>
                                </h3>
                                <p className="text-base text-slate-400">
                                    Choose how the background box animates when visible
                                </p>
                            </div>

                            <div className="bg-white/5 p-xl rounded-[var(--radius-lg)] border border-white/10 max-w-4xl">
                                <div className="grid grid-cols-5 gap-md mb-xl">
                                    {['none', 'pulse', 'glow', 'ripple', 'morph', 'shake', 'bounce', 'swing', 'beat', 'tilt'].map((anim) => (
                                        <button
                                            key={anim}
                                            onClick={() => updateTheme('boxAnimation', anim as any)}
                                            className={`px-md py-md rounded-[var(--radius-md)] text-base font-medium capitalize transition-all ${(widgetConfig.theme.boxAnimation || 'none') === anim
                                                ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-[var(--shadow-lg)] ring-2 ring-purple-400'
                                                : 'bg-black/40 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'
                                                }`}
                                        >
                                            {anim}
                                        </button>
                                    ))}
                                </div>

                                {/* Animation Speed - Only show if animation is not 'none' */}
                                {widgetConfig.theme.boxAnimation && widgetConfig.theme.boxAnimation !== 'none' && (
                                    <>
                                        <div className="border-t border-white/10 pt-xl">
                                            <div className="flex items-center justify-between mb-lg">
                                                <label className="text-base font-medium text-slate-300">Animation Speed</label>
                                                <span className="text-purple-400 font-semibold">{widgetConfig.animation.speed}x</span>
                                            </div>

                                            {/* Speed Presets */}
                                            <div className="grid grid-cols-3 gap-md mb-lg">
                                                <button
                                                    onClick={() => updateAnimation('speed', 0.75)}
                                                    className={`px-lg py-md rounded-[var(--radius-md)] text-base font-medium transition-all ${widgetConfig.animation.speed === 0.75
                                                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] ring-2 ring-[var(--accent-color)]'
                                                        : 'bg-black/40 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'
                                                        }`}
                                                >
                                                    🐌 Slow
                                                </button>
                                                <button
                                                    onClick={() => updateAnimation('speed', 1.5)}
                                                    className={`px-lg py-md rounded-[var(--radius-md)] text-base font-medium transition-all ${widgetConfig.animation.speed === 1.5
                                                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] ring-2 ring-[var(--accent-color)]'
                                                        : 'bg-black/40 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'
                                                        }`}
                                                >
                                                    ⚡ Normal
                                                </button>
                                                <button
                                                    onClick={() => updateAnimation('speed', 2)}
                                                    className={`px-lg py-md rounded-[var(--radius-md)] text-base font-medium transition-all ${widgetConfig.animation.speed === 2
                                                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] ring-2 ring-[var(--accent-color)]'
                                                        : 'bg-black/40 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'
                                                        }`}
                                                >
                                                    🚀 Fast
                                                </button>
                                            </div>

                                            {/* Fine-tune Slider */}
                                            <div className="space-y-sm">
                                                <label className="text-sm text-slate-500">Fine-tune</label>
                                                <ElasticSlider
                                                    min={0.25}
                                                    max={2}
                                                    step={0.05}
                                                    value={widgetConfig.animation.speed}
                                                    onChange={(val) => updateAnimation('speed', val)}
                                                    ariaLabel="Fine-tune speed"
                                                    formatValue={(v) => `${v}x`}
                                                />
                                                <div className="flex justify-between text-sm text-slate-600">
                                                    <span>0.25x</span>
                                                    <span>2x</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Moment/Intensity Control */}
                                        <div className="border-t border-white/10 pt-xl mt-xl">
                                            <div className="flex items-center justify-between mb-lg">
                                                <label className="text-base font-medium text-slate-300">
                                                    Moment (Intensity)
                                                </label>
                                                <span className="text-purple-400 font-semibold">{widgetConfig.animation.intensity}</span>
                                            </div>
                                            <div className="space-y-sm">
                                                <ElasticSlider
                                                    min={0.5}
                                                    max={2}
                                                    step={0.1}
                                                    value={widgetConfig.animation.intensity}
                                                    onChange={(val) => updateAnimation('intensity', val)}
                                                    ariaLabel="Moment intensity"
                                                    formatValue={(v) => `${v}`}
                                                />
                                                <div className="flex justify-between text-sm text-slate-600">
                                                    <span>Subtle</span>
                                                    <span>Strong</span>
                                                </div>
                                            </div>
                                            <p className="text-sm text-slate-500 mt-md italic">
                                                {widgetConfig.theme.boxAnimation === 'bounce' && '💪 Controls bounce height and force'}
                                                {widgetConfig.theme.boxAnimation === 'glow' && '✨ Controls glow radius and smoothness'}
                                                {widgetConfig.theme.boxAnimation === 'pulse' && '💓 Controls pulse scale intensity'}
                                                {widgetConfig.theme.boxAnimation === 'swing' && '⚖️ Controls swing rotation angle'}
                                                {widgetConfig.theme.boxAnimation === 'beat' && '❤️ Controls heartbeat pump strength'}
                                                {widgetConfig.theme.boxAnimation === 'tilt' && '🎭 Controls 3D tilt angle'}
                                                {widgetConfig.theme.boxAnimation === 'ripple' && '🌊 Controls wave expansion size'}
                                                {!['bounce', 'glow', 'pulse', 'swing', 'beat', 'tilt', 'ripple'].includes(widgetConfig.theme.boxAnimation || '') && '⚡ Controls animation intensity'}
                                            </p>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                </>
            )}
        </div>
    );
}
