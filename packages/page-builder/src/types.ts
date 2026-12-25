/**
 * The saved format: a page is a list of blocks, a block can hold blocks. Hosts keep these objects in their own file, so a
 * key or a value here is never renamed and never removed.
 */
export type PageBlockKind =
    | 'container'
    | 'columns'
    | 'grid'
    | 'hero'
    | 'heading'
    | 'text'
    | 'banner'
    | 'image'
    | 'video'
    | 'badge'
    | 'button'
    | 'ask'
    | 'shortcuts'
    | 'highlights'
    | 'faqs'
    | 'contact'
    | 'rating'
    | 'calendar'
    | 'sdk_form'
    | 'divider'
    | 'spacer';

export type BuilderPageKind = 'home' | 'chat' | 'faq' | 'form' | 'about' | 'updates' | 'custom';

export type BuilderPageIcon =
    | 'home'
    | 'message'
    | 'help'
    | 'form'
    | 'info'
    | 'news'
    | 'sparkles'
    | 'layers'
    | 'star'
    | 'rocket';

export interface PageContainer {
    direction?: 'row' | 'column';
    columns?: number;
    gapPx?: number;
    alignItems?: 'start' | 'center' | 'end' | 'stretch';
    justifyContent?: 'start' | 'center' | 'end' | 'between';
    wrap?: boolean;
}

export type BlockAlign = 'left' | 'center' | 'right';

export type BlockActionType = 'none' | 'chat' | 'page' | 'url' | 'webhook';

export type ShortcutsLayout = 'bento' | 'grid' | 'list';

export type PageFormFieldKind = 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'date' | 'checkbox';

export interface PageBlockStyle {
    align?: BlockAlign;
    bgColor?: string;
    textColor?: string;
    borderColor?: string;
    borderWidthPx?: number;
    radiusPx?: number;
    paddingPx?: number;
    marginTopPx?: number;
    marginBottomPx?: number;
    fontSizePx?: number;
    shadow?: 'none' | 'sm' | 'md' | 'lg';
}

export interface PageBlockAction {
    type: BlockActionType;
    value?: string;
    method?: 'POST' | 'GET';
    label?: string;
    openInNewTab?: boolean;
}

export interface PageFormField {
    id: string;
    kind: PageFormFieldKind;
    label: string;
    placeholder?: string;
    required?: boolean;
    options?: string[];
}

export interface PageBlock {
    id: string;
    kind: PageBlockKind;
    enabled: boolean;
    title?: string;
    subtitle?: string;
    body?: string;
    bgMode?: 'solid' | 'gradient' | 'image';
    imageUrl?: string;
    showVerified?: boolean;
    showDynamicGreeting?: boolean;
    ctaLabel?: string;
    mediaUrl?: string;
    layout?: ShortcutsLayout;
    fields?: PageFormField[];
    style?: PageBlockStyle;
    action?: PageBlockAction;
    customCss?: string;
    hideOnMobile?: boolean;
    heightPx?: number;
    container?: PageContainer;
    children?: PageBlock[];
}

export interface BuilderPage {
    id: string;
    kind: BuilderPageKind;
    label: string;
    icon: BuilderPageIcon;
    iconName?: string;
    enabled: boolean;
    showCover?: boolean;
    blocks?: PageBlock[];
}

/** Home and Chat are always there: they cannot be removed. */
export function isFixedPage(page: Pick<BuilderPage, 'kind'>): boolean {
    return page.kind === 'home' || page.kind === 'chat';
}
