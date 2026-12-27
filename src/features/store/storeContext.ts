import { createContext, useContext } from 'react';
import type { StoreShelf } from './sources';
import type { StorePlace, StoreTab } from './storePlace';
import type { StoreItem } from './storeTypes';
import type { StoreData } from './useStoreData';

/** What every part of the Store works with: the items, the running work behind them, and the ways to move */
export interface StoreView { data: StoreData; shelf: StoreShelf; place: StorePlace & { store: StoreTab }; go: (place: StorePlace) => void; open: (item: StoreItem) => void }
export const StoreContext = createContext<StoreView | null>(null);
export function useStore(): StoreView {
    const value = useContext(StoreContext);
    if (!value) throw new Error('A part of the Store was drawn outside of it.');
    return value;
}
