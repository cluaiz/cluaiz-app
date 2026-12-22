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

export interface VideoPreviewProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    rootPath?: string;
    content?: string;
    resolver?: MediaResolver;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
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

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const initialSyncUri = useMemo(() => resolveSync(rootPath, filePath, content), [rootPath, filePath, content, resolveSync]);

    const [src, setSrc] = useState<string>(initialSyncUri);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);
    const [volume, setVolume] = useState<number>(1);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(!initialSyncUri);
    const [hasError, setHasError] = useState<boolean>(false);
    const [videoDimensions, setVideoDimensions] = useState<{ width: number; height: number } | null>(null);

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
        if (!videoRef.current) return;
        if (isPlaying) { videoRef.current.pause(); setIsPlaying(false); }
        else {
            const p = videoRef.current.play();
            if (p !== undefined) p.then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
    };

    const readSize = () => {
        const video = videoRef.current;
        if (!video) return;
        setDuration(video.duration || 0);
        setVideoDimensions({ width: video.videoWidth, height: video.videoHeight });
        setIsLoading(false);
        setHasError(false);
    };

    const seek = (time: number) => { if (videoRef.current) { videoRef.current.currentTime = time; setCurrentTime(time); } };
    const toggleMute = () => {
        const video = videoRef.current;
        if (!video) return;
        const muted = !(isMuted || volume === 0);
        if (!muted && volume === 0) { video.volume = 1; setVolume(1); }
        video.muted = muted;
        setIsMuted(muted);
    };
    const changeVolume = (value: number) => {
        setVolume(value);
        if (!videoRef.current) return;
        videoRef.current.volume = value;
        videoRef.current.muted = value === 0;
        setIsMuted(value === 0);
    };
    const toggleNativeFullscreen = () => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) containerRef.current.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
    };

    const muted = isMuted || volume === 0;
    const iconButton = 'flex shrink-0 cursor-pointer items-center justify-center p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-disabled';
    const meta = headerMeta ?? (videoDimensions ? `${videoDimensions.width} × ${videoDimensions.height}` : undefined);

    const footerBar = (
        <div className="flex h-10 shrink-0 items-center gap-sm border-t border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <button type="button" onClick={togglePlay} disabled={hasError || !src} aria-label={isPlaying ? 'Pause' : 'Play'} className={iconButton}>
                {isPlaying ? <Lucide.Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Lucide.Play className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]">{formatMediaTime(currentTime)} / {formatMediaTime(duration)}</span>
            <MediaBar value={currentTime} max={duration} step={0.1} onChange={seek} label="Seek video" className="flex-1" />
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} className={iconButton}>
                {muted ? <Lucide.VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Lucide.Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
            <MediaBar value={muted ? 0 : volume} max={1} step={0.05} onChange={changeVolume} label="Video volume" className="w-20" />
            <button type="button" onClick={toggleNativeFullscreen} aria-label="Native fullscreen" title="Native fullscreen" className={iconButton}>
                <Lucide.Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
        </div>
    );

    return (
        <PreviewShell
            containerRef={containerRef}
            fileName={fileName}
            headerIcon={<Lucide.Video className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
            headerTitle={headerTitle}
            headerMeta={meta}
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
            <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[var(--bg-primary)]">
                {isLoading && !src && <Lucide.Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" aria-hidden="true" />}
                {hasError && (
                    <div className="flex flex-col items-center gap-sm text-sm text-[var(--text-muted)]">
                        <Lucide.AlertCircle className="h-5 w-5" aria-hidden="true" />
                        <span>This video format cannot be played here</span>
                    </div>
                )}
                {src && !hasError && (
                    <video
                        ref={videoRef}
                        src={src}
                        preload="metadata"
                        onClick={togglePlay}
                        onPlay={() => setIsPlaying(true)}
                        onPause={() => setIsPlaying(false)}
                        onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                        onLoadedMetadata={readSize}
                        onCanPlay={readSize}
                        onError={() => { setIsLoading(false); setHasError(true); setIsPlaying(false); }}
                        className="h-full w-full cursor-pointer object-contain"
                        playsInline
                    />
                )}
            </div>
        </PreviewShell>
    );
};
