/**
 * The few parts of a page that the painter of the spoken word needs: elements, texts, ranges, highlights and an observer
 * of changes. An answer is written as nested arrays: `['p', 'One ', ['strong', 'two'], '.']`.
 */
export type Tree = string | [tag: string, ...children: Tree[]];
class Node_ { parentNode: Element_ | null = null; get parentElement() { return this.parentNode; } }
class Text_ extends Node_ { constructor(public data: string) { super(); } }
class Element_ extends Node_ {
    children: Node_[] = [];
    listeners = new Map<string, (event: any) => void>();
    /** The list scrolls; its height, and where a range stands in it. */
    scrollTop = 0; scrollHeight = 0; clientHeight = 0; overflow = 'visible';
    constructor(readonly tagName: string) { super(); }
    add(...children: Tree[]): this {
        for (const child of children) { const node = typeof child === 'string' ? new Text_(child) : new Element_(child[0].toUpperCase()).add(...child.slice(1) as Tree[]); node.parentNode = this; this.children.push(node); }
        return this;
    }
    texts(): Text_[] { return this.children.flatMap(child => child instanceof Text_ ? [child] : (child as Element_).texts()); }
    addEventListener(type: string, go: (event: any) => void) { this.listeners.set(type, go); }
    removeEventListener(type: string) { this.listeners.delete(type); }
    getBoundingClientRect() { return { top: 0 }; }
    /** As the browser computes it: a link has a colour of its own, only the list has a background. */
    get style() { return { overflowY: this.overflow, opacity: '1', color: this.tagName === 'A' ? 'rgb(0, 200, 0)' : page.ink, backgroundColor: this === page.list ? page.paper : 'rgba(0, 0, 0, 0)' }; }
    scrollTo({ top }: { top: number }) { this.scrollTop = top; page.scrolls.push(top); }
    scrollIntoView() {}
}
class Range_ {
    start!: { node: Text_ | Element_; offset: number }; end!: { node: Text_; offset: number };
    setStart(node: any, offset: number) { this.start = { node, offset }; }
    setEnd(node: any, offset: number) { this.end = { node, offset }; }
    get startContainer() { return this.start.node; }
    get collapsed() { return this.start.node === this.end.node && this.start.offset === this.end.offset; }
    /** 100 px for each text before it. */
    getBoundingClientRect() { return { top: page.list.texts().indexOf(this.start.node as Text_) * 100 - page.list.scrollTop }; }
    toString() {
        const texts = page.list.texts(), to = texts.indexOf(this.end.node), from = this.start.node instanceof Text_ ? texts.indexOf(this.start.node) : texts.indexOf((this.start.node as Element_).texts()[0]);
        return texts.slice(from, to + 1).map((text, at) => text.data.slice(at === 0 && this.start.node instanceof Text_ ? this.start.offset : 0, at === to - from ? this.end.offset : undefined)).join('|');
    }
}

const highlights = new Map<string, { ranges: Range_[] }>();
const observers = new Set<() => void>();
const page = { list: new Element_('DIV'), scrolls: [] as number[], ink: '', paper: '', rows: new Map<string, Element_>() };

export const view = {
    /** Draws a message as React does: new elements, and the observers are told. */
    draw(id: string, ...answer: Tree[]) { const root = new Element_('DIV').add(...answer), old = page.rows.get(id); root.parentNode = page.list; page.rows.set(id, root);
        if (old) page.list.children[page.list.children.indexOf(old)] = root; else page.list.children.push(root); for (const go of observers) go(); },
    /** The answers of a chat as they are now: a row that has gone is taken away. */
    rows(now: { id: string; text: string }[]) {
        for (const [id, root] of page.rows) if (!now.some(row => row.id === id)) { page.rows.delete(id); page.list.children.splice(page.list.children.indexOf(root), 1); }
        for (const { id, text } of now) if (page.rows.get(id)?.texts().map(part => part.data).join('') !== text) view.draw(id, ['p', text]);
        page.list.children = now.map(row => page.rows.get(row.id)!);
        for (const go of observers) go();
    },
    /** The row is drawn under another id. */
    rename(from: string, to: string, ...answer: Tree[]) { const old = page.rows.get(from)!; page.rows.delete(from); page.rows.set(to, old); view.draw(to, ...answer); },
    clear() { page.list = Object.assign(new Element_('DIV'), { overflow: 'auto', scrollHeight: 10_000, clientHeight: 1000 }); page.scrolls = []; page.rows.clear(); view.theme('rgb(200, 200, 200)', 'rgb(0, 0, 0)'); },
    theme(ink: string, paper: string) { Object.assign(page, { ink, paper }); },
    /** The marked word, and the dim text; `|` is where one text ends. A mark on a part that is no longer on the page is not seen. */
    get word() { return shown(name => name === 'speech-word'); },
    get rest() { return shown(name => name.startsWith('speech-rest')); },
    /** The colours of the dim text. */
    get dims() { return [...highlights.keys()].filter(name => name.startsWith('speech-rest')).map(name => name.slice(12)).sort(); },
    get scrolls() { return page.scrolls; },
    user(type: string, event: object = {}) { page.list.listeners.get(type)?.({ type, target: page.list, ...event }); },
    get watched() { return observers.size; },
};
const shown = (is: (name: string) => boolean) => {
    const texts = page.list.texts(), ranges = [...highlights].filter(([name]) => is(name)).flatMap(([, { ranges }]) => ranges).filter(range => texts.includes(range.end.node));
    return ranges.length ? ranges.sort((a, b) => texts.indexOf(a.end.node) - texts.indexOf(b.end.node)).join('|') : null;
};

view.clear();
Object.assign(globalThis, {
    NodeFilter: { SHOW_TEXT: 4 }, CSS: { escape: (id: string) => id, highlights }, Highlight: class { ranges: Range_[]; constructor(...ranges: Range_[]) { this.ranges = ranges; } },
    MutationObserver: class { constructor(private go: () => void) {} observe() { observers.add(this.go); } disconnect() { observers.delete(this.go); } },
    getComputedStyle: (element: Element_) => element.style, matchMedia: () => ({ matches: false }),
    document: { body: {}, documentElement: new Element_('HTML'), head: { appendChild() {} }, getElementById: () => null, createElement: () => ({}), createRange: () => new Range_(),
        createTreeWalker: (root: Element_) => { const texts = root.texts(); let at = 0; return { nextNode: () => texts[at++] ?? null }; },
        querySelector: (path: string) => page.rows.get(/msg-turn-([^"]+)/.exec(path)![1]) ?? null },
});
