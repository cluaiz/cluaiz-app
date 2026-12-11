import { useState } from 'react';
import { Button } from '../../extensions/ui';
import { Tabs } from '../../components/ui/Tabs';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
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

const sections = [
    { id: 'identity', label: 'Identity', icon: Icons.Bot },
    { id: 'colors', label: 'Colors', icon: Icons.Palette },
    { id: 'position', label: 'Position', icon: Icons.MapPin },
    { id: 'animation', label: 'Motion', icon: Icons.Zap },
    { id: 'behavior', label: 'Behavior', icon: Icons.Sparkles },
    { id: 'window', label: 'Window', icon: Icons.MessageSquare },
] as const;
type Section = typeof sections[number]['id'];
const views = {
    identity: IdentityDesigner, colors: ColorsDesigner, position: PositionDesigner,
    animation: AnimationDesigner, behavior: BehaviorDesigner, window: WindowDesigner,
};

export function WidgetDesigner({ saved, onSave, readOnly, showLauncherPreview = true }: {
    saved: WidgetConfig; onSave: (config: WidgetConfig) => void | Promise<void>;
    readOnly: boolean; showLauncherPreview?: boolean;
}) {
    const [section, setSection] = useState<Section>('identity');
    const [draft, setDraft] = useState<WidgetConfig>();
    const [saving, setSaving] = useState(false);
    const [activeColorPart, setActiveColorPart] = useState<ColorPart>('body');
    const [activeIconPart, setActiveIconPart] = useState<IconPart>('box');
    const [activeMotionTab, setActiveMotionTab] = useState<IconPart>('icon');
    const widgetConfig = draft ?? saved;
    const isRobot = widgetConfig.icon.type === 'robot' || widgetConfig.icon.type === 'cluaiz3bairobot';
    const update = <Group extends keyof WidgetConfig,>(group: Group) =>
        <Key extends keyof WidgetConfig[Group]>(key: Key, value: WidgetConfig[Group][Key]) => setDraft(current =>
            current && ({ ...current, [group]: { ...current[group], [key]: value } }));
    const design: WidgetDesign = {
        widgetConfig, isEditing: Boolean(draft),
        activeColorPart, setActiveColorPart, activeIconPart, setActiveIconPart, activeMotionTab, setActiveMotionTab,
        setActiveSection: setSection,
        updateIcon: update('icon'), updatePosition: update('position'), updateTheme: update('theme'),
        updateRobot: update('robot'), updateAnimation: update('animation'), updateWindow: update('window'),
        updateBehavior: (category, type, value) => setDraft(current => current && ({
            ...current, behavior: { ...current.behavior, [category]: { ...current.behavior[category], [type]: value } },
        })),
        isRobot, currentAnimations: isRobot ? ROBOT_ANIMATIONS : SIMPLE_ANIMATIONS,
        currentAnimation: isRobot ? widgetConfig.animation.robot : widgetConfig.animation.simple,
    };
    const View = views[section];
    return <section className="website-widget-designer space-y-4" aria-label="Widget customization">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Customize widget</h2>
            {draft ? <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={saving} onClick={() => setDraft(undefined)}>Cancel</Button>
                <Button disabled={saving} onClick={async () => {
                    setSaving(true);
                    try { await onSave(draft); setDraft(undefined); }
                    catch { /* Workspace shows the save error. */ }
                    finally { setSaving(false); }
                }}>Save changes</Button>
            </div> : !readOnly && <Button variant="outline" onClick={() => setDraft(structuredClone(saved))}>Edit configuration</Button>}
        </div>
        <Tabs items={[...sections]} value={section} onChange={setSection} variant="underline" />
        <div className={showLauncherPreview ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]' : undefined}>
            <WidgetDesignContext.Provider value={design}>
                <fieldset disabled={!draft || saving} className="min-w-0"><View /></fieldset>
            </WidgetDesignContext.Provider>
            {showLauncherPreview && <div className="space-y-2">
                <h3 className="text-sm font-medium">Launcher preview</h3>
                <WidgetLauncherPreview config={widgetConfig} />
            </div>}
        </div>
    </section>;
}
