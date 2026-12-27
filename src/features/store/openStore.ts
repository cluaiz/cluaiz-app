import { useLayoutStore, showPage } from '../../store/ui/useLayoutStore';
import { keepDeveloperPlace } from '../developer/developerPlace';
import { railPlace, STORE_URL_EVENT, storeUrl, type StorePlace } from './storePlace';

/**
 * Opens the Store at a place, from anywhere in the App: one new entry in the history, and the page shows it at once.
 * `replace` changes the current entry instead, for typing in the search field.
 */
export function openStore(place: StorePlace = {}, { replace = false } = {}) {
    if (useLayoutStore.getState().settingsOpen) document.dispatchEvent(new CustomEvent('close-settings'));
    keepDeveloperPlace(window.location);
    const url = storeUrl(place);
    if (window.location.pathname + window.location.search !== url) window.history[replace ? 'replaceState' : 'pushState']({ isSettings: false, view: 'app-store' }, '', url);
    if (useLayoutStore.getState().activeView !== 'app-store') useLayoutStore.getState().setActiveView('app-store');
    window.dispatchEvent(new Event(STORE_URL_EVENT));
    showPage();
}

/** The Store button of the rail */
export const openStoreFromRail = () => openStore(railPlace(window.location.pathname, window.location.search));
