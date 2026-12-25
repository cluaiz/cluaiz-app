import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { isTauri } from '../../../api/client/ipc';
import { ENGINE_VIDEO } from './clipPlan';
import type { ClipSound } from './clipSound';

/** The App's native capture commands; their contract is `app/src-tauri/src/features/capture/README.md`. */

export interface CaptureSupport { screenshot: boolean; record: boolean; formats: string[]; reason: string | null }
/** What to make, and how the user shows what to take. A video is always a rectangle: there is no `free` for it. */
export type CaptureMode = 'area' | 'window' | 'screen' | 'free';
/** `microphone`: whether a video gets sound. */
export interface CaptureChoice { take: 'screenshot' | 'record'; mode: CaptureMode; microphone: boolean }
export interface ClipPicture { time: number; jpeg: Blob }
export interface Clip {
    seconds: number;
    /** With its sound. */
    mp4: Blob;
    pictures: ClipPicture[];
    /** Only when something was heard. */
    sound?: ClipSound;
    /** A sentence for the user: the microphone was on and there is no sound, or less of it. */
    notice?: string;
}

/** All pictures of one clip together; the native side lowers their quality until they fit. */
const PICTURES_BYTES = 4 * 1024 * 1024;

const NOTHING: CaptureSupport = { screenshot: false, record: false, formats: [], reason: null };
let support: Promise<CaptureSupport> | undefined;

/** Asked once. Outside the desktop App, and where the command fails, nothing can be captured. */
export function captureSupport(): Promise<CaptureSupport> {
    if (!isTauri()) return Promise.resolve(NOTHING);
    return support ??= invoke<CaptureSupport>('capture_support').catch(error => {
        console.warn('[Capture] Not available:', error);
        return NOTHING;
    });
}

/** Four bytes with the header's length, the JSON header, then the bytes. */
export function openPacket(buffer: ArrayBuffer) {
    const size = new DataView(buffer).getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
    return { header, bytes: new Uint8Array(buffer, 4 + size) };
}

/** `seconds`: the longest recording now, shown on the video button. */
export interface CaptureOffer { record: boolean; seconds: number; microphone: boolean }

/** Shows the bar on the screen and waits for a choice; null when the user closed it. */
export const chooseCapture = (options: CaptureOffer) => invoke<CaptureChoice | null>('capture_choose', { options });

let listening: Promise<unknown> | undefined;

/** Tells `changed` from now on when the user switches the microphone, in the bar or while recording. */
export const onMicrophone = (changed: (on: boolean) => void) => listening ??= listen<{ on: boolean }>('capture-microphone', event => changed(event.payload.on))
    .catch(error => { listening = undefined; console.warn('[Capture] The microphone switch is not remembered:', error); });

/** What the user takes in this mode as a PNG; null when the user cancelled. */
export async function takeScreenshot(mode: CaptureMode): Promise<Blob | null> {
    const { header, bytes } = openPacket(await invoke<ArrayBuffer>('capture_screenshot', { mode }));
    return header.cancelled ? null : new Blob([bytes], { type: header.mime });
}

/**
 * Records what the user takes in this mode; null when the user cancelled. The video, the pictures and the sound are read
 * at once and the native copy is freed, so the form can still change with the model and nothing is left behind when the
 * card is removed.
 */
export async function recordClip(mode: CaptureMode, maxSeconds: number, microphone: boolean, maxBytes?: number): Promise<Clip | null> {
    const clip = await invoke<{ cancelled: boolean; id: string; seconds: number; sound: boolean; notice: string | null }>(
        'capture_record', { mode, options: { max_seconds: maxSeconds, microphone } });
    if (clip.cancelled) return null;
    try {
        const video = openPacket(await invoke<ArrayBuffer>('capture_take', { options: { id: clip.id, as: 'mp4', max_bytes: maxBytes } }));
        const stills = openPacket(await invoke<ArrayBuffer>('capture_take', {
            options: { id: clip.id, as: 'frames', count: ENGINE_VIDEO.pictures, max_bytes: PICTURES_BYTES },
        }));
        const heard = clip.sound ? openPacket(await invoke<ArrayBuffer>('capture_take', { options: { id: clip.id, as: 'sound' } })) : undefined;
        return {
            seconds: clip.seconds,
            sound: heard && { wav: new Blob([heard.bytes], { type: heard.header.mime }), spoken: heard.header.spoken },
            notice: clip.notice ?? undefined,
            mp4: new Blob([video.bytes], { type: video.header.mime }),
            pictures: (stills.header.frames as { time: number; offset: number; length: number }[]).map(frame => ({
                time: frame.time,
                jpeg: new Blob([stills.bytes.slice(frame.offset, frame.offset + frame.length)], { type: stills.header.mime }),
            })),
        };
    } finally {
        void invoke('capture_drop', { id: clip.id }).catch(() => { });
    }
}

/** Closes the bar or an open selection, or ends a recording, and throws the result away. */
export const cancelCapture = () => { void invoke('capture_stop', { cancel: true }).catch(() => { }); };
