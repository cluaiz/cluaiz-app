import { Lucide } from '../../../packages/sdk/src/icons';
import { useWidgetDesign } from './designContext';
import type { WidgetConfig } from './design';

const THEME_OPTIONS = [
    { value: 'auto', label: 'Auto', icon: Lucide.Sparkles, desc: 'Follows system' },
    { value: 'light', label: 'Light', icon: Lucide.Sun, desc: 'Always light' },
    { value: 'dark', label: 'Dark', icon: Lucide.Moon, desc: 'Always dark' }
] as const;

const COLOR_PRESETS = [
    { value: '#3B82F6', label: 'Blue', color: 'bg-blue-500' },
    { value: '#8B5CF6', label: 'Purple', color: 'bg-purple-500' },
    { value: '#10B981', label: 'Green', color: 'bg-green-500' },
    { value: '#F59E0B', label: 'Orange', color: 'bg-orange-500' },
    { value: '#EC4899', label: 'Pink', color: 'bg-pink-500' },
    { value: '#06B6D4', label: 'Cyan', color: 'bg-cyan-500' },
    { value: '#EF4444', label: 'Red', color: 'bg-red-500' },
    { value: '#84CC16', label: 'Lime', color: 'bg-lime-500' }
] as const;

export function WindowDesigner() {
    const { widgetConfig, isEditing, updateWindow } = useWidgetDesign();
    const windowConfig = widgetConfig.window;
    const handleConfigChange = (updates: Partial<WidgetConfig['window']>) => {
        for (const key of Object.keys(updates) as (keyof WidgetConfig['window'])[]) updateWindow(key, updates[key]);
    };
    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className={`${!isEditing ? 'opacity-90 pointer-events-none' : ''}`}>
                <div className="max-w-4xl mx-auto space-y-8">

                    {/* Theme Mode */}
                    <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
                        <div className="mb-6">
                            <h3 className="text-lg font-semibold text-white mb-2">Theme Mode</h3>
                            <p className="text-sm text-slate-400">Choose how the chat window adapts to light and dark modes</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {THEME_OPTIONS.map((option) => {
                                const Icon = option.icon;
                                const isSelected = windowConfig.theme === option.value;
                                return (
                                    <button
                                        key={option.value}
                                        onClick={() => isEditing && handleConfigChange({ theme: option.value })}
                                        disabled={!isEditing}
                                        className={`p-6 rounded-lg border-2 transition-all ${isSelected
                                            ? 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/20'
                                            : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                                            } ${!isEditing ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                                    >
                                        <div className="flex flex-col items-center gap-3">
                                            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isSelected ? 'bg-blue-500/20' : 'bg-white/5'
                                                }`}>
                                                <Icon className={`w-6 h-6 ${isSelected ? 'text-blue-400' : 'text-slate-400'}`} />
                                            </div>
                                            <div className="text-center">
                                                <div className={`font-semibold ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                                                    {option.label}
                                                </div>
                                                <div className="text-xs text-slate-500 mt-1">{option.desc}</div>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Primary Color */}
                    <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
                        <div className="mb-6">
                            <h3 className="text-lg font-semibold text-white mb-2">Primary Color</h3>
                            <p className="text-sm text-slate-400">Set the accent color for buttons, headers, and highlights</p>
                        </div>

                        {/* Color Mode Toggle */}
                        <div className="mb-6">
                            <label className="text-slate-300 mb-3 block">Color Mode</label>
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={() => isEditing && handleConfigChange({ colorMode: 'auto' })}
                                    disabled={!isEditing}
                                    className={`p-4 rounded-lg border-2 transition-all ${windowConfig.colorMode === 'auto'
                                        ? 'border-purple-500 bg-purple-500/10'
                                        : 'border-white/10 hover:border-white/20'
                                        } ${!isEditing ? 'cursor-not-allowed opacity-50' : ''}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <Lucide.Sparkles className={`w-5 h-5 ${windowConfig.colorMode === 'auto' ? 'text-purple-400' : 'text-slate-400'}`} />
                                        <div className="text-left">
                                            <div className="font-semibold text-white text-sm">Auto</div>
                                            <div className="text-xs text-slate-500">Matches launcher icon</div>
                                        </div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => isEditing && handleConfigChange({ colorMode: 'custom' })}
                                    disabled={!isEditing}
                                    className={`p-4 rounded-lg border-2 transition-all ${windowConfig.colorMode === 'custom'
                                        ? 'border-blue-500 bg-blue-500/10'
                                        : 'border-white/10 hover:border-white/20'
                                        } ${!isEditing ? 'cursor-not-allowed opacity-50' : ''}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <Lucide.Palette className={`w-5 h-5 ${windowConfig.colorMode === 'custom' ? 'text-blue-400' : 'text-slate-400'}`} />
                                        <div className="text-left">
                                            <div className="font-semibold text-white text-sm">Custom</div>
                                            <div className="text-xs text-slate-500">Choose your own color</div>
                                        </div>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* Color Picker (Only shown when Custom is selected) */}
                        {windowConfig.colorMode === 'custom' && (
                            <div className="mt-6 animate-in fade-in slide-in-from-top-4 duration-300">
                                <label className="text-slate-300 mb-3 block">Choose Color</label>
                                <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
                                    {COLOR_PRESETS.map((preset) => (
                                        <button
                                            key={preset.value}
                                            onClick={() => isEditing && handleConfigChange({ customColor: preset.value })}
                                            disabled={!isEditing}
                                            className={`w-full h-14 rounded-lg ${preset.color} transition-all ${windowConfig.customColor === preset.value
                                                ? 'ring-4 ring-white ring-offset-2 ring-offset-slate-900 scale-110'
                                                : 'hover:scale-105'
                                                } ${!isEditing ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                                            title={preset.label}
                                        />
                                    ))}
                                </div>

                                {/* Custom Hex Input */}
                                <div className="mt-4">
                                    <label className="text-slate-400 text-sm mb-2 block">Or enter hex code:</label>
                                    <input
                                        type="text"
                                        value={windowConfig.customColor}
                                        onChange={(e) => handleConfigChange({ customColor: e.target.value })}
                                        disabled={!isEditing}
                                        placeholder="#3B82F6"
                                        className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all disabled:opacity-50"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    
                </div>
            </div>
        </div>
    );
}
