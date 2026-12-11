import { createContext, useContext } from 'react';
import type { WidgetConfig, ROBOT_ANIMATIONS, SIMPLE_ANIMATIONS } from './design';

export type ColorPart = 'body' | 'eyes' | 'cheeks' | 'lips' | 'ears' | 'eyebrows';
export type IconPart = 'box' | 'icon';
type Change<T> = <K extends keyof T>(key: K, value: T[K]) => void;

export interface WidgetDesign {
    widgetConfig: WidgetConfig;
    isEditing: boolean;
    activeColorPart: ColorPart;
    setActiveColorPart: (value: ColorPart) => void;
    activeIconPart: IconPart;
    setActiveIconPart: (value: IconPart) => void;
    activeMotionTab: IconPart;
    setActiveMotionTab: (value: IconPart) => void;
    setActiveSection: (value: 'colors') => void;
    updateIcon: Change<WidgetConfig['icon']>;
    updatePosition: Change<WidgetConfig['position']>;
    updateTheme: Change<WidgetConfig['theme']>;
    updateRobot: Change<WidgetConfig['robot']>;
    updateAnimation: Change<WidgetConfig['animation']>;
    updateWindow: Change<WidgetConfig['window']>;
    updateBehavior: (category: 'robot' | 'icon', type: 'hover' | 'click', value: string) => void;
    isRobot: boolean;
    currentAnimations: typeof ROBOT_ANIMATIONS | typeof SIMPLE_ANIMATIONS;
    currentAnimation: string;
}

export const WidgetDesignContext = createContext<WidgetDesign | null>(null);

export function useWidgetDesign() {
    const design = useContext(WidgetDesignContext);
    if (!design) throw new Error('Widget designer is unavailable.');
    return design;
}
