import React, { useRef, useState } from 'react';
import { Check, Copy, Download, Maximize2 } from '../icon/lucide';
import { IconButton } from '../button';
import { ImagePreview } from '../file/ImagePreview';
import { downloadBlock } from './BlockZoom';

async function png(node: HTMLElement) {
    const svg = node.querySelector('svg');
    let image = node.querySelector('img');
    if (svg) {
        const copy = svg.cloneNode(true) as SVGSVGElement;
        const { width, height } = svg.getBoundingClientRect();
        copy.setAttribute('width', String(width));
        copy.setAttribute('height', String(height));
        copy.style.maxWidth = 'none';
        copy.style.width = width + 'px';
        copy.style.height = height + 'px';
        image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
    }
    if (!image) throw Error('Still rendering');
    await image.decode();
    const canvas = document.createElement('canvas');
    const factor = Math.min(svg ? 2 : 1, 4096 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = image.naturalWidth * factor;
    canvas.height = image.naturalHeight * factor;
    const ctx = canvas.getContext('2d')!;
    if (svg) {
        ctx.fillStyle = getComputedStyle(node).backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject()));
}

export function VisualBlock({ children, name }: { children: React.ReactNode; name: string }) {
    const node = useRef<HTMLDivElement>(null);
    const [preview, setPreview] = useState('');
    const [status, setStatus] = useState('');
    const action = async (kind: string) => {
        setStatus('');
        try {
            const original = node.current?.querySelector('img');
            if (original && kind === 'Expand') { setPreview(original.currentSrc || original.src); return; }
            const data = png(node.current!);
            if (kind === 'Copy') {
                const blob = await data;
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                setStatus('Copied');
                setTimeout(() => setStatus(''), 1800);
            } else if (kind === 'Download') downloadBlock(await data, name + '.png');
            else setPreview(URL.createObjectURL(await data));
        } catch {
            setStatus('Could not ' + kind.toLowerCase() + ' this image.');
        }
    };
    React.useEffect(() => () => { if (preview && name !== 'image') URL.revokeObjectURL(preview); }, [preview, name]);
    return <div className="min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-end gap-xs">
            <span role="status" className="text-xs">{status}</span>
            {([['Copy', status === 'Copied' ? Check : Copy], ['Download', Download], ['Expand', Maximize2]] as const).map(([kind, Icon]) =>
                <IconButton key={kind} size="sm" className="!text-[var(--text-secondary)]" title={kind + ' ' + name} aria-label={kind + ' ' + name} onClick={() => void action(kind)}><Icon /></IconButton>)}
        </div>
        <div ref={node} className="overflow-auto bg-[var(--bg-primary)]">{children}</div>
        {preview && <ImagePreview filePath={preview} content={preview} fileName={name + '.png'}
            headerTitle={name.charAt(0).toUpperCase() + name.slice(1)}
            showDownload onDownload={() => void action('Download')} onPopupClose={() => setPreview('')} />}
    </div>;
}
