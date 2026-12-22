import { createElement as h } from 'react';
import { FilePreview } from '../../../preview/src/FilePreviewDispatcher';
import { EditorLoadingSkeleton } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" rx="20" fill="#111827"/>
  <circle cx="190" cy="180" r="88" fill="#6366f1" fill-opacity="0.42"/>
  <circle cx="320" cy="180" r="88" fill="#06b6d4" fill-opacity="0.42"/>
  <circle cx="450" cy="180" r="88" fill="#a855f7" fill-opacity="0.42"/>
  <text x="320" y="190" text-anchor="middle" fill="#f9fafb" font-family="sans-serif" font-size="28" font-weight="600">Cluaiz SVG Preview</text>
</svg>`;

const SAMPLE_PNG_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="50%" stop-color="#1e293b"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><rect x="64" y="56" width="512" height="248" rx="16" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.16"/><text x="320" y="176" text-anchor="middle" fill="#e2e8f0" font-family="sans-serif" font-size="26" font-weight="600">Image Preview (Zoom &amp; Pan)</text><text x="320" y="210" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="14">Scroll wheel to zoom · Drag when zoomed</text></svg>`)}`;

const SAMPLE_MD = `# Release Notes

Preview **Markdown**, switch to **Code**, or highlight text.

- Strict 40px header across every viewer
- Image zoom & pan with bottom-right zoom pill
- Audio & video players with minimal MediaBar
- PDF viewer with Open Tab and Fullscreen
- Optional popup, download, and custom header actions

\`\`\`tsx
import { FilePreview } from '@cluaiz/preview';
\`\`\`
`;

const SAMPLE_CODE = `import { FilePreview } from '@cluaiz/preview';

export function Viewer({ name, content }: { name: string; content: string }) {
  return (
    <FilePreview
      filePath={name}
      fileName={name}
      content={content}
      allowCodeFallback
    />
  );
}
`;

// Generates a real 1.2s soft 440Hz PCM WAV data URI offline so Play/Seek/Duration work live.
function buildToneWav(): string {
    const sampleRate = 8000;
    const numSamples = Math.floor(sampleRate * 1.2);
    const bytes = new Uint8Array(44 + numSamples);
    const view = new DataView(bytes.buffer);
    const write = (offset: number, text: string) => {
        for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
    };
    write(0, 'RIFF');
    view.setUint32(4, 36 + numSamples, true);
    write(8, 'WAVE');
    write(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    write(36, 'data');
    view.setUint32(40, numSamples, true);
    for (let i = 0; i < numSamples; i++) {
        const env = Math.min(1, i / 400) * Math.min(1, (numSamples - i) / 800);
        bytes[44 + i] = 128 + Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 42 * env);
    }
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return 'data:audio/wav;base64,' + btoa(bin);
}

// Minimal valid single-page PDF 1.4 document rendered natively inside PdfPreview's iframe.
function buildSamplePdf(): string {
    const body = 'BT /F1 24 Tf 56 220 Td (Cluaiz Preview - Sample PDF) Tj /F1 13 Tf 0 -36 Td (Rendered inside PdfPreview with Open Tab and Fullscreen.) Tj ET';
    const objects = [
        '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
        '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
        '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 360] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
        `4 0 obj << /Length ${body.length} >> stream\n${body}\nendstream endobj\n`,
        '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
    ];
    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const obj of objects) {
        offsets.push(pdf.length);
        pdf += obj;
    }
    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
    return 'data:application/pdf;base64,' + btoa(pdf);
}

const SAMPLE_WAV = buildToneWav();
const SAMPLE_PDF = buildSamplePdf();

interface SampleSpec {
    title: string;
    fileName: string;
    content: string;
    note: string;
    height?: string;
    skeleton?: boolean;
}

