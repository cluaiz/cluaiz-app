import { useMemo, useState } from 'react';
import type { WidgetServerView } from '../../server/useWidgetServer';
import type { SettingChange } from '../../server/widgetServer.ts';
import { isFields, type Fields } from '../../server/widgetConfig.ts';
import { SAMPLE_CONFIG } from './settingsShape.ts';

export const ONLY_ADMINS = 'Only an owner or admin of your organization can change this.';
export const ONLY_READ = 'You can read here, not change.';

/** The settings of the widget as the server has them now, and how to change one */
export interface SettingsHost {
    config: Fields;
    /** The name that visitors see; the server has no other */
    name: string;
    /** `paused`: the Studio has this setting too, so its draft follows */
    save(change: SettingChange, paused?: boolean): Promise<void>;
    remove(): Promise<void>;
}
const nameOf = (config: Fields) => { const name = isFields(config.identity) ? config.identity.name : null; return typeof name === 'string' && name.trim() ? name.trim() : 'this widget'; };

/** Null: there is no widget to set */
export function serverHost({ state, saveSetting, deleteWidget }: WidgetServerView): SettingsHost | null {
    // When somebody else saved, theirs is what holds
    const now = state.widget && (state.newer ?? state.widget);
    return now && {
        config: now.config, name: nameOf(now.config), remove: deleteWidget,
        save: (change, paused) => saveSetting(change, paused === undefined ? undefined : doc => ({ ...doc, studioConfig: { ...doc.studioConfig, status: paused ? 'paused' : 'active' } })),
    };
}

/** For the sample data of a development build */
export function useSampleHost(): SettingsHost | null {
    const [config, setConfig] = useState<Fields | null>(SAMPLE_CONFIG);
    return useMemo(() => config && { config, name: nameOf(config), save: async change => { setConfig(old => old && change.write(old)); }, remove: async () => { setConfig(null); } }, [config]);
}
