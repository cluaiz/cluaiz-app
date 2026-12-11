import { Showcase } from '../../packages/sdk-showcase/src/Showcase';
import { useSdkComponentId } from '../features/extensions/SdkShowcaseNav';
/** App Studio, UI SDK: the open component's page (the SDK showcase cluaiz.com mounts) with the App's theme variables; the list is in the App's main sidebar. */
export function ComponentShowcase() { return <div className="h-full min-h-0"><Showcase hideSidebar activeId={useSdkComponentId()} /></div>; }
