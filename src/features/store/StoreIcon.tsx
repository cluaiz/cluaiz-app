import { useEffect, useState } from 'react';
import { LogoMark } from '@cluaiz/ui/icon';
import type { StoreItem } from './storeTypes';

const GLYPH = { sm: 18, md: 22, ml: 30, lg: 44 };
/** An item's icon on one tile: its picture fills the tile, a drawn logo sits inside it, and without either its kind's icon stands there. */
export function StoreIcon({ icon, size = 'md' }: { icon: StoreItem['icon']; size?: keyof typeof GLYPH }) {
    const { url, glyph: Glyph, tone } = icon, [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [url]);
    const drawing = url && /\.svg($|\?)/i.test(url);
    return <span className="store-icon" data-size={size} data-tone={tone} aria-hidden="true">
        {drawing ? <LogoMark url={url} className="store-icon-mark" />
            : url && !failed ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
            : <Glyph size={GLYPH[size]} />}
    </span>;
}
