import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

// Library build: one self-contained ESM file (React included) plus one CSS file, so any page can
// load it and call mountShowcase(element).
export default defineConfig({
    root: here,
    plugins: [tailwindcss()] as any,
    resolve: { alias: Object.fromEntries(['chat', 'display', 'table'].map(part => [`@cluaiz/ui/${part}`, fileURLToPath(new URL(`../ui/src/${part}/index.ts`, import.meta.url))])) },
    esbuild: { jsx: 'automatic' },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        cssCodeSplit: false,
        // Lib mode keeps whitespace in ES output by default; this page bundle is not re-bundled, so minify fully.
        rolldownOptions: {
            output: {
                minify: true,
                // React and React DOM in one shared chunk: with the lazy chunks (Mermaid, animated icons) the
                // bundler otherwise put a second copy of React in a lazy chunk, and hooks there read a null
                // dispatcher ("Cannot read properties of null (reading 'useRef')").
                advancedChunks: { groups: [{ name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ }] },
            },
        },
        lib: {
            entry: 'src/mount.tsx',
            formats: ['es'],
            fileName: () => 'sdk-showcase.js',
            cssFileName: 'sdk-showcase',
        },
    },
});
