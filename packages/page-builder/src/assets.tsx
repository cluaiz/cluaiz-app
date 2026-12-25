import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/** Pictures of the pages. A block keeps the text that `upload` gave back; `url` makes an address of it for the screen. */
export interface PageAssets {
    url: (value: string) => string;
    /** Called when an address that was not ready is ready now. Gives back the function that ends it. */
    subscribe?: (changed: () => void) => () => void;
    /** Without it a picked picture is kept in the block as a data address. */
    upload?: (file: File) => Promise<string>;
}

const PLAIN: PageAssets = { url: value => value };
const AssetsContext = createContext<PageAssets>(PLAIN);

export function PageAssetsProvider({ assets, children }: { assets: PageAssets; children: ReactNode }) {
    return <AssetsContext.Provider value={assets}>{children}</AssetsContext.Provider>;
}

/** The host's assets; the part draws again when one of them is ready. */
export function usePageAssets(): PageAssets {
    const assets = useContext(AssetsContext);
    const [, setTick] = useState(0);
    const { subscribe } = assets;
    useEffect(() => subscribe?.(() => setTick(tick => tick + 1)), [subscribe]);
    return assets;
}

export function useAssetUrl(value: string | undefined): string {
    const { url } = usePageAssets();
    return value ? url(value) : '';
}

/** Gives a function that stores a picked picture and says what to keep in the block. A failed upload changes nothing. */
export function useAssetUpload(): (file: File, done: (value: string) => void) => void {
    const { upload } = useContext(AssetsContext);
    return useMemo(() => (file, done) => {
        if (upload) {
            void upload(file).then(done).catch(() => {});
            return;
        }
        const reader = new FileReader();
        reader.onload = () => { if (typeof reader.result === 'string') done(reader.result); };
        reader.readAsDataURL(file);
    }, [upload]);
}
