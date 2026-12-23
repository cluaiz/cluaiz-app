import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import * as Icons from '@cluaiz/ui/icon';
import { WidgetDesignContext, type WidgetDesign, type ColorPart, type IconPart } from './designContext';
import { ROBOT_ANIMATIONS, SIMPLE_ANIMATIONS, type WidgetConfig } from './design';
import { IdentityDesigner } from './IdentityDesigner';
import { ColorsDesigner } from './ColorsDesigner';
import { PositionDesigner } from './PositionDesigner';
import { AnimationDesigner } from './AnimationDesigner';
import { BehaviorDesigner } from './BehaviorDesigner';
import { WindowDesigner } from './WindowDesigner';
import { WidgetLauncherPreview } from './WidgetLauncherPreview';
import './designer.css';

export type DesignerSection = 'identity' | 'colors' | 'position' | 'animation' | 'behavior' | 'window';
export const DESIGNER_SECTIONS = [
    { id: 'identity', label: 'Identity', icon: Icons.Bot },
    { id: 'colors', label: 'Colors', icon: Icons.Palette },
    { id: 'position', label: 'Position', icon: Icons.MapPin },
    { id: 'animation', label: 'Motion', icon: Icons.Zap },
    { id: 'behavior', label: 'Behavior', icon: Icons.Sparkles },
    { id: 'window', label: 'Window', icon: Icons.MessageSquare },
] as const;

const LAUNCHER_SECTIONS = DESIGNER_SECTIONS.filter(item => item.id !== 'window');

const views = {
    identity: IdentityDesigner, colors: ColorsDesigner, position: PositionDesigner,
    animation: AnimationDesigner, behavior: BehaviorDesigner, window: WindowDesigner,
};

function ChatWindowPreview({ config }: { config: WidgetConfig }) {
    const winTheme = config.window.theme;
    const isCustom = config.window.colorMode === 'custom' && config.window.customColor;
    const accent = isCustom ? config.window.customColor! : 'var(--accent-color)';
    const surface = winTheme === 'light'
        ? { backgroundColor: '#ffffff', color: '#111827', borderColor: '#e5e7eb' }
        : winTheme === 'dark'
            ? { backgroundColor: '#111827', color: '#f9fafb', borderColor: '#374151' }
            : undefined;
    const bubbleStyle = winTheme === 'light'
        ? { backgroundColor: '#f3f4f6', color: '#111827' }
        : winTheme === 'dark'
            ? { backgroundColor: '#1f2937', color: '#f9fafb' }
            : undefined;

    return (
        <Card padding="md">
            <CardHeader>
                <CardTitle>Window preview</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-sm">
                <div
                    className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]"
                    style={surface}
                >
                    <div
                        className="flex items-center justify-between px-md py-sm text-sm font-semibold"
                        style={{ backgroundColor: accent, color: 'var(--accent-contrast)' }}
                    >
                        <span>Support</span>
                        <span>×</span>
                    </div>
                    <div className="flex flex-col gap-sm p-md text-xs">
                        <div
                            className="rounded-md bg-[var(--bg-tertiary)] px-sm py-xs text-[var(--text-primary)]"
                            style={bubbleStyle}
                        >
                            Hi! How can I help you today?
                        </div>
                        <div className="self-end rounded-md px-sm py-xs" style={{ backgroundColor: accent, color: 'var(--accent-contrast)' }}>
                            Tell me about pricing
                        </div>
                    </div>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                    Mode: {winTheme} · Accent: {config.window.colorMode}
                </span>
            </CardContent>
        </Card>
    );
}

