import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { build as bundle } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const appRequire = createRequire(path.join(root, 'app/package.json'));
const ts = appRequire('typescript');
const { build: buildVite } = await import(pathToFileURL(appRequire.resolve('vite')));
const { default: tailwind } = await import(pathToFileURL(appRequire.resolve('@tailwindcss/vite')));
const sdk = path.join(root, 'packages/extension-sdk');
const devkit = path.join(root, 'packages/extension-devkit');
const entries = ['index', 'ui', 'guest'].map(name => path.join(sdk, 'src', `${name}.ts`));
await fs.mkdir(path.join(sdk, 'dist'), { recursive: true });
await bundle({ entryPoints: entries, bundle: true, format: 'esm', platform: 'browser', jsx: 'automatic',
    outdir: path.join(sdk, 'dist'), external: ['react', 'react/*', 'react-dom', 'react-dom/*'], logLevel: 'warning' });

// Remove only this build's generated declaration tree; never preserve stale host declarations.
const types = path.join(sdk, 'dist/types');
try {
    const actual = await fs.realpath(types);
    const expected = path.join(await fs.realpath(sdk), 'dist/types');
    if (actual !== expected || (await fs.lstat(path.join(sdk, 'dist'))).isSymbolicLink()) {
        throw new Error('Refusing declaration cleanup outside SDK generated output.');
    }
    await fs.rm(actual, { recursive: true, force: true });
} catch (error) { if (error.code !== 'ENOENT') throw error; }

const program = ts.createProgram(entries, {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX,
    strict: true, skipLibCheck: true, types: ['vite/client'], declaration: true, emitDeclarationOnly: true,
    rootDir: root, outDir: path.join(sdk, 'dist/types'),
});
const previewTypes = ts.createProgram([path.join(devkit, 'src/preview.tsx')], {
    ...program.getCompilerOptions(), declaration: false, emitDeclarationOnly: false, noEmit: true,
});
const diagnostics = [...ts.getPreEmitDiagnostics(program), ...ts.getPreEmitDiagnostics(previewTypes)];
if (diagnostics.length) throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n',
}));
// JSON dependencies have no declaration output. TypeScript marks a whole-program
// declaration-only emit as skipped for those files even when TS declarations exist.
for (const source of program.getSourceFiles()) {
    if (source.isDeclarationFile || source.scriptKind === ts.ScriptKind.JSON) continue;
    const emitted = program.emit(source);
    if (emitted.emitSkipped || emitted.diagnostics.length) throw new Error(
        ts.formatDiagnosticsWithColorAndContext(emitted.diagnostics, {
            getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n',
        }) || `SDK declaration generation failed for ${source.fileName}.`);
}

const css = await buildVite({ configFile: false, root, publicDir: false, plugins: [tailwind()],
    build: { write: false, emptyOutDir: false, rollupOptions: { input: path.join(root, 'src/styles/extension.css') } } });
const sheets = (Array.isArray(css) ? css : [css]).flatMap(result => result.output)
    .filter(asset => asset.type === 'asset' && asset.fileName.endsWith('.css'));
if (sheets.length !== 1) throw new Error('Expected one compiled UI stylesheet.');
// A standalone consumer has no App ThemeProvider yet. Host variables take precedence.
const themeBuild = await bundle({ stdin: { contents: `
    import { THEMES } from './packages/ui/src/theme/themes';
    import { deriveThemeVars } from './packages/ui/src/theme/deriveThemeVars';
    const base = THEMES.dark;
    export const { vars } = deriveThemeVars(base, { dark: true, accent: base.properties['--accent-color'],
        fontFamily: base.properties['--font-family'], bgGlowOpacity: 0, borderStrength: 50, fontSize: 14,
        textScale: 1, compactMode: false });
`, resolveDir: root }, bundle: true, format: 'esm', write: false });
const { vars } = await import('data:text/javascript;base64,' + Buffer.from(themeBuild.outputFiles[0].contents).toString('base64'));
const defaults = Object.entries(vars).map(([name, value]) => name + ':' + value).join(';');
await fs.writeFile(path.join(sdk, 'dist/ui.css'), sheets[0].source + '\n@layer base{:where(:root){' + defaults + '}}');
await fs.mkdir(path.join(devkit, 'dist'), { recursive: true });
await bundle({ entryPoints: [path.join(devkit, 'src/preview.tsx')], bundle: true, format: 'esm',
    platform: 'browser', jsx: 'automatic', external: ['react', 'react/*', 'react-dom', 'react-dom/*'],
    outfile: path.join(devkit, 'dist/preview.js'), logLevel: 'warning' });
