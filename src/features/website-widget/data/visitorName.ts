export interface Named { visitor_id: string; name?: string | null; phone?: string | null; email?: string | null }

/** What the App calls a visitor, in every list and header. `known` is false for "Visitor 4F2A". */
export function visitorName(visitor: Named): { text: string; known: boolean } {
    const text = [visitor.name, visitor.phone, visitor.email].map(value => value?.trim()).find(Boolean);
    if (text) return { text, known: true };
    const end = visitor.visitor_id.replace(/[^\p{L}\p{N}]/gu, '').slice(-4).toUpperCase();
    return { text: end ? `Visitor ${end}` : 'Visitor', known: false };
}
