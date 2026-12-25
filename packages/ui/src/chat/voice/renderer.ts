import type { Rgb } from './look';
import { createLightVoice } from './light';
import { createPlainVoice } from './plain';

/** One picture of the voice. A renderer uses nothing else, so the same frame gives the same picture. */
export interface VoiceFrame {
    style: string;
    /** The canvas in CSS px, and how many pixels of its buffer one of them has. */
    width: number;
    height: number;
    scale: number;
    /** Where the voice stands in the canvas (CSS px). The canvas is larger, so that every edge can end in nothing. */
    place: VoicePlace;
    /** Seconds, with the speed of the look in it. */
    time: number;
    /** Loudness now, 0 to 1. */
    level: number;
    /** The height of the voice at WAVE places from the left end to the right one (writeWave). */
    wave: Float32Array;
    /** 0: nobody talks and nothing is done, so the voice is hardly lit. 1: it is fully lit. */
    awake: number;
    /** The light where the voice meets the message box, 0 to 1. */
    shine: number;
    /** The light around the drawing, 0 to 1.5. */
    soft: number;
    /** One to MIX_COLOURS. */
    colours: Rgb[];
    /** The colour of the chat behind it, and whether that is a dark one. */
    background: Rgb;
    dark: boolean;
    /** 1, or less on a computer that cannot follow. */
    detail: number;
    /** Only this part of the canvas is drawn (CSS px); without it all of it. `alone`: other styles stand beside it on the canvas, so until this one is ready its place stays empty. */
    clip?: { x: number; y: number; width: number; height: number; alone?: boolean };
}
/** `box`: the width of the message box right under the voice; without it there is none and no light falls on it. */
export interface VoicePlace { x: number; y: number; width: number; height: number; box?: number }

/** Draws on one canvas for the whole call. The canvas stays transparent where there is no voice. */
export interface VoiceRenderer {
    /** It has one drawing for every style. */
    simple?: boolean;
    draw(frame: VoiceFrame): void;
    dispose(): void;
}

/** Loudness before, newest first, HISTORY_MS apart. */
export const HISTORY = 64;
export const WAVE = 64;
export const HISTORY_MS = 1000 / 30;

/** A computer without WebGL2 gets one simple light for every style. A slow one keeps its style and gives up pixels and detail (VoiceDrawing): a busy moment must never take the styles away. */
export const createVoice = (canvas: HTMLCanvasElement): VoiceRenderer | null => createLightVoice(canvas) ?? createPlainVoice(canvas);
