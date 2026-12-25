import { useEffect, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { Scan } from '@cluaiz/ui/icon/lucide';
import type { ChatMenuItem, ChatWindowComposerHandle } from '@cluaiz/ui/chat';
import { errorMessage } from '../../../api/client/errors';
import { clipFile } from './clipParts';
import { clipSeconds, type ClipModel } from './clipPlan';
import { useClipSetting } from './clipSetting';
import { cancelCapture, captureSupport, chooseCapture, onMicrophone, recordClip, takeScreenshot, type CaptureSupport } from './nativeCapture';

const NO_PICTURES = 'This model reads no pictures. Choose one that does to show it your screen.';
const time = () => new Date().toTimeString().slice(0, 8).replace(/:/g, '.');

interface Taken { file: File; seconds?: number; sound?: boolean }
interface Page { composer: React.RefObject<ChatWindowComposerHandle | null>; model: ClipModel; longest: number | null }

// Kept outside the page: the user may open another chat, view or program between the click and the picture.
let page: Page | null = null;
let step: 'idle' | 'choosing' | 'capturing' = 'idle';
let waiting: Taken | null = null;

function attach(taken: Taken) {
    const composer = page?.composer.current;
    if (!composer) {
        waiting = taken;
        toast.info('Your capture is ready. Open a chat to attach it.');
        return;
    }
    waiting = null;
    composer.stageFiles([taken.file], { seconds: taken.seconds, sound: taken.sound });
    composer.focus();
}

async function captureScreen(record: boolean) {
    // The same row again closes the bar; a selection or a recording is not touched
    if (step === 'choosing') cancelCapture();
    if (step !== 'idle' || !page) return;
    step = 'choosing';
    try {
        void onMicrophone(on => useClipSetting.getState().setMicrophone(on));
        const choice = await chooseCapture({ record, seconds: clipSeconds(page.model, page.longest), microphone: useClipSetting.getState().microphone });
        if (!choice || !page) return;
        step = 'capturing';
        const { model, longest } = page;
        if (choice.take === 'screenshot') {
            const png = await takeScreenshot(choice.mode);
            if (png) attach({ file: new File([png], `Screenshot ${time()}.png`, { type: png.type }) });
        } else {
            // Another model may be chosen by now: its limit counts, not the one the bar showed
            const clip = await recordClip(choice.mode, clipSeconds(model, longest), choice.microphone, model.maxFileBytes);
            if (clip) attach({ file: clipFile(clip, `Recording ${time()}.mp4`), seconds: clip.seconds, sound: Boolean(clip.sound) });
            if (clip?.notice) toast.info(clip.notice);
        }
    } catch (error) {
        toast.error(errorMessage(error));
    } finally {
        step = 'idle';
    }
}

/**
 * "Capture screen" for the + menu, behind Upload. It opens a small bar on the screen: picture or video, and of an area, a
 * window, the full screen or a free form. It stays while the user goes to another chat, window or program. The result is staged like any picked file in the chat
 * that is open then. Undefined where nothing can be captured.
 */
export function useCapture(composer: React.RefObject<ChatWindowComposerHandle | null>, model: ClipModel) {
    const [support, setSupport] = useState<CaptureSupport>();
    useEffect(() => { void captureSupport().then(setSupport); }, []);
    const longest = useClipSetting(state => state.longest);
    useEffect(() => { page = { composer, model, longest }; });
    useEffect(() => {
        if (waiting) attach(waiting);
        return () => { if (page?.composer === composer) page = { ...page, composer: { current: null } }; };
    }, [composer]);
    if (!support?.screenshot) return undefined;

    const row: ChatMenuItem = {
        id: 'capture_screen', label: 'Capture screen', icon: Scan, onSelect: () => void captureScreen(support.record),
        disabled: !model.pictures,
        // Without recording the bar has no video button, and this says why
        hint: model.pictures ? support.reason ?? undefined : NO_PICTURES,
    };
    return (menu: ChatMenuItem[]) => {
        const upload = menu.findIndex(item => item.id === 'upload') + 1;
        return [...menu.slice(0, upload), row, ...menu.slice(upload)];
    };
}
