import { ElasticSlider } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { useWidgetDesign } from './designContext';

const IDENTITY_OPTIONS = [
    { type: 'robot', icon: Icons.Bot, label: 'Animated Robot', desc: 'Interactive bot with personality' },
    { type: 'cluaiz3bairobot', icon: Icons.Sparkles, label: 'Cluaiz Emo (3D)', desc: 'Real-time 3D assistant' },
    { type: 'chat', icon: Icons.MessageSquare, label: 'Chat', desc: 'Classic chat style' },
    { type: 'message', icon: Icons.MessageSquare, label: 'Speech Bubble', desc: 'Direct messaging style' },
    { type: 'sparkles', icon: Icons.Sparkles, label: 'AI Bot', desc: 'Smart assistant avatar' },
    { type: 'comment', icon: Icons.MessageSquare, label: 'Comment Bubble', desc: 'Modern chat style' },
    { type: 'icon6', icon: Icons.Star, label: 'Crown', desc: 'Featured identity' },
    { type: 'icon7', icon: Icons.Wand2, label: 'Magic Badge', desc: 'Smart editor style' },
    { type: 'icon8', icon: Icons.Activity, label: 'Analytics', desc: 'Data insight style' },
] as const;

const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

export function IdentityDesigner() {
    const { widgetConfig, updateIcon } = useWidgetDesign();
    const sizeIndex = Math.max(0, SIZES.indexOf(widgetConfig.icon.size));

    return (
        <div className="website-widget-designer flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader>
                    <CardTitle>Bot identity</CardTitle>
                    <CardDescription>Select the icon shown inside your website launcher.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-md lg:grid-cols-3">
                        {IDENTITY_OPTIONS.map(({ type, icon: Icon, label, desc }) => {
                            const selected = widgetConfig.icon.type === type;
                            return (
                                <Card
                                    key={type}
                                    padding="md"
                                    interactive
                                    selected={selected}
                                    className="bg-[var(--bg-primary)]"
                                    onClick={() => updateIcon('type', type)}
                                >
                                    <div className="flex flex-col items-center gap-sm text-center">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                                            <Icon size={20} aria-hidden="true" />
                                        </div>
                                        <div className="space-y-xs">
                                            <div className="text-base font-semibold text-[var(--text-primary)]">{label}</div>
                                            <div className="text-xs text-[var(--text-secondary)]">{desc}</div>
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
                    <CardTitle>Icon size</CardTitle>
                    <CardDescription>Adjust the launcher size to fit your website.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-md">
                        <span className="text-xs text-[var(--text-muted)]">XS</span>
                        <ElasticSlider
                            min={0}
                            max={4}
                            step={1}
                            value={sizeIndex}
                            onChange={val => updateIcon('size', SIZES[val] ?? 'md')}
                            ariaLabel="Icon Size"
                            formatValue={v => (SIZES[v] ?? 'md').toUpperCase()}
                            className="flex-1"
                        />
                        <span className="text-xs text-[var(--text-muted)]">XL</span>
                        <span className="min-w-8 text-right text-sm font-semibold uppercase text-[var(--text-primary)]">
                            {widgetConfig.icon.size}
                        </span>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
