/** Screenshots of the apps, taken in the App itself; `pictures/<app id>-<n>.webp` with its text here */
const FILES = import.meta.glob<string>('./pictures/cluaiz.*.webp', { eager: true, query: '?url', import: 'default' });
const TEXT: Record<string, string> = {
    'cluaiz.website-widget-1': 'The chat button: each change shows at once',
    'cluaiz.website-widget-2': 'The chat window: layout, dark and light colours, brand colour',
};
export const appPictures = (id: string) => Object.keys(FILES).filter(path => path.startsWith(`./pictures/${id}-`)).sort()
    .map(path => ({ src: FILES[path], text: TEXT[path.slice('./pictures/'.length, -'.webp'.length)] ?? '' }));