const SAMPLES: Record<string, SampleSpec> = {
    svg: { title: 'SVG', fileName: 'diagram.svg', content: SAMPLE_SVG, note: 'Pure centered image. Scroll wheel zooms, drag pans, zoom pill at bottom-right.' },
    image: { title: 'Image (PNG / JPG / WebP)', fileName: 'banner.png', content: SAMPLE_PNG_SVG, note: 'Clean centered image without background or borders.' },
    markdown: { title: 'Markdown (Preview / Source)', fileName: 'README.md', content: SAMPLE_MD, note: 'Rendered Markdown with compact Preview / Source icon toggle and shared 40px header.' },
    code: { title: 'Code (TSX / JSON / Python…)', fileName: 'Viewer.tsx', content: SAMPLE_CODE, note: 'Syntax-highlighted Monaco CodeEditor with language auto-detection.' },
    audio: { title: 'Audio (WAV / MP3 / OGG)', fileName: 'sample-tone.wav', content: SAMPLE_WAV, note: 'Playable 1.2s synthesized tone with minimal horizontal MediaBar.' },
    video: { title: 'Video (MP4 / WebM / MOV)', fileName: 'demo.mp4', content: '', note: 'VideoPreview player with shared 40px header, seek, volume, and fullscreen.', height: 'h-[300px]' },
    pdf: { title: 'PDF Document', fileName: 'report.pdf', content: SAMPLE_PDF, note: 'Embedded native PDF viewer with Open Tab and Fullscreen.' },
    archive: { title: 'Binary — Archive (.zip)', fileName: 'release-bundle.zip', content: '', note: 'BinaryFileCard with shared 40px header for archives.', height: 'h-[260px]' },
    executable: { title: 'Binary — Executable (.exe)', fileName: 'cluaiz-setup.exe', content: '', note: 'BinaryFileCard with shared 40px header for executables.', height: 'h-[260px]' },
    skeleton: { title: 'Loading Skeleton', fileName: 'app.ts', content: '', note: 'EditorLoadingSkeleton shown while a file loads from disk.', height: 'h-[260px]', skeleton: true },
};

const fields: ControlField[] = [
    { name: 'kind', kind: 'select', options: Object.keys(SAMPLES), default: 'svg' },
    { name: 'showHeader', kind: 'boolean', default: true },
    { name: 'showFullscreen', kind: 'boolean', default: true },
    { name: 'showPopup', kind: 'boolean', default: false },
    { name: 'showDownload', kind: 'boolean', default: false },
    { name: 'customAction', kind: 'boolean', default: false },
    { name: 'allowCodeFallback', kind: 'boolean', default: true },
];

interface RenderOptions {
    showHeader?: boolean;
    showFullscreen?: boolean;
    showPopup?: boolean;
    showDownload?: boolean;
    customAction?: boolean;
    allowCodeFallback?: boolean;
}

function renderSample(spec: SampleSpec, opts: RenderOptions) {
    const height = spec.height ?? 'h-[380px]';
    if (spec.skeleton) {
        return h(
            'div',
            { className: `${height} w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]` },
            h(EditorLoadingSkeleton, { fileName: spec.fileName }),
        );
    }
    const customBtn = opts.customAction
        ? h(Button, { variant: 'ghost', size: 'sm', type: 'button', className: 'h-7 px-sm text-xs', onClick: () => undefined }, 'Action')
        : undefined;

    return h(
        'div',
        { className: `${height} w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)]` },
        h(FilePreview, {
            key: spec.fileName,
            filePath: spec.fileName,
            fileName: spec.fileName,
            content: spec.content,
            showHeader: opts.showHeader ?? true,
            showFullscreen: opts.showFullscreen ?? true,
            showPopup: opts.showPopup ?? false,
            showDownload: opts.showDownload ?? false,
            headerActions: customBtn,
            allowCodeFallback: opts.allowCodeFallback ?? true,
        }),
    );
}

function AllPreviewsGallery() {
    return h(
        'section',
        { className: 'sc-stack' },
        h(
            'div',
            { className: 'flex flex-col gap-1' },
            h('h2', { className: 'sc-h2' }, 'All supported preview types'),
            h('p', { className: 'sc-muted' }, 'Every viewer inside @cluaiz/preview shares the same 40px PreviewHeader and PreviewShell.'),
        ),
        h(
            'div',
            { className: 'flex flex-col gap-xl' },
            Object.entries(SAMPLES).map(([key, spec]) =>
                h(
                    'div',
                    { key, className: 'flex flex-col gap-sm' },
                    h(
                        'div',
                        { className: 'flex flex-wrap items-baseline justify-between gap-sm' },
                        h('h3', { className: 'sc-h3' }, spec.title),
                        h('span', { className: 'text-xs text-[var(--text-muted)]' }, spec.note),
                    ),
                    renderSample(spec, { showHeader: true, showFullscreen: true, showPopup: false, showDownload: false, allowCodeFallback: true }),
                ),
            ),
        ),
    );
}

