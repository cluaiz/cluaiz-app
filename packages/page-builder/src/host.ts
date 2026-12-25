import type { ChatWindowProps } from '@cluaiz/ui/chat';
import type { PageBlock } from './types';

/** What blocks show that is not saved in the page: the host's own facts. */
export interface PageContent {
    /** The name on the cover and over the chat. */
    name: string;
    subtitle: string;
    /** The chat input's words when the block has none. */
    placeholder: string;
    tagline: string;
    email: string;
    website: string;
    logoUrl?: string;
    /** The picture while there is no logo. */
    logoFallback?: string;
    shortcuts: ReadonlyArray<{ id: string; label: string }>;
    highlights: ReadonlyArray<{ id: string; title: string; desc?: string }>;
    faqs: ReadonlyArray<{ id: string; question: string }>;
    attachments: boolean;
    /** The file kinds of the chat input, as in an `accept` attribute. */
    accept?: string;
}

export type CoverStyle = 'brand' | 'flat' | 'glass';
export type CoverAlign = 'left' | 'center' | 'right';
export type BannerIndicatorPos = 'auto' | 'top-left' | 'bottom';
export type BannerIndicatorStyle = 'dots' | 'line';
export type BannerEffect = 'fade' | 'slide' | 'zoom';

/** The cover over every page but the chat. */
export interface PageCoverLook {
    /** The words of the cover; its `subtitle` and `ctaLabel` also stand on the other pages. */
    hero: PageBlock;
    style: CoverStyle;
    logoAlign: CoverAlign;
    /** -100 (cut in) to 100 (round). */
    curvePct: number;
    banners: readonly string[];
    autoSlide: boolean;
    intervalSec: number;
    transitionMs: number;
    effect: BannerEffect;
    indicatorPos: BannerIndicatorPos;
    indicatorStyle: BannerIndicatorStyle;
}

/** The chat page of the preview. It answers with a sample line; it asks no model. */
export interface PageChat {
    greeting: string;
    /** Which parts the chat window shows. */
    parts?: Partial<Omit<ChatWindowProps, 'messages' | 'onSend' | 'placeholder'>>;
}
