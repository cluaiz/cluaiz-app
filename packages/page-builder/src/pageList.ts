import type { BuilderPage, PageBlock } from './types';

/** The page a link leads to. A link names a page by its id, or by its kind ("chat"). */
export const linkedPage = (pages: readonly BuilderPage[], target: string): BuilderPage | undefined =>
    pages.find(page => page.id === target || page.kind === target);

/** The cards of a shortcuts block lead to these pages */
const SHORTCUT_TARGETS = ['about', 'chat', 'contact'];
const targetsOf = (blocks: readonly PageBlock[]): string[] => blocks.flatMap(block => [
    ...(block.kind === 'shortcuts' ? SHORTCUT_TARGETS : []),
    ...(block.action?.type === 'page' && block.action.value ? [block.action.value] : []),
    ...targetsOf(block.children ?? []),
]);

/** Takes a page out. `brokenLinks`: links on the other pages that lead nowhere without it. They stay as they are, so they work again when the page comes back. */
export function removePage(pages: readonly BuilderPage[], id: string): { pages: BuilderPage[]; index: number; brokenLinks: number } {
    const left = pages.filter(page => page.id !== id);
    const targets = left.flatMap(page => targetsOf(page.blocks ?? []));
    return { pages: left, index: pages.findIndex(page => page.id === id), brokenLinks: targets.filter(target => linkedPage(pages, target)?.id === id && !linkedPage(left, target)).length };
}

/** Puts a removed page back to its place, with everything that was in it */
export function putPageBack(pages: readonly BuilderPage[], page: BuilderPage, index: number): BuilderPage[] {
    if (pages.some(one => one.id === page.id)) return [...pages];
    const at = Math.max(0, Math.min(pages.length, index));
    return [...pages.slice(0, at), page, ...pages.slice(at)];
}

/** What is said after a page was removed */
export function removedText(page: Pick<BuilderPage, 'label'>, brokenLinks: number): string {
    const name = `“${page.label || 'Untitled'}” was removed.`;
    return brokenLinks ? `${name} ${brokenLinks === 1 ? 'One link led to it and does' : `${brokenLinks} links led to it and do`} nothing until you choose another page for ${brokenLinks === 1 ? 'it' : 'them'}.` : name;
}
