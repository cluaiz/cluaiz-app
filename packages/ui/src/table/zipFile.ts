const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
function crcOf(crc: number, bytes: Uint8Array): number {
    for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ TABLE[(crc ^ bytes[i]) & 255];
    return crc;
}

/** Numbers of 2 and 4 bytes, low byte first */
function record(...fields: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(fields.reduce((sum, [size]) => sum + size, 0)), view = new DataView(bytes.buffer);
    let at = 0;
    for (const [size, value] of fields) { if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true); at += size; }
    return bytes;
}
const joined = (parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> => {
    const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) { all.set(part, at); at += part.length; }
    return all;
};

/** One file of a zip, written part by part. The browser itself makes it small, so no library is needed; where it cannot, the file is stored as it is. */
export class ZipEntry {
    readonly name: string;
    private crc = 0xffffffff;
    private size = 0;
    private readonly packer: CompressionStream | null;
    private readonly writer: WritableStreamDefaultWriter<BufferSource> | null;
    private readonly packed: Promise<Uint8Array<ArrayBuffer>[]>;
    private readonly plain: Uint8Array<ArrayBuffer>[] = [];

    constructor(name: string) {
        this.name = name;
        this.packer = ZipEntry.packing();
        this.writer = this.packer?.writable.getWriter() ?? null;
        this.packed = this.packer ? this.collect(this.packer.readable) : Promise.resolve(this.plain);
        // The error reaches the caller through `add` or `end`
        this.packed.catch(() => undefined);
    }
    private static packing(): CompressionStream | null {
        try { return new CompressionStream('deflate-raw'); } catch { return null; }
    }
    private async collect(from: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>[]> {
        const parts: Uint8Array<ArrayBuffer>[] = [], reader = from.getReader();
        for (;;) {
            const { done, value } = await reader.read();
            if (done) return parts;
            parts.push(value as Uint8Array<ArrayBuffer>);
        }
    }

    async add(text: string): Promise<void> {
        const bytes = new TextEncoder().encode(text);
        this.crc = crcOf(this.crc, bytes);
        this.size += bytes.length;
        if (this.writer) await this.writer.write(bytes); else this.plain.push(bytes);
    }
    async end() {
        await this.writer?.close();
        const parts = await this.packed;
        return { name: new TextEncoder().encode(this.name), parts, method: this.packer ? 8 : 0, crc: (this.crc ^ 0xffffffff) >>> 0, size: this.size, packed: parts.reduce((sum, part) => sum + part.length, 0) };
    }
    /** Throws away what was written */
    async stop(): Promise<void> { await this.writer?.abort().catch(() => undefined); }
}

const MADE = 20, FLAGS = 0x0800, TIME = 0, DATE = 0x21;
export async function zipFile(entries: ZipEntry[], type: string): Promise<Blob> {
    const body: Uint8Array<ArrayBuffer>[] = [], list: Uint8Array<ArrayBuffer>[] = [];
    let at = 0;
    for (const entry of entries) {
        const { name, parts, method, crc, size, packed } = await entry.end();
        const about: [2 | 4, number][] = [[2, MADE], [2, FLAGS], [2, method], [2, TIME], [2, DATE], [4, crc], [4, packed], [4, size], [2, name.length], [2, 0]];
        const head = joined([record([4, 0x04034b50], ...about), name]);
        body.push(head, ...parts);
        list.push(record([4, 0x02014b50], [2, MADE], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), name);
        at += head.length + packed;
    }
    const lists = joined(list);
    return new Blob([...body, lists, record([4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, lists.length], [4, at], [2, 0])], { type });
}
