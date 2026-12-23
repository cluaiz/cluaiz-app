import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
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
const views = {
    identity: IdentityDesigner, colors: ColorsDesigner, position: PositionDesigner,
    animation: AnimationDesigner, behavior: BehaviorDesigner, window: WindowDesigner,
};

export function WidgetDesigner({ saved, onSave, readOnly, showLauncherPreview = true, section: controlledSection, onSectionChange, hideTabs = false }: {
    saved: WidgetConfig; onSave: (config: WidgetConfig) => void | Promise<void>;
    readOnly: boolean; showLauncherPreview?: boolean;
    section?: DesignerSection; onSectionChange?: (section: DesignerSection) => void; hideTabs?: boolean;
}) {
    const [innerSection, setInnerSection] = useState<DesignerSection>('identity');
    const section = controlledSection ?? innerSection;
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
    return <section className="website-widget-designer flex flex-col gap-lg" aria-label="Widget customization">
        <div className="flex flex-wrap items-center justify-between gap-md">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Customize widget</h2>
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
        {!hideTabs && <Tabs items={[...DESIGNER_SECTIONS]} value={section} onChange={setSection} variant="underline" aria-label="Widget sections" />}
        <div className={showLauncherPreview ? 'grid items-start gap-lg xl:grid-cols-[minmax(0,1fr)_16rem]' : undefined}>
            <WidgetDesignContext.Provider value={design}>
                <div className="min-w-0 flex flex-col gap-lg">{<View />}</div>
            </WidgetDesignContext.Provider>
            {showLauncherPreview && <div className="flex flex-col gap-sm">
                <h3 className="text-sm font-medium text-[var(--text-secondary)]">Launcher preview</h3>
                <WidgetLauncherPreview config={widgetConfig} />
            </div>}
        </div>
    </section>;
}
