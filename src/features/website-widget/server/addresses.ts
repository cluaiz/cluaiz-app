/** The most websites one widget takes on the server; its own address is one of them */
export const MAX_WEBSITES = 50;

export type AddressCheck = { origin: string; problem?: undefined } | { origin?: undefined; problem: string };

const THIS_COMPUTER = /^(localhost|127(?:\.\d+){0,3}|0\.0\.0\.0|\[::1\])$/;
const hostOf = (text: string) => /^[^/?#]*?(?=:\d+(?:[/?#]|$)|[/?#]|$)/.exec(text)?.[0].toLowerCase() ?? '';

/** What a person types or pastes, as the exact origin that a browser sends. The path is dropped, a wildcard is refused. */
export function readAddress(input: string): AddressCheck {
    const typed = input.trim();
    if (!typed) return { problem: 'Enter an address like https://example.com' };
    if (typed.includes('*')) return { problem: 'Enter each address in full. A * does not work.' };
    // Without a scheme: a website has https, a test on this computer has http
    const full = typed.includes('://') ? typed : `${THIS_COMPUTER.test(hostOf(typed)) ? 'http' : 'https'}://${typed}`;
    let url: URL;
    try { url = new URL(full); } catch { return { problem: 'This is not a web address. Enter one like https://example.com' }; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { problem: 'The address must begin with https:// or http://' };
    if (url.username || url.password) return { problem: 'Enter the address without a user name or password.' };
    const named = url.hostname.startsWith('[') || /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(url.hostname);
    if (!named || !(url.hostname.includes('.') || url.hostname.startsWith('[') || url.hostname === 'localhost' || typed.includes('://'))) {
        return { problem: 'This is not a web address. Enter one like https://example.com' };
    }
    return { origin: url.origin };
}

/** A website for the list of allowed ones, or why it cannot be added */
export function readWebsite(input: string, allowed: readonly string[], server: string): AddressCheck {
    const read = readAddress(input);
    if (!read.origin) return read;
    if (read.origin === server) return { problem: 'This is your server. It is always allowed.' };
    if (allowed.includes(read.origin)) return { problem: `${read.origin} is in the list already.` };
    // One place is kept for the server itself
    if (allowed.length >= MAX_WEBSITES - 1) return { problem: `A widget takes at most ${MAX_WEBSITES - 1} websites.` };
    return read;
}

/** Nobody else can open such an address, so a website with it shows the widget only on this computer */
export function onlyThisComputer(origin: string): boolean {
    try { return THIS_COMPUTER.test(new URL(origin).hostname); } catch { return false; }
}

export interface EmbedAddresses { script: string; server: string; frame: string }
export function embedAddresses(server: string, widgetId: string): EmbedAddresses {
    return { script: `${server}/v1/widget/embed.js`, server, frame: `${server}/v1/widget/${encodeURIComponent(widgetId)}/frame/` };
}
