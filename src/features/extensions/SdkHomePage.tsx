import { SdkOverviewPage } from '../../../packages/sdk-showcase/src/SdkOverviewPage';
import { CEP_METHODS } from '../../../packages/cep/src/index';
import { APP_API_ITEMS } from './AppStudioAppTab';
import { getCepExtensionAccess } from './cepExtensionAccess';
import { setToolkitParams } from './toolkitNavigation';

const openSdk = (component: string) =>
    setToolkitParams({ panel: 'sdk', component, app: '', endpoint: '', method: '' });
const openPanel = (panel: 'app' | 'cep' | 'build') =>
    setToolkitParams({ panel, component: '', app: '', endpoint: '', method: '' });

export function SdkHomePage() {
    const cepKeys = Object.keys(CEP_METHODS);
    const allowedCepCount = cepKeys.filter(method => getCepExtensionAccess(method).allowed).length;

    return (
        <SdkOverviewPage
            onOpenComponent={openSdk}
            onOpenPanel={openPanel}
            cepCount={cepKeys.length}
            allowedCepCount={allowedCepCount}
            appSectionCount={APP_API_ITEMS.length}
        />
    );
}
