/** Accept composed text and paste as one editable line. Reject terminal escape sequences. */
export function terminalInput(text: string): string {
    const line = text.replace(/[\r\n\t]+/g, ' ');
    for (const char of line) {
        const code = char.charCodeAt(0);
        if (code < 32 || (code >= 127 && code <= 159)) return '';
    }
    return line;
}
