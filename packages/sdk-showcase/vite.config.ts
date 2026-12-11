import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

// Library build: one self-contained ESM file (React included) plus one CSS file, so any page can
// load it and call mountShowcase(element).
export default defineConfig({
    root: here,
    plugins: [tailwindcss()] as any,
    esbuild: { jsx: 'automatic' },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        cssCodeSplit: false,
        // Lib mode keeps whitespace in ES output by default; this page bundle is not re-bundled, so minify fully.
        rolldownOptions: { output: { minify: true } },
        lib: {
            entry: 'src/mount.tsx',
            formats: ['es'],
            fileName: () => 'sdk-showcase.js',
            cssFileName: 'sdk-showcase',
        },
    },
});
