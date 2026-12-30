import type { editor } from 'monaco-editor';

type Change = editor.ILineChange;

// Monaco uses a zero end line for an empty range, anchored after the start line.
function range(c: Change, original: boolean) {
    const start = original ? c.originalStartLineNumber : c.modifiedStartLineNumber;
    const end = original ? c.originalEndLineNumber : c.modifiedEndLineNumber;
    return end ? [start - 1, end] : [start, start];
}

export function applyBlock(base: string, disk: string, change: Change, reject: boolean) {
    const target = reject ? disk : base;
    const lines = target.split(/\r\n|\n|\r/);
    const source = (reject ? base : disk).split(/\r\n|\n|\r/);
    const [a, b] = range(change, !reject);
    const [x, y] = range(change, reject);
    const eol = target.match(/\r\n|\n|\r/)?.[0] ?? (reject ? base : disk).match(/\r\n|\n|\r/)?.[0] ?? '\n';
    if (a < 0 || b > lines.length || x < 0 || y > source.length || lines.join(eol) !== target)
        throw Error('Review the whole file because its line endings differ.');
    return lines.slice(0, a).concat(source.slice(x, y), lines.slice(b)).join(eol);
}

export function blockAt(diff: editor.IStandaloneDiffEditor, x: number, y: number) {
    const original = diff.getOriginalEditor();
    const rect = original.getDomNode()?.getBoundingClientRect();
    const left = !!rect && x >= rect.left && x < rect.right && rect.width > 0;
    const pane = left ? original : diff.getModifiedEditor();
    const box = pane.getDomNode()?.getBoundingClientRect();
    if (!box) return;
    const offset = box.top - pane.getScrollTop();
    for (const change of diff.getLineChanges() ?? []) {
        const [a, b] = range(change, left);
        const top = offset + (a ? pane.getBottomForLineNumber(a) : 0);
        const bottom = offset + (b > a ? pane.getBottomForLineNumber(b) : pane.getTopForLineNumber(a + 1));
        if (y >= top && y < Math.max(top + 6, bottom)) return { change, top, bottom };
    }
}
