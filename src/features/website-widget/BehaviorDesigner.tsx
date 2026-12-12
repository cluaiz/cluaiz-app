import { useWidgetDesign } from './designContext';
import { ICON_CLICK_BEHAVIORS, ICON_HOVER_BEHAVIORS, ROBOT_CLICK_BEHAVIORS, ROBOT_HOVER_BEHAVIORS } from './design';

export function BehaviorDesigner() {
    const { widgetConfig, updateBehavior, isRobot } = useWidgetDesign();
    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {(() => {
                const isRobot = widgetConfig.icon.type === 'robot';
                const category = isRobot ? 'robot' : 'icon';
                const hoverBehaviors = isRobot ? ROBOT_HOVER_BEHAVIORS : ICON_HOVER_BEHAVIORS;
                const clickBehaviors = isRobot ? ROBOT_CLICK_BEHAVIORS : ICON_CLICK_BEHAVIORS;

                return (
                    <>
                        {/* Header */}
                        <div className="bg-gradient-to-r from-purple-500/10 via-blue-500/10 to-cyan-500/10 border border-purple-500/20 rounded-2xl p-6">
                            <div className="flex items-start gap-4">
                                <div className="text-4xl">{isRobot ? '🧠' : '⚡'}</div>
                                <div className="flex-1">
                                    <h3 className="text-xl font-bold text-white mb-2">
                                        {isRobot ? 'Emotional Intelligence' : 'Energy Physics'}
                                    </h3>
                                    <p className="text-slate-300 text-sm mb-3">
                                        {isRobot
                                            ? 'Control how your robot reacts to humans'
                                            : 'Define magnetic and light behavior'}
                                    </p>
                                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 border border-white/20 rounded-full">
                                        <div className={`w-2 h-2 rounded-full ${isRobot ? 'bg-pink-400' : 'bg-cyan-400'} animate-pulse`}></div>
                                        <span className="text-xs font-semibold text-white">
                                            {isRobot ? 'Bio-Digital Mode' : 'Quantum Field Mode'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hover Section */}
                        <div>
                            <h4 className="text-base font-semibold text-white mb-4">
                                {isRobot ? '👀 Awareness (Hover)' : '🧲 Field Effect (Hover)'}
                            </h4>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {hoverBehaviors.map((b) => (
                                    <button
                                        key={b.id}
                                        onClick={() => updateBehavior(category, 'hover', b.id)}
                                        className={`p-4 rounded-lg text-center transition-all ${
                                            // @ts-ignore
                                            widgetConfig.behavior[category].hover === b.id
                                                ? 'bg-blue-600/20 border-2 border-blue-500 shadow-lg shadow-blue-500/20'
                                                : 'bg-white/5 border border-white/10 hover:bg-white/10'
                                            }`}
                                    >
                                        <div className="text-3xl mb-2">{b.emoji}</div>
                                        <div className="font-semibold text-white text-sm">{b.name}</div>
                                        <div className="text-xs text-slate-400">{b.desc}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Click Section */}
                        <div>
                            <h4 className="text-base font-semibold text-white mb-4">
                                {isRobot ? '👆 Interaction (Click)' : '💥 Impact (Click)'}
                            </h4>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {clickBehaviors.map((b) => (
                                    <button
                                        key={b.id}
                                        onClick={() => updateBehavior(category, 'click', b.id)}
                                        className={`p-4 rounded-lg text-center transition-all ${
                                            // @ts-ignore
                                            widgetConfig.behavior[category].click === b.id
                                                ? 'bg-purple-600/20 border-2 border-purple-500 shadow-lg shadow-purple-500/20'
                                                : 'bg-white/5 border border-white/10 hover:bg-white/10'
                                            }`}
                                    >
                                        <div className="text-3xl mb-2">{b.emoji}</div>
                                        <div className="font-semibold text-white text-sm">{b.name}</div>
                                        <div className="text-xs text-slate-400">{b.desc}</div>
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
