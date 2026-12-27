import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { STORE_URL_EVENT } from '../store/storePlace';
import { developerUrl, keepDeveloperPlace, lastDeveloperSide, SIDE_VIEW, type DeveloperSide } from './developerPlace';

/** Opens Developer where that side was left: the APIs, the SDK, or the side that was open last */
export function openDeveloper(side: DeveloperSide = lastDeveloperSide()) {
    const layout = useLayoutStore.getState(), view = SIDE_VIEW[side];
    if (layout.settingsOpen) document.dispatchEvent(new CustomEvent('close-settings'));
    keepDeveloperPlace(window.location);
    if (window.location.pathname !== `/${view}`) window.history.pushState({ isSettings: false, view }, '', developerUrl(side));
    keepDeveloperPlace(window.location);
    if (layout.activeView !== view) layout.setActiveView(view);
    window.dispatchEvent(new Event(STORE_URL_EVENT));
}