const doc: ComponentDoc = {
    id: 'file-preview',
    fill: true,
    title: 'File preview',
    group: 'Preview',
    description: 'Unified preview system for images (centered zoom & pan), video, audio, PDF, markdown, syntax-highlighted code, binary files, and loading skeleton. Every viewer shares a strict 40px PreviewHeader with optional fullscreen, popup modal, download, and custom action slots.',
    importLine: "import { FilePreview } from '@cluaiz/preview';",
    props: [
        { name: 'filePath', type: 'string', description: 'File path or URL passed to the resolver.' },
        { name: 'fileName', type: 'string', description: 'Selects Image, Video, Audio, PDF, Markdown, Binary, or Code viewer.' },
        { name: 'content', type: 'string', description: 'Text, SVG markup, or data/blob/http URL.' },
        { name: 'showHeader', type: 'boolean', default: 'true', description: 'Show or hide the unified 40px top header bar.' },
        { name: 'headerTitle', type: 'string', description: 'Optional override title shown in the header.' },
        { name: 'headerMeta', type: 'ReactNode', description: 'Optional metadata text or badge beside the title.' },
        { name: 'headerLeft', type: 'ReactNode', description: 'Custom slot rendered on the left side beside title and meta.' },
        { name: 'headerActions', type: 'ReactNode', description: 'Custom 28px buttons or controls added before window controls.' },
        { name: 'showFullscreen', type: 'boolean', default: 'true', description: 'Expand preview below --overlay-top (Escape exits).' },
        { name: 'showPopup', type: 'boolean', default: 'false', description: 'Show button to open preview in a modal Dialog.' },
        { name: 'showDownload', type: 'boolean', default: 'false', description: 'Show static Download button when URL or content is available.' },
        { name: 'onDownload', type: '() => void', description: 'Optional custom download callback (also shows the button).' },
        { name: 'onOpenPopup', type: '() => void', description: 'Optional custom popup callback (also shows the button).' },
        { name: 'allowCode', type: 'boolean', default: 'true', description: 'Markdown: show Preview / Source icon toggle.' },
        { name: 'allowCodeFallback', type: 'boolean', default: 'false', description: 'Show syntax-highlighted CodeEditor for plain text and source files.' },
        { name: 'resolver', type: 'MediaResolver', description: 'Optional host resolver for local disk or custom asset URLs.' },
        { name: 'onOpenExternal', type: '(url: string) => void', description: 'Optional handler for PdfPreview Open Tab button.' },
        { name: 'renderMarkdown', type: '(content: string) => ReactNode', description: 'Optional custom Markdown renderer.' },
    ],
    examples: [],
    controls: {
        fields,
        render: (values: ControlValues) => {
            const spec = SAMPLES[values.kind as string] ?? SAMPLES.svg;
            return renderSample(spec, {
                showHeader: Boolean(values.showHeader),
                showFullscreen: Boolean(values.showFullscreen),
                showPopup: Boolean(values.showPopup),
                showDownload: Boolean(values.showDownload),
                customAction: Boolean(values.customAction),
                allowCodeFallback: Boolean(values.allowCodeFallback),
            });
        },
        code: (values: ControlValues) => {
            const spec = SAMPLES[values.kind as string] ?? SAMPLES.svg;
            if (spec.skeleton) {
                return `import { EditorLoadingSkeleton } from '@cluaiz/preview';\n\n<EditorLoadingSkeleton fileName="${spec.fileName}" />`;
            }
            const customProp = values.customAction
                ? `\n    headerActions={<Button size="sm" variant="ghost" className="h-7 px-sm text-xs">Action</Button>}`
                : '';
            return `<div className="h-[380px]">\n  <FilePreview\n    filePath="${spec.fileName}"\n    fileName="${spec.fileName}"\n    content={source}${jsxAttrs(fields, values, ['kind', 'customAction'])}${customProp}\n  />\n</div>`;
        },
    },
    page: () => h(AllPreviewsGallery),
};

export default doc;
