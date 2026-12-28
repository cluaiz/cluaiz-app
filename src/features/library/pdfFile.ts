import { getDocument, GlobalWorkerOptions, type PDFDocumentLoadingTask, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

export type { PDFDocumentProxy };

GlobalWorkerOptions.workerSrc = new URL('../../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).href;

/** What a page may need beside the reader: the letters of Asian fonts, the standard fonts that a file does not hold, and the readers of scanned pictures.
 *  Each one comes from the App itself, and only when a page asks for it. */
const PARTS = import.meta.glob<string>(['../../../node_modules/pdfjs-dist/cmaps/*.bcmap', '../../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', '../../../node_modules/pdfjs-dist/wasm/{jbig2,openjpeg}.wasm'], { query: '?url', import: 'default' });
const BY_NAME = new Map(Object.entries(PARTS).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1), load]));

class AppParts {
    async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
        const load = BY_NAME.get(filename);
        if (!load) throw new Error(`${filename} is not here`);
        return new Uint8Array(await (await fetch(await load())).arrayBuffer());
    }
}

/** Opens a PDF. The reader takes the bytes away from the caller. Its pages are drawn as pictures: nothing in the file runs, and no link in it opens. */
export function openPdf(data: Uint8Array): PDFDocumentLoadingTask {
    // The fonts of the App and not those of the computer, so a page looks the same on every system
    return getDocument({ data, BinaryDataFactory: AppParts, useWorkerFetch: false, useSystemFonts: false });
}
