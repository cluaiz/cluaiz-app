import type { PersonLink } from './chatRecords.ts';

/** null: nothing to compare. An empty address never matches another empty one. */
export function normalEmail(raw?: string | null): string | null {
    const value = raw?.trim().toLowerCase() ?? '';
    return /^[^\s@]+@[^\s@]+$/.test(value) ? value : null;
}

/** E.164. A number without its country is only usable when `country` (such as `91`) is known; it is not guessed. */
export function normalPhone(raw?: string | null, country?: string): string | null {
    const typed = raw?.trim() ?? '';
    const digits = typed.replace(/\D/g, '');
    const full = typed.startsWith('+') ? digits : digits.startsWith('00') ? digits.slice(2) : country && digits ? country + digits.replace(/^0/, '') : '';
    return /^[1-9]\d{7,14}$/.test(full) ? `+${full}` : null;
}

interface Address { email?: string | null; phone?: string | null }
/** By what two visitors look like one person; null when by nothing */
export function matchedOn(a: Address, b: Address, country?: string): 'email' | 'phone' | null {
    const email = normalEmail(a.email), phone = normalPhone(a.phone, country);
    if (email && email === normalEmail(b.email)) return 'email';
    return phone && phone === normalPhone(b.phone, country) ? 'phone' : null;
}

export const present = (links: readonly PersonLink[]): PersonLink[] => links.filter(link => link.split_at === null);

/** Takes one visitor out of the person again. Only the reference changes, so nothing has to be moved back. */
export const split = (links: readonly PersonLink[], linkId: string, at: number): PersonLink[] =>
    links.map(link => (link.id === linkId && link.split_at === null ? { ...link, split_at: at } : link));

/**
 * The visitors whose chats may be shown. The team sees all of the person. The visitor's own browser sees its own chat, and
 * another one only when the address was verified on both sides: a typed address proves nothing.
 */
export function historyFor(viewer: 'team' | 'visitor', visitorId: string, links: readonly PersonLink[]): string[] {
    const open = present(links), own = open.find(link => link.visitor_id === visitorId);
    if (!own || (viewer === 'visitor' && !own.verified)) return [visitorId];
    const others = open.filter(link => link.person_id === own.person_id && link.visitor_id !== visitorId && (viewer === 'team' || link.verified));
    return [...new Set([visitorId, ...others.map(link => link.visitor_id)])];
}
