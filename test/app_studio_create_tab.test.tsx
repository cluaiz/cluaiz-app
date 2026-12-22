import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { EXTENSION_PACKS } from '../packages/extension-devkit/src/createSteps';
import { AppStudioCreateTab } from '../src/features/extensions/AppStudioCreateTab';

const root = process.cwd();

test('the Create tab renders the create steps and its starter code has no App import', () => {
    const html = renderToStaticMarkup(<AppStudioCreateTab onGoToLaunch={() => {}} />);
    assert.ok(html.includes('node packages/extension-devkit/src/cli.mjs create ../my-cluaiz-app --id author.my-cluaiz-app'));
    assert.ok(html.includes('--connect ../packs/' + EXTENSION_PACKS.connect));
    assert.doesNotMatch(html, /createSteps/);
});

test('the create-steps import sits with the module imports, not inside a starter template', async () => {
    const source = await fs.readFile(path.join(root, 'src/features/extensions/AppStudioCreateTab.tsx'), 'utf8');
    const header = source.slice(0, source.indexOf('interface TemplateSpec'));
    assert.equal(source.split('extension-devkit/src/createSteps').length - 1, 1);
    assert.ok(header.includes("from '../../../packages/extension-devkit/src/createSteps'"));
});
