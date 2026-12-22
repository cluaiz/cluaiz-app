/** Encodes UTF-8 text as a plain-text base64 data URI without risking stack overflow on large pastes. */
export function encodeTextDataUri(text: string): string {
    const bytes = new TextEncoder().encode(text);
    const chunks: string[] = [];
    for (let i = 0; i < bytes.length; i += 0x8000) {
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)));
    }
    return `data:text/plain;base64,${btoa(chunks.join(''))}`;
}

/** Formats a staged pasted snippet into the fenced code block sent to the model. */
export function formatSnippetPart(name: string, content: string): string {
    return `\`\`\`\n// Snippet: ${name}\n${content}\n\`\`\``;
}

/** Recovers pasted snippet body from saved `// Snippet: <name>` text parts when attachment metadata lacks content. */
export function extractSnippetPartText(
    parts: readonly { type: string; text?: unknown }[] | undefined,
    name: string
): string | undefined {
    if (!Array.isArray(parts) || !name) return undefined;
    const prefix = `\`\`\`\n// Snippet: ${name}\n`;
    const crlfPrefix = `\`\`\`\r\n// Snippet: ${name}\r\n`;
    for (const part of parts) {
        if (part?.type !== 'text' || typeof part.text !== 'string') continue;
        let body: string | undefined;
        if (part.text.startsWith(prefix)) body = part.text.slice(prefix.length);
        else if (part.text.startsWith(crlfPrefix)) body = part.text.slice(crlfPrefix.length);
        if (body === undefined) continue;
        if (body.endsWith('\r\n```')) return body.slice(0, -5);
        if (body.endsWith('\n```')) return body.slice(0, -4);
        if (body.endsWith('```')) return body.slice(0, -3);
        return body;
    }
    return undefined;
}