export function WidgetDesigner({
    saved,
    onSave,
    readOnly,
    showLauncherPreview = true,
    scope = 'all',
    section: controlledSection,
    onSectionChange,
    hideTabs = false,
}: {
    saved: WidgetConfig;
    onSave: (config: WidgetConfig) => void | Promise<void>;
    readOnly: boolean;
    showLauncherPreview?: boolean;
    scope?: 'all' | 'launcher' | 'window';
    section?: DesignerSection;
    onSectionChange?: (section: DesignerSection) => void;
    hideTabs?: boolean;
}) {
    const [innerSection, setInnerSection] = useState<DesignerSection>(scope === 'window' ? 'window' : 'identity');
    const section: DesignerSection = scope === 'window'
        ? 'window'
        : (controlledSection ?? innerSection);
    const setSection = onSectionChange ?? setInnerSection;
    const [draft, setDraft] = useState<WidgetConfig>();
    const [saving, setSaving] = useState(false);
    const [activeColorPart, setActiveColorPart] = useState<ColorPart>('body');
    const [activeIconPart, setActiveIconPart] = useState<IconPart>('box');
    const [activeMotionTab, setActiveMotionTab] = useState<IconPart>('icon');
    const widgetConfig = draft ?? saved;
    const isRobot = widgetConfig.icon.type === 'robot' || widgetConfig.icon.type === 'cluaiz3bairobot';
    const canEdit = !readOnly && !saving;
    const ensure = (current: WidgetConfig | undefined): WidgetConfig =>
        current ? current : structuredClone(saved);
    const update = <Group extends keyof WidgetConfig,>(group: Group) =>
        <Key extends keyof WidgetConfig[Group]>(key: Key, value: WidgetConfig[Group][Key]) => {
            if (!canEdit) return;
            setDraft(current => {
                const base = ensure(current);
                return { ...base, [group]: { ...base[group], [key]: value } };
            });
        };
    const design: WidgetDesign = {
        widgetConfig, isEditing: canEdit,
        activeColorPart, setActiveColorPart, activeIconPart, setActiveIconPart, activeMotionTab, setActiveMotionTab,
        setActiveSection: setSection,
        updateIcon: update('icon'), updatePosition: update('position'), updateTheme: update('theme'),
        updateRobot: update('robot'), updateAnimation: update('animation'), updateWindow: update('window'),
        updateBehavior: (category, type, value) => {
            if (!canEdit) return;
            setDraft(current => {
                const base = ensure(current);
                return {
                    ...base,
                    behavior: { ...base.behavior, [category]: { ...base.behavior[category], [type]: value } },
                };
            });
        },
        isRobot, currentAnimations: isRobot ? ROBOT_ANIMATIONS : SIMPLE_ANIMATIONS,
        currentAnimation: isRobot ? widgetConfig.animation.robot : widgetConfig.animation.simple,
    };
    const View = views[section];
    const tabItems = scope === 'launcher' ? LAUNCHER_SECTIONS : DESIGNER_SECTIONS;

    return <section className="website-widget-designer flex flex-col gap-lg" aria-label="Widget customization">
        <div className="flex flex-wrap items-center justify-between gap-md">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {scope === 'window' ? 'Chat window design' : scope === 'launcher' ? 'Launcher & icon design' : 'Customize widget'}
            </h2>
            {draft ? <div className="flex items-center gap-sm">
                <span className="text-xs text-[var(--text-muted)]">Unsaved changes</span>
                <Button variant="ghost" size="sm" disabled={saving} onClick={() => setDraft(undefined)}>Cancel</Button>
                <Button size="sm" disabled={saving} onClick={async () => {
                    setSaving(true);
                    try { await onSave(draft); setDraft(undefined); }
                    catch { /* Workspace shows the save error. */ }
                    finally { setSaving(false); }
                }}>Save changes</Button>
            </div> : readOnly
                ? <span className="text-xs text-[var(--text-muted)]">Read-only (viewer role)</span>
                : <span className="text-xs text-[var(--text-muted)]">Click any option to edit</span>}
        </div>
        {!hideTabs && scope !== 'window' && (
            <Tabs items={[...tabItems]} value={section} onChange={setSection} variant="underline" aria-label="Widget sections" />
        )}
        <div className={showLauncherPreview ? 'grid items-start gap-lg xl:grid-cols-[minmax(0,1fr)_17rem]' : undefined}>
            <WidgetDesignContext.Provider value={design}>
                <div className="min-w-0 flex flex-col gap-lg">{<View />}</div>
            </WidgetDesignContext.Provider>
            {showLauncherPreview && (
                scope === 'window'
                    ? <ChatWindowPreview config={widgetConfig} />
                    : <Card padding="md">
                        <CardHeader>
                            <CardTitle>Launcher preview</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <WidgetLauncherPreview config={widgetConfig} />
                        </CardContent>
                    </Card>
            )}
        </div>
    </section>;
}
