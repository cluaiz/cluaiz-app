import React, { useState, useRef, useEffect, useMemo } from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { MediaBar, formatMediaTime } from './MediaBar';
import { PreviewShell } from './PreviewShell';
import {
    defaultResolveMedia,
    defaultResolveMediaSync,
    type MediaResolver,
    type PreviewHeaderOptions,
} from './types';

export interface AudioPreviewProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    rootPath?: string;
    content?: string;
    resolver?: MediaResolver;
}

export const AudioPreview: React.FC<AudioPreviewProps> = ({
    filePath,
    fileName,
    rootPath,
    content,
    resolver,
    showHeader,
    hideHeader = false,
    headerTitle,
    headerMeta,
    headerLeft,
    headerActions,
    showFullscreen,
    showPopup,
    showDownload,
    onDownload,
    onOpenPopup,
}) => {
    const resolveSync = resolver?.resolveSync ?? defaultResolveMediaSync;
    const resolveAsync = resolver?.resolve ?? defaultResolveMedia;

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const initialSyncUri = useMemo(() => resolveSync(rootPath, filePath, content), [rootPath, filePath, content, resolveSync]);

    const [src, setSrc] = useState<string>(initialSyncUri);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);
    const [volume, setVolume] = useState<number>(1);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isLooping, setIsLooping] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(!initialSyncUri);
    const [hasError, setHasError] = useState<boolean>(false);

    const ext = fileName.split('.').pop()?.toUpperCase() || 'AUDIO';

    useEffect(() => {
        let isMounted = true;
        if (initialSyncUri) { setSrc(initialSyncUri); setIsLoading(false); setHasError(false); return; }
        setIsLoading(true); setHasError(false);
        resolveAsync(rootPath, filePath, content)
            .then((url) => { if (!isMounted) return; if (url) { setSrc(url); setHasError(false); } else setHasError(true); })
            .catch(() => { if (isMounted) setHasError(true); })
            .finally(() => { if (isMounted) setIsLoading(false); });
        return () => { isMounted = false; };
    }, [rootPath, filePath, content, initialSyncUri, resolveAsync]);

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) { audioRef.current.pause(); setIsPlaying(false); }
        else {
            const p = audioRef.current.play();
            if (p !== undefined) p.then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
    };

    const seek = (time: number) => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = time;
        setCurrentTime(time);
    };

    const toggleMute = () => {
        const audio = audioRef.current;
        if (!audio) return;
        const next = !(isMuted || volume === 0);
        if (!next && volume === 0) { audio.volume = 1; setVolume(1); }
        audio.muted = next;
        setIsMuted(next);
    };

    const changeVolume = (val: number) => {
        setVolume(val);
        if (!audioRef.current) return;
        audioRef.current.volume = val;
        audioRef.current.muted = val === 0;
        setIsMuted(val === 0);
    };

    const toggleLoop = () => {
        if (!audioRef.current) return;
        audioRef.current.loop = !isLooping;
        setIsLooping(!isLooping);
    };

    const muted = isMuted || volume === 0;
    const iconButton = 'flex shrink-0 cursor-pointer items-center justify-center p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-disabled';

    const footerBar = (
        <div className="flex h-10 shrink-0 items-center gap-sm border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <button type="button" onClick={togglePlay} disabled={hasError || !src} aria-label={isPlaying ? 'Pause' : 'Play'} className={iconButton}>
                {isPlaying ? <Lucide.Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Lucide.Play className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]">{formatMediaTime(currentTime)} / {formatMediaTime(duration)}</span>
            <MediaBar value={currentTime} max={duration} step={0.1} onChange={seek} label="Seek audio" className="flex-1" />
            <button type="button" onClick={toggleLoop} aria-label={isLooping ? 'Disable loop' : 'Enable loop'} title={isLooping ? 'Loop Enabled' : 'Loop Disabled'}
                className={`${iconButton} ${isLooping ? 'text-[var(--text-primary)]' : ''}`}>
                <Lucide.Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className={iconButton}>
                {muted ? <Lucide.VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Lucide.Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <MediaBar value={muted ? 0 : volume} max={1} step={0.05} onChange={changeVolume} label="Audio volume" className="w-20" />
        </div>
    );

    return (
        <PreviewShell
            fileName={fileName}
            headerIcon={<Lucide.Music className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
            headerTitle={headerTitle}
            headerMeta={headerMeta ?? <span className="uppercase">{ext}</span>}
            headerLeft={headerLeft}
            headerActions={headerActions}
            showHeader={showHeader}
            hideHeader={hideHeader}
            showFullscreen={showFullscreen}
            showPopup={showPopup}
            showDownload={showDownload}
            onDownload={onDownload}
            onOpenPopup={onOpenPopup}
            downloadUrl={src || undefined}
            footer={footerBar}
            className="select-none"
        >
            <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-sm px-md">
                {isLoading && !src && <Lucide.Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" aria-hidden="true" />}
                {hasError && (
                    <div className="flex flex-col items-center gap-sm text-sm text-[var(--text-muted)]">
                        <Lucide.AlertCircle className="h-5 w-5" aria-hidden="true" />
                        <span>This audio format cannot be played here</span>
                    </div>
                )}
                {!hasError && !(isLoading && !src) && (
                    <div className="flex flex-col items-center gap-xs text-center">
                        <Lucide.Music className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="max-w-md truncate text-sm font-medium text-[var(--text-primary)]">{fileName}</span>
                    </div>
                )}

                {src && (
                    <audio
                        ref={audioRef}
                        src={src}
                        preload="metadata"
                        onTimeUpdate={() => audioRef.current && setCurrentTime(audioRef.current.currentTime)}
                        onCanPlay={() => { setIsLoading(false); setHasError(false); if (audioRef.current && (!duration || isNaN(duration))) setDuration(audioRef.current.duration || 0); }}
                        onLoadedMetadata={() => { if (!audioRef.current) return; setDuration(audioRef.current.duration || 0); setIsLoading(false); setHasError(false); }}
                        onError={() => { setIsLoading(false); setHasError(true); setIsPlaying(false); }}
                        onEnded={() => setIsPlaying(false)}
                    />
                )}
            </div>
        </PreviewShell>
    );
};
