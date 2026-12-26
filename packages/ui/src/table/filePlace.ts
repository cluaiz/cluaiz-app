/** Where a file goes. `sure`: the system said that it was written; otherwise the browser took it as a download and does not say how it ended. */
export interface FilePlace {
    name: string;
    sure: boolean;
    write(file: Blob): Promise<void>;
    /** Nothing will be written: the empty file that the system made for the chosen name goes away */
    leave(): Promise<void>;
}

interface ChosenFile { name: string; getFile(): Promise<File>; createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void>; abort(): Promise<void> }>; remove?(): Promise<void> }
type Picker = (options: { suggestedName: string; types: { accept: Record<string, string[]> }[] }) => Promise<ChosenFile>;

function asDownload(name: string): FilePlace {
    return {
        name, sure: false, leave: async () => undefined,
        write: async file => {
            const address = URL.createObjectURL(file), link = document.createElement('a');
            link.href = address;
            link.download = name;
            try { document.body.appendChild(link); link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(address), 60_000); }
        },
    };
}

/**
 * Asks where to save, with the save window of the system. Call it first in the click, before the work: a page may only ask right after a click.
 * null: the user closed the window. Where a page has no save window the file goes to the downloads.
 */
export async function askFilePlace(name: string, type: string): Promise<FilePlace | null> {
    const picker = (globalThis as { showSaveFilePicker?: Picker }).showSaveFilePicker, ending = /\.\w+$/.exec(name)?.[0];
    if (!picker || !ending) return asDownload(name);
    let chosen: ChosenFile;
    try { chosen = await picker({ suggestedName: name, types: [{ accept: { [type]: [ending] } }] }); } catch (error) {
        if ((error as Error).name === 'AbortError') return null;
        return asDownload(name);
    }
    return {
        name: chosen.name, sure: true,
        write: async file => {
            const out = await chosen.createWritable();
            try { await out.write(file); await out.close(); } catch (error) { await out.abort().catch(() => undefined); throw error; }
        },
        leave: async () => { try { if (!(await chosen.getFile()).size) await chosen.remove?.(); } catch { /* an empty file stays */ } },
    };
}
