import type { StagedAttachment } from '@cluaiz/ui/chat';
import { fileToDataUri, serializeStagedAttachments, type SerializedAttachmentsResult } from '../utils/attachmentSerializer';
import { clipForm, clipPictures, soundForm, spread, type ClipModel } from './clipPlan';
import { speechToText, wordsOf, type SaidWords } from './clipSound';
import type { Clip } from './nativeCapture';

/** The pictures and the sound of a recording belong to its video file: when the card's file is gone, so are they. */
const clips = new WeakMap<Blob, Clip>();

export function clipFile(clip: Clip, name: string): File {
    const file = new File([clip.mp4], name, { type: clip.mp4.type });
    clips.set(file, clip);
    return file;
}

const clipOf = (item: StagedAttachment) => item.file instanceof Blob ? clips.get(item.file) : undefined;
export const isRecording = (item: StagedAttachment) => clipOf(item) !== undefined;

/** What the card of a recording says about its sound. */
export const SOUND_NOTE = { sound: 'With sound', words: 'Sound as text', none: 'Sound not sent', silent: 'No sound' };

const NO_SPEECH_MODEL = 'This model does not take sound, so it did not get the sound of your recording. With a speech-to-text model in Settings it gets your words as text.';
const NO_WORDS = 'The sound of your recording could not be turned into text. The model got the pictures only.';
const FEW_WORDS = 'Only a part of what you said could be turned into text. The model got that part and the pictures.';
/** For the model: it must not say that nobody spoke. */
const LEFT_OUT = 'The recording has sound that is not part of this message.';
const PART_LEFT_OUT = 'Only a part of what was said in the recording is in this message.';

/** A line of its own: for a connection the Engine joins all texts of a message, and the pictures follow them. */
const line = (text: string) => ({ type: 'text' as const, text: `${text}\n` });
const said = ({ at, text }: SaidWords) => line(`Said at ${at.toFixed(1)} s: ${text}`);

/** `notice` is for the user, when sound they recorded does not reach the model. */
export interface ClipMessage extends SerializedAttachmentsResult { notice?: string }

/**
 * `serializeStagedAttachments` for a message that may hold screen recordings: each one goes in the form the model that
 * answers now can use. Recordings come after the other files, in the parts and in the cards alike, because the progress
 * line finds a file's name by its place among the parts and a recording can be several.
 *
 * Sound goes as sound to a model that takes it, else as the words that were said, at their place between the pictures.
 */
export async function serializeForModel(attachments: StagedAttachment[], text: string, model: ClipModel, listen = speechToText): Promise<ClipMessage> {
    const recordings = attachments.filter(clipOf);
    if (!recordings.length) return serializeStagedAttachments(attachments, text);

    const result: ClipMessage = await serializeStagedAttachments(attachments.filter(item => !clipOf(item)), '');
    for (const item of recordings) {
        const clip = clipOf(item)!;
        const form = clipForm({ seconds: clip.seconds, bytes: clip.mp4.size }, model);
        if (!form) throw new Error('The chosen model reads no pictures.');
        const video = await fileToDataUri(clip.mp4);
        const how = clip.sound ? soundForm(model) : 'silent';
        let words: SaidWords[] = [], leftOut = how === 'none', wordless = false, partly = false;
        if (leftOut) result.notice = NO_SPEECH_MODEL;
        if (how === 'words') {
            const heard = await wordsOf(clip.sound!, listen);
            words = [...heard.words];
            if (!heard.complete) result.notice = words.length ? FEW_WORDS : NO_WORDS;
            leftOut = !heard.complete && !words.length;
            partly = !heard.complete && words.length > 0;
            wordless = heard.complete && !words.length;
        }
        if (form === 'mp4') result.parts.push({ type: 'video_url', video_url: { url: video, ...(how === 'sound' ? { include_audio: true } : {}) } });
        else {
            const pictures = spread(clip.pictures, clipPictures(model));
            result.parts.push(line(`Screen recording of ${clip.seconds.toFixed(1)} seconds, as ${pictures.length} ${pictures.length === 1 ? 'picture' : 'pictures in order'}.`));
            for (const [i, picture] of pictures.entries()) {
                while (words.length && words[0].at < picture.time) result.parts.push(said(words.shift()!));
                result.parts.push(line(`Picture ${i + 1}, at ${picture.time.toFixed(1)} s:`));
                result.parts.push({ type: 'image_url', image_url: { url: await fileToDataUri(picture.jpeg), detail: 'auto' } });
            }
            if (how === 'sound') result.parts.push(line('Sound of the recording:'), { type: 'audio_url', audio_url: { url: await fileToDataUri(clip.sound!.wav) } });
        }
        result.parts.push(...words.map(said));
        if (leftOut || partly) result.parts.push(line(partly ? PART_LEFT_OUT : LEFT_OUT));
        result.hasMultimodal = true;
        result.attachmentsMeta.push({ name: item.name, size: item.size, type: item.type, previewUrl: video, seconds: clip.seconds, note: SOUND_NOTE[leftOut ? 'none' : wordless ? 'silent' : how] });
    }
    result.summary = [result.summary, ...recordings.map(item => item.name)].filter(Boolean).join(', ');
    if (text.trim()) result.parts.push({ type: 'text', text: text.trim() });
    return result;
}
