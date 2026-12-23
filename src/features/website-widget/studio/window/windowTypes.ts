export type WindowNavMode = 'chat-only' | 'multi-page';
export type WindowMenuPageId = 'home' | 'chat' | 'faq' | 'form' | 'about';
export type WindowSubTabId = 'layout' | 'nav' | 'home' | 'chat' | 'faq' | 'form' | 'about';
export type WindowHandoffPlacement = 'header' | 'composer' | 'on-request';
export type WindowOfflineAction = 'form' | 'message';
export type WindowVoicePlacement = 'header' | 'composer';
export type WindowVoiceMode = 'browser' | 'live';
export type WindowShortcutAction = 'chat' | 'faq' | 'form' | 'url';

export interface WindowMenuItem {
    id: WindowMenuPageId;
    label: string;
    enabled: boolean;
}

export interface WindowShortcutItem {
    id: string;
    label: string;
    action: WindowShortcutAction;
    value: string;
}

export interface WindowHighlightItem {
    id: string;
    title: string;
    desc: string;
}

export interface WindowRichConfig {
    navMode: WindowNavMode;
    showPoweredBy: boolean;
    menuItems: WindowMenuItem[];
    home: {
        heroTitle: string;
        heroSubtitle: string;
        heroBg: 'solid' | 'gradient';
        showDynamicGreeting: boolean;
        showMagicInput: boolean;
        showLatestFaqs: boolean;
        showHighlights: boolean;
        showContact: boolean;
        showRating: boolean;
        shortcuts: WindowShortcutItem[];
    };
    chat: {
        showTimestamps: boolean;
        showReactions: boolean;
        showSpeaker: boolean;
        showSearch: boolean;
        showExport: boolean;
        cards: {
            leadForm: boolean;
            offer: boolean;
            booking: boolean;
            product: boolean;
            poll: boolean;
            quickReplies: boolean;
        };
        handoffPlacement: WindowHandoffPlacement;
        handoffWaitText: string;
        offlineAction: WindowOfflineAction;
        voicePlacement: WindowVoicePlacement;
        voiceMode: WindowVoiceMode;
        voiceCaption: string;
    };
    faq: {
        title: string;
        description: string;
        showSearch: boolean;
        showChatCta: boolean;
        ctaText: string;
    };
    form: {
        title: string;
        subtitle: string;
        submitLabel: string;
        thankYouTitle: string;
        thankYouMessage: string;
    };
    about: {
        tagline: string;
        description: string;
        email: string;
        phone: string;
        website: string;
        address: string;
        highlights: WindowHighlightItem[];
    };
}

export const DEFAULT_WINDOW_RICH: WindowRichConfig = {
    navMode: 'multi-page',
    showPoweredBy: true,
    menuItems: [
        { id: 'home', label: 'Home', enabled: true },
        { id: 'chat', label: 'Chat', enabled: true },
        { id: 'faq', label: 'FAQ', enabled: true },
        { id: 'form', label: 'Form', enabled: true },
        { id: 'about', label: 'About', enabled: false },
    ],
    home: {
        heroTitle: 'Hi there',
        heroSubtitle: 'Ask us anything or browse quick help below.',
        heroBg: 'solid',
        showDynamicGreeting: true,
        showMagicInput: true,
        showLatestFaqs: true,
        showHighlights: true,
        showContact: false,
        showRating: false,
        shortcuts: [
            { id: 'sc-pricing', label: 'Pricing & plans', action: 'chat', value: 'Tell me about pricing' },
            { id: 'sc-help', label: 'Browse FAQs', action: 'faq', value: '' },
            { id: 'sc-contact', label: 'Contact team', action: 'form', value: '' },
        ],
    },
    chat: {
        showTimestamps: true,
        showReactions: true,
        showSpeaker: true,
        showSearch: true,
        showExport: true,
        cards: {
            leadForm: true,
            offer: false,
            booking: false,
            product: false,
            poll: false,
            quickReplies: true,
        },
        handoffPlacement: 'on-request',
        handoffWaitText: 'Connecting you with a teammate…',
        offlineAction: 'form',
        voicePlacement: 'header',
        voiceMode: 'browser',
        voiceCaption: 'Live captions enabled during calls.',
    },
    faq: {
        title: 'Help Center',
        description: 'Quick answers to common questions.',
        showSearch: true,
        showChatCta: true,
        ctaText: 'Still need help? Start a chat',
    },
    form: {
        title: 'Send us a message',
        subtitle: 'Leave your details and our team will follow up.',
        submitLabel: 'Send message',
        thankYouTitle: 'Thanks! We got it.',
        thankYouMessage: 'Our team will reach out shortly.',
    },
    about: {
        tagline: 'Here to help whenever you need us.',
        description: 'Share a short overview of your company, mission, or support hours.',
        email: 'support@example.com',
        phone: '',
        website: 'https://example.com',
        address: '',
        highlights: [
            { id: 'hl-fast', title: 'Fast replies', desc: 'Instant AI help with human backup.' },
            { id: 'hl-secure', title: 'Private by design', desc: 'Runs on your own engine and data.' },
        ],
    },
};

export function mergeWindowRich(raw: Partial<WindowRichConfig> | undefined): WindowRichConfig {
    const base = structuredClone(DEFAULT_WINDOW_RICH);
    if (!raw || typeof raw !== 'object') return base;
    return {
        navMode: raw.navMode === 'chat-only' ? 'chat-only' : 'multi-page',
        showPoweredBy: typeof raw.showPoweredBy === 'boolean' ? raw.showPoweredBy : base.showPoweredBy,
        menuItems: Array.isArray(raw.menuItems) && raw.menuItems.length > 0 ? raw.menuItems : base.menuItems,
        home: {
            ...base.home,
            ...(raw.home ?? {}),
            shortcuts: Array.isArray(raw.home?.shortcuts) ? raw.home.shortcuts : base.home.shortcuts,
        },
        chat: {
            ...base.chat,
            ...(raw.chat ?? {}),
            cards: { ...base.chat.cards, ...(raw.chat?.cards ?? {}) },
        },
        faq: { ...base.faq, ...(raw.faq ?? {}) },
        form: { ...base.form, ...(raw.form ?? {}) },
        about: {
            ...base.about,
            ...(raw.about ?? {}),
            highlights: Array.isArray(raw.about?.highlights) ? raw.about.highlights : base.about.highlights,
        },
    };
}
