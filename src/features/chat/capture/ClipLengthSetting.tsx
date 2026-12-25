import { useEffect, useState } from 'react';
import { SettingItem, SettingSection } from '../../settings/SharedComponents';
import { CLIP_SECONDS, useClipSetting } from './clipSetting';
import { captureSupport } from './nativeCapture';

const MODEL = 'model';

/** Settings > General > Screen recording. Shown only where the App can record the screen. */
export function ClipLengthSetting() {
    const { longest, setLongest } = useClipSetting();
    const [shown, setShown] = useState(false);
    useEffect(() => { void captureSupport().then(support => setShown(support.record)); }, []);
    if (!shown) return null;
    return <SettingSection title="Screen recording">
        <SettingItem label="Longest recording"
            description="How much of a recording a model takes depends on its context. A time you choose here can only make it shorter."
            select={[{ value: MODEL, label: 'As long as the model allows' }, ...CLIP_SECONDS.map(seconds => ({ value: String(seconds), label: `${seconds} seconds` }))]}
            value={longest === null ? MODEL : String(longest)} onChange={value => setLongest(value === MODEL ? null : Number(value))} />
    </SettingSection>;
}
