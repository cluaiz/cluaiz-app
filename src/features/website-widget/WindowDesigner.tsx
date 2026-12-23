import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import type { WidgetConfig } from './design';
import { useWidgetDesign } from './designContext';

const THEME_OPTIONS = [
    { value: 'auto', label: 'Auto', icon: Lucide.Sparkles, desc: 'Follows system' },
    { value: 'light', label: 'Light', icon: Lucide.Sun, desc: 'Always light' },
    { value: 'dark', label: 'Dark', icon: Lucide.Moon, desc: 'Always dark' },
] as const;

const COLOR_PRESETS = [
    { value: '#3B82F6', label: 'Blue' },
    { value: '#8B5CF6', label: 'Purple' },
    { value: '#10B981', label: 'Green' },
    { value: '#F59E0B', label: 'Amber' },
    { value: '#EC4899', label: 'Pink' },
    { value: '#06B6D4', label: 'Cyan' },
    { value: '#EF4444', label: 'Red' },
    { value: '#84CC16', label: 'Lime' },
] as const;

export function WindowDesigner() {
    const { widgetConfig, isEditing, updateWindow } = useWidgetDesign();
    const windowConfig = widgetConfig.window;
    const handleConfigChange = (updates: Partial<WidgetConfig['window']>) => {
        for (const key of Object.keys(updates) as (keyof WidgetConfig['window'])[]) {
            updateWindow(key, updates[key]);
        }
    };

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader>
                    <CardTitle>Theme mode</CardTitle>
                    <CardDescription>Choose how the chat window adapts to light and dark modes.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 gap-md md:grid-cols-3">
                        {THEME_OPTIONS.map(option => {
                            const Icon = option.icon;
                            const selected = windowConfig.theme === option.value;
                            return (
                                <Card
                                    key={option.value}
                                    padding="md"
                                    interactive={isEditing}
                                    selected={selected}
                                    className="bg-[var(--bg-primary)]"
                                    onClick={() => isEditing && handleConfigChange({ theme: option.value })}
                                >
                                    <div className="flex flex-col items-center gap-sm text-center">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                                            <Icon size={18} aria-hidden="true" />
                                        </div>
                                        <div className="space-y-xs">
                                            <div className="text-base font-semibold text-[var(--text-primary)]">{option.label}</div>
                                            <div className="text-xs text-[var(--text-secondary)]">{option.desc}</div>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            <Card padding="md">
                <CardHeader>
                    <CardTitle>Accent color</CardTitle>
                    <CardDescription>Match the launcher color or pick a custom window accent.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-lg">
                    <Tabs<'auto' | 'custom'>
                        variant="segment"
                        size="sm"
                        aria-label="Window color mode"
                        value={windowConfig.colorMode}
                        onChange={colorMode => isEditing && handleConfigChange({ colorMode })}
                        items={[
                            { id: 'auto', label: 'Auto' },
                            { id: 'custom', label: 'Custom' },
                        ]}
                    />

                    {windowConfig.colorMode === 'custom' && (
                        <div className="space-y-md">
                            <div className="grid grid-cols-4 gap-sm md:grid-cols-8">
                                {COLOR_PRESETS.map(preset => {
                                    const selected = windowConfig.customColor === preset.value;
                                    return (
                                        <button
                                            key={preset.value}
                                            type="button"
                                            title={preset.label}
                                            aria-label={preset.label}
                                            aria-pressed={selected}
                                            disabled={!isEditing}
                                            onClick={() => isEditing && handleConfigChange({ customColor: preset.value })}
                                            className={`h-9 w-full rounded-md border transition-colors ${
                                                selected ? 'border-2 border-[var(--text-primary)]' : 'border-[var(--border-color)]'
                                            }`}
                                            style={{ backgroundColor: preset.value }}
                                        />
                                    );
                                })}
                            </div>
                            <Input
                                label="Custom hex color"
                                labelPosition="stacked"
                                type="text"
                                value={windowConfig.customColor}
                                onChange={e => handleConfigChange({ customColor: e.target.value })}
                                disabled={!isEditing}
                                placeholder="#3B82F6"
                            />
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
