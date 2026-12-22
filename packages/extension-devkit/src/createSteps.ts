import sdk from '../../extension-sdk/package.json';
import connect from '../../connect/package.json';
import ui from '../../ui/package.json';

/** The local tarball file names that `npm pack` writes for the three packages a new project declares. */
export const EXTENSION_PACKS = {
    sdk: `cluaiz-extension-sdk-${sdk.version}.tgz`,
    connect: `cluaiz-connect-${connect.version}.tgz`,
    ui: `cluaiz-ui-${ui.version}.tgz`,
};

/**
 * Terminal steps that create a new extension project with this repository's CLI. They run from a
 * cluaiz-app checkout: build the packages, pack them into a `packs` folder next to the checkout,
 * scaffold the project from those tarballs, then install and start the preview. Every step works on
 * Windows (cmd, PowerShell) and in POSIX shells.
 */
export function extensionCreateSteps(folder = 'my-app', id = 'author.my-app'): string {
    return [
        'cd cluaiz-app',
        'npm install',
        'npm run build:extensions',
        // Works when the folder already exists, in cmd, PowerShell and POSIX shells
        `node -e "require('fs').mkdirSync('../packs',{recursive:true})"`,
        'npm pack --workspace @cluaiz/extension-sdk --workspace @cluaiz/connect --workspace @cluaiz/ui --ignore-scripts --pack-destination ../packs',
        `node packages/extension-devkit/src/cli.mjs create ../${folder} --id ${id} --sdk ../packs/${EXTENSION_PACKS.sdk} --connect ../packs/${EXTENSION_PACKS.connect} --ui ../packs/${EXTENSION_PACKS.ui}`,
        `cd ../${folder}`,
        'npm install',
        'npm run dev',
    ].join('\n');
}
