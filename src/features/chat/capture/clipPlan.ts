/**
 * How long a screen recording may be for the chosen model, and in which form it goes to it. Pure functions: every
 * fact comes from the caller, so the same clip is judged again when another model is chosen.
 */

/**
 * What the Engine takes of a video today: the defaults of `VideoSettings` in its `engine/core/src/media.rs`. No Engine
 * method reports them, so the App holds them here and nowhere else. A video that would give more pictures than this is
 * an error in the Engine (`engine/media/providers/ffmpeg/src/lib.rs`), not a thinned-out video.
 */
export const ENGINE_VIDEO = { pictureEverySeconds: 1, pictures: 16, seconds: 30 };

/** Longest video that stays inside both limits: pictures are taken at 0 s, 1 s, ... and the 17th is refused. */
const VIDEO_SECONDS = Math.min(ENGINE_VIDEO.seconds, (ENGINE_VIDEO.pictures - 1) * ENGINE_VIDEO.pictureEverySeconds);

/** An estimate for the context: models differ from about 250 to a few thousand tokens for one picture. */
const TOKENS_PER_PICTURE = 1500;
/** Used when a connection does not say how long its context is. */
const UNKNOWN_CONTEXT = 32_768;
/** Pictures further apart than this miss what happened between them. */
const SECONDS_PER_PICTURE = 4;

export interface ClipModel {
    /** The model reads pictures. */
    pictures: boolean;
    /** Video file types the Engine says it can prepare for this model; empty without its media package and for connections. */
    videoFormats: string[];
    /** Context in tokens, when known. */
    context?: number;
    /** The model takes sound: its plan (installed) or its provider's list (connection) says so. */
    sound?: boolean;
    /** A speech-to-text model is there, chosen by the user or installed. */
    speechToText?: boolean;
    /** The Engine's limit for one file. */
    maxFileBytes?: number;
}

/** Pictures of one clip that fit in half of the model's context. */
export function clipPictures(model: ClipModel): number {
    const fit = Math.floor((model.context || UNKNOWN_CONTEXT) / 2 / TOKENS_PER_PICTURE);
    return Math.min(ENGINE_VIDEO.pictures, Math.max(1, fit));
}

/** The longest recording for this model, in seconds; `longest` is the user's own limit, null without one. */
export function clipSeconds(model: ClipModel, longest: number | null): number {
    return Math.min(longest ?? Infinity, clipPictures(model) * SECONDS_PER_PICTURE);
}

/** How the sound of a recording reaches the model: as sound, as words, or not at all. */
export function soundForm(model: ClipModel): 'sound' | 'words' | 'none' {
    return model.sound ? 'sound' : model.speechToText ? 'words' : 'none';
}

/**
 * The form a finished clip goes in: the MP4 where the Engine can prepare it within its limits, else pictures with their
 * times, else nothing (the model reads no pictures).
 */
export function clipForm(clip: { seconds: number; bytes: number }, model: ClipModel): 'mp4' | 'pictures' | null {
    if (!model.pictures) return null;
    const video = model.videoFormats.includes('mp4')
        && clip.seconds <= VIDEO_SECONDS
        && Math.floor(clip.seconds / ENGINE_VIDEO.pictureEverySeconds) + 1 <= clipPictures(model)
        && clip.bytes <= (model.maxFileBytes ?? Infinity);
    return video ? 'mp4' : 'pictures';
}

/** `count` items spread evenly, the first and the last among them; the last alone when only one fits. */
export function spread<T>(items: T[], count: number): T[] {
    if (items.length <= count) return items;
    if (count <= 1) return items.slice(-1);
    return Array.from({ length: count }, (_, i) => items[Math.round(i * (items.length - 1) / (count - 1))]);
}

export interface ClipFacts { context?: number; videoFormats: string[]; sound: boolean }

/** What the Engine's plan for an installed model (`system.plan`) says about video, sound and context. */
export function clipFacts(plan: unknown): ClipFacts {
    const { model_info, execution_plan } = (plan ?? {}) as {
        model_info?: { attachment_processing?: { input?: string; formats?: string[] }[]; inputs?: { type?: string; available?: boolean }[] };
        execution_plan?: { context_window?: number };
    };
    return {
        context: execution_plan?.context_window,
        videoFormats: model_info?.attachment_processing?.find(route => route.input === 'video')?.formats ?? [],
        sound: model_info?.inputs?.some(input => input.type === 'audio' && input.available === true) ?? false,
    };
}
