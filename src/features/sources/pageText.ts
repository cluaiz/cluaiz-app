import type { ExternalApi } from './record';

/** One line, at most `max` characters: titles come from websites and must not break the text around them */
export const oneLine = (text: string, max: number) => text.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').replace(/["`<>]/g, "'").trim().slice(0, max);
const front = (fields: Record<string, string>) => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n`;
/** An endpoint's whole address: its path after the API's base address */
export const endpointUrl = (api: ExternalApi, path: string) => api.base.replace(/\/+$/, '') + (path.startsWith('/') || path.startsWith('?') || !path ? path : `/${path}`);

/** A page's copy. `url` in the front matter marks it as text of a website; the Engine says so to the chat that reads it */
export const pageText = (page: { url: string; title: string }, content: string, copied: string) =>
    `${front({ url: page.url, title: oneLine(page.title, 160), copied })}\n${content.trim()}\n`;

/** A copy's text to show: without its front matter, and with pictures as links, so opening it asks the website for nothing */
export const pageBody = (copy: string) => copy.replace(/^---\n[\s\S]*?\n---\n+/, '').replace(/!(?=\[)/g, '');
