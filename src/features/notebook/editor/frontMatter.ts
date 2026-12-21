/** The `---` block at the top of an agent file, kept as it is written; only the fields a person edits change */
export interface FrontMatter { key: string; value: string }

/** Splits a file (with `\n` line ends) into its front matter lines (null when it has none) and the text under it */
export function splitFrontMatter(text: string): { front: string | null; body: string } {
    const found = /^\uFEFF?---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
    return found ? { front: found[1], body: text.slice(found[0].length) } : { front: null, body: text };
}

export const joinFrontMatter = (front: string | null, body: string) =>
    front === null ? body : `---\n${front}\n---\n\n${body.replace(/^\n+/, '')}`;

const LINE = /^([A-Za-z_][\w-]*):(?:[ \t]+(.*))?$/;

function plain(raw: string): string | null {
    const value = raw.trim();
    if (value.startsWith('"')) { try { const text: unknown = JSON.parse(value); return typeof text === 'string' ? text : null; } catch { return null; } }
    if (value.startsWith("'")) return value.length > 1 && value.endsWith("'") ? value.slice(1, -1).replace(/''/g, "'") : null;
    return /^[|>[{&*!]/.test(value) || / #/.test(value) ? null : value;
}

/** The one-line text fields, in order. Lists, blocks and values with comments are left to the Text view. */
export function frontMatterFields(front: string): FrontMatter[] {
    const lines = front.split('\n');
    return lines.flatMap((line, index) => {
        const found = LINE.exec(line);
        if (!found || /^(?:\s+\S|- )/.test(lines[index + 1] ?? '')) return [];
        const value = plain(found[2] ?? '');
        return value === null ? [] : [{ key: found[1], value }];
    });
}

/** Writes one field; a field that is not there is added at the end. Quotes are used only when YAML needs them. */
export function setFrontMatterField(front: string, key: string, value: string): string {
    const text = value.replace(/\n/g, ' ');
    const quoted = /^[\s"'|>[\]{}&*!%@`#,?-]|: |:$| #|\s$|^(?:true|false|null|yes|no|on|off|~|[\d.+-]+)$/i.test(text) ? JSON.stringify(text) : text;
    const line = `${key}: ${quoted}`.trimEnd();
    const lines = front.split('\n');
    const at = lines.findIndex(item => LINE.exec(item)?.[1] === key);
    if (at < 0) return [...lines.filter((item, index) => item || index < lines.length - 1), line].join('\n');
    lines[at] = line;
    return lines.join('\n');
}
