import React, { useEffect, useState } from 'react';
import { base64ToBlob, getMimeFromExt } from '../../../utils/mimeSniffer';

type Media = 'video' | 'sound';
/** Whether a file is played here, from its ending; undefined: not here */
export const mediaKind = (extension: string): Media | undefined =>
    /^(mp4|m4v|webm|mov|mkv)$/i.test(extension) ? 'video' : /^(mp3|wav|ogg|m4a|aac|flac)$/i.test(extension) ? 'sound' : undefined;

/** A video or a sound with the controls of the window. It has its whole place from the start, so nothing moves when its size is known. */
export function MediaView({ kind, name, extension, base64, onError }: { kind: Media; name: string; extension: string; base64: string; onError: () => void }) {
    const [src, setSrc] = useState<string>();
    useEffect(() => {
        // Behind an address of this page it can be played from any place; a `data:` address of a long one cannot
        const url = URL.createObjectURL(base64ToBlob(base64, extension.toLowerCase() === 'm4v' ? 'video/mp4' : getMimeFromExt(extension)));
        setSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [base64, extension]);
    const shown = { src, controls: true, preload: 'metadata', 'aria-label': name, onError } as const;
    return <div className="flex min-h-0 flex-1 items-center justify-center p-md">
        {src && (kind === 'video' ? <video {...shown} playsInline className="h-full w-full object-contain" /> : <audio {...shown} className="w-full max-w-xl" />)}
    </div>;
}
