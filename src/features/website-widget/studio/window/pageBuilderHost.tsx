import type { CSSProperties } from 'react';
import { PageBuilder, type PageChat, type PageContent, type PageCoverLook } from '@cluaiz/page-builder';
import type { WidgetStudioConfig } from '../types';
import { MAX_WIDGET_PAGES, buildWindowDesignVars, getHomeHeroBlock, resolveAttachmentAccept } from './windowTypes';

/** What the page builder's blocks show, from the widget's settings. */
export function pageContent(config: WidgetStudioConfig): PageContent {
    const { about, home, chat } = config.window.rich;
    return {
        name: config.identity.name,
        subtitle: config.identity.subtitle,
        placeholder: config.identity.placeholder,
        tagline: about.tagline,
        email: about.email,
        website: about.website,
        logoUrl: about.logoUrl,
        logoFallback: '/logo/logo.svg',
        shortcuts: home.shortcuts,
        highlights: about.highlights,
        faqs: config.content.faqs,
        attachments: config.window.allowAttachments,
        accept: resolveAttachmentAccept('custom', chat.attachmentCustomTypes),
    };
}

export function pageCover(config: WidgetStudioConfig): PageCoverLook {
    const { rich } = config.window;
    const { home } = rich;
    return {
        hero: getHomeHeroBlock(rich),
        style: rich.headerStyle || 'brand',
        logoAlign: rich.logoAlign || 'center',
        curvePct: rich.coverCurvePct ?? -40,
        banners: home.banners ?? [],
        autoSlide: home.bannerAutoSlide,
        intervalSec: home.bannerIntervalSec,
        transitionMs: home.bannerTransitionMs || 1200,
        effect: home.bannerEffect || 'fade',
        indicatorPos: home.bannerIndicatorPos || 'auto',
        indicatorStyle: home.bannerIndicatorStyle || 'dots',
    };
}

function pageChat(config: WidgetStudioConfig): PageChat {
    const { chat } = config.window.rich;
    return {
        greeting: config.identity.greeting,
        parts: {
            showScrollToBottom: chat.showScrollToBottom !== false,
            showAudioDeck: chat.showSpeaker,
            showSpeaker: chat.showSpeaker,
            showReactions: chat.showReactions,
            showTime: chat.showTimestamps,
            showThinking: Boolean(chat.showThinking),
            showTools: Boolean(chat.showTools),
            showSources: chat.showSources !== false,
        },
    };
}

/** Chat window > Pages: the page builder on the widget's settings. */
export function WidgetPageBuilder({ config, canEdit, onPatch }: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const { rich } = config.window;
    return (
        <PageBuilder
            pages={rich.pages}
            onPages={update => onPatch(c => { c.window.rich.pages = update(c.window.rich.pages); return c; })}
            content={pageContent(config)}
            cover={pageCover(config)}
            chat={pageChat(config)}
            size={config.window}
            onSize={size => onPatch(c => { Object.assign(c.window, size); return c; })}
            hideScrollbar={rich.hideScrollbar !== false}
            onHideScrollbar={hide => onPatch(c => { c.window.rich.hideScrollbar = hide; return c; })}
            look={buildWindowDesignVars(rich, rich.themeMode, rich.brandColor) as CSSProperties}
            accent={rich.brandColor || undefined}
            showNav={rich.navMode !== 'chat-only'}
            maxPages={MAX_WIDGET_PAGES}
            canEdit={canEdit}
        />
    );
}
