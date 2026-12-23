import { Home, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig } from '../types';
import type { WindowShortcutAction } from './windowTypes';

const ACTION_OPTS: Array<{ value: WindowShortcutAction; label: string }> = [
    { value: 'chat', label: 'Start chat prompt' },
    { value: 'faq', label: 'Open FAQ page' },
    { value: 'form', label: 'Open Lead form' },
    { value: 'url', label: 'Open link' },
];

export function HomeTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const home = config.window.rich.home;

    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Home style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Home hero & sections</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Customize the welcome screen visitors see before starting a conversation.
                        </p>
                    </div>
                </div>

                <div className="grid gap-lg md:grid-cols-2">
                    <Input
                        label="Hero title"
                        labelPosition="stacked"
                        value={home.heroTitle}
                        disabled={!canEdit}
                        onChange={e => onPatch(c => { c.window.rich.home.heroTitle = e.target.value; return c; })}
                    />
                    <Input
                        label="Hero subtitle"
                        labelPosition="stacked"
                        value={home.heroSubtitle}
                        disabled={!canEdit}
                        onChange={e => onPatch(c => { c.window.rich.home.heroSubtitle = e.target.value; return c; })}
                    />
                    <div className="flex flex-col gap-xs">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Hero background</span>
                        <Tabs
                            variant="segment"
                            size="md"
                            fullWidth
                            value={home.heroBg}
                            onChange={val => onPatch(c => { c.window.rich.home.heroBg = val as 'solid' | 'gradient'; return c; })}
                            items={[
                                { id: 'solid', label: 'Solid brand' },
                                { id: 'gradient', label: 'Soft gradient' },
                            ]}
                        />
                    </div>
                </div>

                <div className="grid gap-md md:grid-cols-2">
                    {[
                        { key: 'showDynamicGreeting' as const, label: 'Time-based greeting (Good morning…)' },
                        { key: 'showMagicInput' as const, label: 'Quick search / ask input bar' },
                        { key: 'showLatestFaqs' as const, label: 'Latest FAQs card' },
                        { key: 'showHighlights' as const, label: 'Highlights strip' },
                        { key: 'showContact' as const, label: 'Contact info card' },
                        { key: 'showRating' as const, label: 'Rating & feedback widget' },
                    ].map(({ key, label }) => (
                        <div key={key} className="flex h-[var(--control-h-md)] items-center justify-between gap-md rounded-md bg-[var(--bg-primary)] px-md">
                            <span className="text-xs font-medium text-[var(--text-primary)]">{label}</span>
                            <ToggleSwitch
                                size="sm"
                                active={home[key]}
                                disabled={!canEdit}
                                aria-label={`Toggle ${label}`}
                                onToggle={() => onPatch(c => { c.window.rich.home[key] = !c.window.rich.home[key]; return c; })}
                            />
                        </div>
                    ))}
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-md">
                    <div className="flex items-center gap-xs">
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Shortcut cards</h3>
                        <Badge tone="neutral" size="sm">{home.shortcuts.length}/6</Badge>
                    </div>
                    {home.shortcuts.length < 6 && (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => onPatch(c => {
                                c.window.rich.home.shortcuts = [
                                    ...c.window.rich.home.shortcuts,
                                    { id: `sc-${Date.now()}`, label: 'Quick help', action: 'chat', value: '' },
                                ];
                                return c;
                            })}
                        >
                            <Plus style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Add shortcut
                        </Button>
                    )}
                </div>

                <div className="flex flex-col gap-sm">
                    {home.shortcuts.map(sc => (
                        <div key={sc.id} className="grid gap-sm rounded-md bg-[var(--bg-tertiary)] p-sm md:grid-cols-[1fr_11rem_1fr_auto]">
                            <Input
                                aria-label="Shortcut label"
                                value={sc.label}
                                disabled={!canEdit}
                                placeholder="Card label"
                                onChange={e => onPatch(c => {
                                    c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x =>
                                        x.id === sc.id ? { ...x, label: e.target.value } : x,
                                    );
                                    return c;
                                })}
                            />
                            <Dropdown
                                trigger="button"
                                size="md"
                                select="single"
                                aria-label="Shortcut action"
                                value={sc.action}
                                options={ACTION_OPTS}
                                disabled={!canEdit}
                                onChange={val => onPatch(c => {
                                    c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x =>
                                        x.id === sc.id ? { ...x, action: val as WindowShortcutAction } : x,
                                    );
                                    return c;
                                })}
                            />
                            <Input
                                aria-label="Shortcut target"
                                value={sc.value}
                                disabled={!canEdit || sc.action === 'faq' || sc.action === 'form'}
                                placeholder={sc.action === 'url' ? 'https://...' : sc.action === 'chat' ? 'Prompt text' : 'Opens view'}
                                onChange={e => onPatch(c => {
                                    c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.map(x =>
                                        x.id === sc.id ? { ...x, value: e.target.value } : x,
                                    );
                                    return c;
                                })}
                            />
                            <IconButton
                                size="md"
                                disabled={!canEdit}
                                aria-label={`Remove ${sc.label}`}
                                onClick={() => onPatch(c => {
                                    c.window.rich.home.shortcuts = c.window.rich.home.shortcuts.filter(x => x.id !== sc.id);
                                    return c;
                                })}
                            >
                                <Trash2 style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                            </IconButton>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}