// The author CLI and preview ship inside @cluaiz/extension-sdk, so a short project needs only it and @cluaiz/ui.
await bundle({ entryPoints: [path.join(devkit, 'src/cli.mjs')], bundle: true, format: 'esm', platform: 'node',
    external: ['typescript', 'vite'], outfile: path.join(sdk, 'dist/cli.mjs'), logLevel: 'warning' });
await fs.copyFile(path.join(devkit, 'dist/preview.js'), path.join(sdk, 'dist/preview.js'));
await fs.copyFile(path.join(devkit, 'src/preview.d.ts'), path.join(sdk, 'dist/preview.d.ts'));
// The short @cluaiz/ui entry reuses the exact built UI and declaration graph.
const output = path.join(root, 'packages/ui/dist');
// This directory contains generated output only. Refuse a linked package root
// as well as a linked dist directory before removing obsolete bundle files.
const packageRoot = path.dirname(output);
if (await fs.realpath(packageRoot) !== packageRoot) {
    throw new Error('Refusing package cleanup through a linked package directory.');
}
try {
    if ((await fs.lstat(output)).isSymbolicLink() || await fs.realpath(output) !== output) {
        throw new Error('Refusing package cleanup outside generated output.');
    }
    await fs.rm(output, { recursive: true, force: true });
} catch (error) { if (error.code !== 'ENOENT') throw error; }
await fs.mkdir(output, { recursive: true });
// Consumers must not need a JSX transform for files under node_modules.
const chatRoot = path.join(packageRoot, 'src/chat');
const greeting = await fs.readFile(path.join(chatRoot, 'DynamicGreeting.tsx'), 'utf8');
const assets = new Set(greeting.match(/\/emojis\/[a-z0-9_]+\.json/g));
// Include the quick reactions used by the message menu. The rest of the picker uses its Unicode fallback.
const actions = await fs.readFile(path.join(chatRoot, 'MessageContextMenu.tsx'), 'utf8');
const emojiFiles = await fs.readdir(path.join(root, 'public/emojis'));
for (const [, emoji] of actions.matchAll(/emoji: '([^']+)'/gu)) {
    const code = [...emoji].map(c => c.codePointAt(0).toString(16)).join('_');
    const file = emojiFiles.find(name => name.endsWith('_' + code + '.json')) ??
        emojiFiles.find(name => name.endsWith('_' + code.replace(/_fe0f/g, '') + '.json'));
    if (file) assets.add('/emojis/' + file);
}
const animations = Object.fromEntries(await Promise.all([...assets].map(async asset =>
    [asset, JSON.parse(await fs.readFile(path.join(root, 'public', asset), 'utf8'))])));
await bundle({ entryPoints: [path.join(chatRoot, 'index.ts')], bundle: true, format: 'esm', platform: 'browser',
    external: Object.keys(JSON.parse(await fs.readFile(path.join(packageRoot, 'package.json'), 'utf8')).peerDependencies),
    jsx: 'automatic', outfile: path.join(output, 'chat.js'),
    define: { __CLUAIZ_GREETINGS__: JSON.stringify(animations) } });
await fs.copyFile(path.join(sdk, 'dist/ui.js'), path.join(output, 'ui.js'));
await fs.cp(types, path.join(output, 'types'), { recursive: true });
await fs.copyFile(path.join(sdk, 'dist/ui.css'), path.join(output, 'styles.css'));
console.log('Built SDK ESM/types with author CLI and preview, @cluaiz/ui, shared CSS and devkit preview. No packages published.');
