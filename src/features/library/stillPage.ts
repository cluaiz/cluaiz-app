/** A page as it stands, for a card: its own look, and nothing in it that can run, load, open or be used.
 *
 *  Its HTML is read with DOMParser, which runs and loads nothing. Only the elements and attributes named here stay. The text that comes
 *  out is read once more the same way, and if that finds anything else the page is not drawn at all: a card then shows its words.
 *  It belongs in a frame with an empty `sandbox`; its own rule there (`default-src 'none'`) stops what a style could still ask for. */

const HTML = 'html head title body style header footer main nav section article aside div span p h1 h2 h3 h4 h5 h6 ul ol li dl dt dd table thead tbody tfoot tr th td caption colgroup col a b strong i em u s small sub sup mark code pre kbd samp blockquote q cite abbr time hr br wbr img figure figcaption picture button input select option optgroup textarea label form fieldset legend details summary progress meter address';
const SVG = 'svg g path circle ellipse rect line polyline polygon text tspan defs lineargradient radialgradient stop clippath mask pattern symbol use';
const KNOWN = { 'http://www.w3.org/1999/xhtml': new Set(HTML.split(' ')), 'http://www.w3.org/2000/svg': new Set(SVG.split(' ')) } as Record<string, Set<string>>;
const ATTRIBUTE = /^(class|id|style|dir|lang|title|role|type|value|placeholder|checked|disabled|selected|open|hidden|colspan|rowspan|span|width|height|alt|rows|cols|min|max|data-[\w.-]+|aria-[\w-]+|xmlns|viewbox|preserveaspectratio|d|c[xy]|r|r[xy]|x|y|[xy][12]|d[xy]|points|fill|fill-[a-z]+|stroke|stroke-[a-z]+|transform|opacity|offset|stop-(color|opacity)|gradient(units|transform)|patternunits|clippathunits|text-anchor|dominant-baseline|font-[a-z]+|clip-path|clip-rule|mask|letter-spacing)$/;
const PICTURE = /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i;
const allowed = ({ name, value }: Attr, tag: string): boolean =>
    ATTRIBUTE.test(name.toLowerCase()) || (tag === 'img' && name === 'src' && PICTURE.test(value)) || (tag === 'use' && name === 'href' && value.startsWith('#'));

/** Bigger pages are shown by their words */
const LARGEST = 300_000;
const RULE = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";
/** Still: a page that moves would go on moving on every card */
const STILL = '*,*::before,*::after{animation:none!important;transition:none!important}html{overflow:hidden}img:not([src]){background:#8883}';

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

/** Takes out what is not named above; says how much that was. */
function clean(page: Document): number {
    let gone = 0;
    for (const part of [...page.querySelectorAll('*')]) {
        const tag = part.localName.toLowerCase();
        if (!KNOWN[part.namespaceURI ?? '']?.has(tag)) { part.remove(); gone++; continue; }
        for (const attribute of [...part.attributes]) if (!allowed(attribute, tag)) { part.removeAttributeNode(attribute); gone++; }
    }
    return gone;
}

export interface PageLook {
    title: string;
    /** Its headings and texts, as they follow each other */
    lines: string[];
    /** For `srcdoc` of a frame with `sandbox=""`; none when the page shows next to nothing without its scripts, is too big, or could not be made safe */
    still?: string;
}

export function pageLook(html: string): PageLook {
    const page = parse(html);
    clean(page);
    const title = page.title.trim(), said = new Set<string>();
    for (const part of page.body.querySelectorAll('h1,h2,h3,h4,p,li,td,button,label')) {
        const text = part.textContent!.replace(/\s+/g, ' ').trim().slice(0, 160);
        if (text) said.add(text);
        if (said.size === 12) break;
    }
    const look = { title, lines: [...said] };
    const drawn = page.body.textContent!.trim().length > 40 || page.body.querySelector('img[src],svg');
    if (!drawn || html.length > LARGEST) return look;
    const last = page.createElement('style');
    last.textContent = STILL;
    page.head.append(last);
    // The rule is first in the document, so it holds for everything after it
    const still = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${RULE}"><meta charset="utf-8">${page.documentElement.outerHTML}`;
    // Read again it must be the same: only the two lines put in here may be found
    return clean(parse(still)) === 2 ? { ...look, still } : look;
}
