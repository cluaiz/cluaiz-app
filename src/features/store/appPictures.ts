/** Screenshots of the apps, taken in the App itself; `pictures/<app id>-<n>.webp` with its text here */
const FILES = import.meta.glob<string>('./pictures/cluaiz.*.webp', { eager: true, query: '?url', import: 'default' });
const TEXT: Record<string, string> = {
    'cluaiz.notebook-1': 'All projects, with your own collections beside them',
    'cluaiz.notebook-2': 'A file of a project, read and edited in place',
    'cluaiz.library-1': 'Files and pictures from every chat, filtered by type',
    'cluaiz.website-widget-1': 'The studio: each change shows on the button at once',
};
export const appPictures = (id: string) => Object.keys(FILES).filter(path => path.startsWith(`./pictures/${id}-`)).sort()
    .map(path => ({ src: FILES[path], text: TEXT[path.slice('./pictures/'.length, -'.webp'.length)] ?? '' }));
