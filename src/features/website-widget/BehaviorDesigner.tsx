import { useWidgetDesign } from './designContext';
import { ICON_CLICK_BEHAVIORS, ICON_HOVER_BEHAVIORS, ROBOT_CLICK_BEHAVIORS, ROBOT_HOVER_BEHAVIORS } from './design';

export function BehaviorDesigner() {
    const { widgetConfig, updateBehavior, isRobot } = useWidgetDesign();
    return (
        <div className="space-y-xl animate-in fade-in slide-in-from-bottom-4 duration-slow">
            {(() => {
                const isRobot = widgetConfig.icon.type === 'robot';
                const category = isRobot ? 'robot' : 'icon';
                const hoverBehaviors = isRobot ? ROBOT_HOVER_BEHAVIORS : ICON_HOVER_BEHAVIORS;
                const clickBehaviors = isRobot ? ROBOT_CLICK_BEHAVIORS : ICON_CLICK_BEHAVIORS;

                return (
                    <>
                        {/* Header */}
                        <div className="bg-gradient-to-r from-purple-500/10 via-blue-500/10 to-cyan-500/10 border border-purple-500/20 rounded-[var(--radius-lg)] p-xl">
                            <div className="flex items-start gap-lg">
                                <div className="text-5xl">{isRobot ? '🧠' : '⚡'}</div>
                                <div className="flex-1">
                                    <h3 className="text-2xl font-bold text-white mb-sm">
                                        {isRobot ? 'Emotional Intelligence' : 'Energy Physics'}
                                    </h3>
                                    <p className="text-slate-300 text-base mb-md">
                                        {isRobot
                                            ? 'Control how your robot reacts to humans'
                                            : 'Define magnetic and light behavior'}
                                    </p>
                                    <div className="inline-flex items-center gap-sm px-md py-1.5 bg-white/10 border border-white/20 rounded-full">
                                        <div className={`w-2 h-2 rounded-full ${isRobot ? 'bg-pink-400' : 'bg-cyan-400'} animate-pulse`}></div>
                                        <span className="text-sm font-semibold text-white">
                                            {isRobot ? 'Bio-Digital Mode' : 'Quantum Field Mode'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hover Section */}
                        <div>
                            <h4 className="text-lg font-semibold text-white mb-lg">
                                {isRobot ? '👀 Awareness (Hover)' : '🧲 Field Effect (Hover)'}
                            </h4>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
                                {hoverBehaviors.map((b) => (
                                    <button
                                        key={b.id}
                                        onClick={() => updateBehavior(category, 'hover', b.id)}
                                        className={`p-lg rounded-[var(--radius-md)] text-center transition-all ${
                                            // @ts-ignore
                                            widgetConfig.behavior[category].hover === b.id
                                                ? 'bg-[var(--accent-color)]/20 border-2 border-[var(--accent-color)] shadow-[var(--shadow-lg)] shadow-[color:var(--accent-color)]/20'
                                                : 'bg-white/5 border border-white/10 hover:bg-white/10'
                                            }`}
                                    >
                                        <div className="text-4xl mb-sm">{b.emoji}</div>
                                        <div className="font-semibold text-white text-base">{b.name}</div>
                                        <div className="text-sm text-slate-400">{b.desc}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Click Section */}
                        <div>
                            <h4 className="text-lg font-semibold text-white mb-lg">
                                {isRobot ? '👆 Interaction (Click)' : '💥 Impact (Click)'}
                            </h4>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
                                {clickBehaviors.map((b) => (
                                    <button
                                        key={b.id}
                                        onClick={() => updateBehavior(category, 'click', b.id)}
                                        className={`p-lg rounded-[var(--radius-md)] text-center transition-all ${
                                            // @ts-ignore
                                            widgetConfig.behavior[category].click === b.id
                                                ? 'bg-purple-600/20 border-2 border-purple-500 shadow-[var(--shadow-lg)] shadow-purple-500/20'
                                                : 'bg-white/5 border border-white/10 hover:bg-white/10'
                                            }`}
                                    >
                                        <div className="text-4xl mb-sm">{b.emoji}</div>
                                        <div className="font-semibold text-white text-base">{b.name}</div>
                                        <div className="text-sm text-slate-400">{b.desc}</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                );
            })()}
        </div>
    );
}
