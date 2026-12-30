/** Screenshots of the apps, taken in the App itself; `pictures/<app id>-<n>.webp` with its text here */
const FILES = import.meta.glob<string>('./pictures/cluaiz.*.webp', { eager: true, query: '?url', import: 'default' });
const TEXT: Record<string, string> = {};
export const appPictures = (id: string) => Object.keys(FILES).filter(path => path.startsWith(`./pictures/${id}-`)).sort()
    .map(path => ({ src: FILES[path], text: TEXT[path.slice('./pictures/'.length, -'.webp'.length)] ?? '' }));
