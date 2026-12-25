# `@cluaiz/page-builder`

Drag blocks into pages, edit them, and draw the same pages without the editor.

## What it is

`PageBuilder` is the whole editor: elements, inspector and layers on the left, the page as visitors see it in the middle, the pages below.
`PageBody` and `PageNav` draw the same page without tools, so a preview and the editor cannot look different. The host keeps the pages; the
package keeps nothing and calls no server.

## How it works

```text
host: pages, content, cover, look
  -> PageBuilder  (undo, selection, drag and drop, inspector)
       -> PageBody -> PageCover, BlockCanvas -> BlockView
  <- onPages(update), onSize, onHideScrollbar
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { useState } from 'react';
import { PageBuilder, buildStarterPages, type PageContent, type PageCoverLook } from '@cluaiz/page-builder';

const content: PageContent = {
  name: 'Garden Shop', subtitle: 'Open today', placeholder: 'Ask us', tagline: 'Plants and tools', email: 'hello@example.com',
  website: 'example.com', shortcuts: [], highlights: [], faqs: [], attachments: false,
};
const cover: PageCoverLook = {
  hero: { id: 'hero', kind: 'hero', enabled: true, title: 'Hi there' }, style: 'brand', logoAlign: 'center', curvePct: -40, banners: [],
  autoSlide: false, intervalSec: 6, transitionMs: 1200, effect: 'fade', indicatorPos: 'auto', indicatorStyle: 'dots',
};

export function Pages() {
  const [pages, setPages] = useState(buildStarterPages);
  const [size, setSize] = useState({ widthPx: 380, heightPx: 540 });
  const [hide, setHide] = useState(true);
  return (
    <div style={{ display: 'flex', height: 720 }}>
      <PageBuilder pages={pages} onPages={setPages} content={content} cover={cover} chat={{ greeting: 'Hi!' }}
        size={size} onSize={setSize} hideScrollbar={hide} onHideScrollbar={setHide} />
    </div>
  );
}
```

## Files

| File | Job |
|---|---|
| `types.ts` | the saved format: pages and blocks |
| `host.ts` | what the host gives: content, cover, chat |
| `PageBuilder.tsx`, `BuilderBar.tsx`, `PagesBar.tsx` | the editor, the bar over it, the strip of pages |
| `pageList.ts`, `useRoom.ts` | taking a page out and putting it back, links to it; the room the editor has |
| `ElementInspector.tsx`, `NavigatorTree.tsx` | the settings of one block; the blocks as a tree |
| `PageBody.tsx`, `PageCover.tsx`, `BannerSlides.tsx`, `cover.ts` | a page, its cover, the slides and the curve |
| `BlockCanvas.tsx`, `BlockView.tsx`, `blockStyle.ts` | blocks in blocks with the drop places; one block; its own style |
| `blockTree.ts` | find, change, put in, move, copy and remove, without changing the old tree |
| `elementCatalog.ts`, `starterPages.ts`, `pageIcon.tsx` | what can be added, first pages, page icons |
| `assets.tsx` | pictures: from a saved path to an address, and storing a new one |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Keys and values of `types.ts` are never renamed | Hosts have them in saved files |
| A removed page can be put back: Undo in the message, or in the bar | Asking before each removal slows down every one. Links to the page are kept, do nothing for a visitor, and the message says how many there are; after Undo they work again |
| Starter pages, from the Reset menu, take the place of all pages at once, with Undo in the message and in the bar | A question before it would stop everybody; adding them beside the old pages would pass the most pages |
| Page icons are saved by name, and a name the picker's set does not have draws the page's own icon | Older files hold such names (`Home`), and the page would have no icon |
| Tools and page stand side by side only when both fit, else one at a time with tabs | At 1,024 px beside the App's sidebar they lay over each other |
| `onPages` gets a function, not the new list | Two changes in one moment both count |
| `content` and `cover` are separate from the pages | They are the host's facts and look, used on many pages. In a block they would be saved many times |
| Pictures go through `PageAssetsProvider` | A block keeps a short path; only the host knows where the file is. Without a provider the path is used as it is and a new picture is kept as a data address |
| The look of the site comes as CSS variables in `look` | Colours, radius (`--cw-win-r`, `--cw-card-r`, `--cw-ctrl-r`), side room (`--cw-sec-x`), border (`--cw-bw`), shadows and cover height; each has a default |
| Icons are imported from `lucide-react` | `@cluaiz/ui/icon/lucide` is a fixed list without several of these icons |

## Tested

`test/page_builder.test.tsx` (command in `test/README.md`): the tree, every element, template and starter page, what visitors do not get, pictures, the
cover, the most pages, a viewer, page icons, the rows of the Reset menu. Reset, Clear page and their Undo were also used in Chrome on 2026-12-26 and compared with the saved
file. When the builder moved here on 2026-12-25, the HTML of 39 states and the saved file were compared with
the version before: equal. Seven of eight pictures had no different pixel; the eighth differed only in a moving launcher.

## Pending

| What | Where |
|---|---|
| A click on the chat input block does not select it; it can be chosen in Layers | `BlockCanvas.tsx` |
| The buttons visitors see are plain `<button>`: they follow the look of the website, not of the App | `BlockView.tsx`, `PageNav.tsx`, `PageCover.tsx`, `BannerSlides.tsx` |
| A page in the component showcase | `packages/sdk-showcase` |
