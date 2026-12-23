import type { WindowBlock, WindowBlockKind, WindowFormField } from '../windowTypes';

export type ElementCategory = 'content' | 'interactive' | 'layout';

export interface ElementCatalogItem {
    kind: WindowBlockKind;
    category: ElementCategory;
    label: string;
    desc: string;
}

export const ELEMENT_CATEGORIES: Array<{ id: ElementCategory; label: string }> = [
    { id: 'content', label: 'Content' },
    { id: 'interactive', label: 'Forms & SDK' },
    { id: 'layout', label: 'Layout & Support' },
];

export const ELEMENT_CATALOG: ElementCatalogItem[] = [
    { kind: 'hero', category: 'content', label: 'Hero cover', desc: 'Cover banner, logo & greeting' },
    { kind: 'heading', category: 'content', label: 'Heading', desc: 'Bold section headline' },
    { kind: 'text', category: 'content', label: 'Text block', desc: 'Paragraph or rich copy' },
    { kind: 'banner', category: 'content', label: 'Announcement', desc: 'Highlight strip or notice' },
    { kind: 'badge', category: 'content', label: 'Badge pill', desc: 'Status or promo tag' },
    { kind: 'image', category: 'content', label: 'Image card', desc: 'Upload or link an image' },
    { kind: 'video', category: 'content', label: 'Video / Demo', desc: 'YouTube or demo preview' },

    { kind: 'button', category: 'interactive', label: 'Button / CTA', desc: 'Action, link or webhook' },
    { kind: 'ask', category: 'interactive', label: 'Quick ask bar', desc: 'Search & prompt chips' },
    { kind: 'sdk_form', category: 'interactive', label: 'Dynamic form', desc: 'Inputs, dropdown & calendar' },
    { kind: 'calendar', category: 'interactive', label: 'Date picker', desc: 'SDK calendar booking' },
    { kind: 'faqs', category: 'interactive', label: 'FAQ accordion', desc: 'Popular Q&A list' },
    { kind: 'rating', category: 'interactive', label: 'Rating card', desc: '5-star feedback box' },

    { kind: 'shortcuts', category: 'layout', label: 'Quick cards', desc: 'Bento, Grid or List' },
    { kind: 'highlights', category: 'layout', label: 'Highlights', desc: 'Feature bullets strip' },
    { kind: 'contact', category: 'layout', label: 'Contact info', desc: 'Email, phone & hours' },
    { kind: 'divider', category: 'layout', label: 'Divider', desc: 'Clean horizontal line' },
    { kind: 'spacer', category: 'layout', label: 'Spacer', desc: 'Vertical breathing room' },
];

export const DEFAULT_SDK_FORM_FIELDS: WindowFormField[] = [
    { id: 'f-name', kind: 'text', label: 'Full name', placeholder: 'Your name', required: true },
    { id: 'f-email', kind: 'email', label: 'Email', placeholder: 'you@company.com', required: true },
    { id: 'f-date', kind: 'date', label: 'Preferred date', placeholder: 'Pick a date' },
    { id: 'f-note', kind: 'textarea', label: 'How can we help?', placeholder: 'Tell us briefly...' },
];

let uidCounter = 1;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${uidCounter++}`;

export function createElementBlock(kind: WindowBlockKind): WindowBlock {
    const id = uid('blk');
    switch (kind) {
        case 'hero':
            return {
                id,
                kind,
                enabled: true,
                title: 'Hi there',
                subtitle: 'Ask us anything or browse quick help below.',
                ctaLabel: 'Start chat',
                showDynamicGreeting: true,
            };
        case 'heading':
            return { id, kind, enabled: true, title: 'Section heading', subtitle: 'Optional short tagline', style: { fontSizePx: 18 } };
        case 'text':
            return { id, kind, enabled: true, title: 'About this', body: 'Write clear, helpful copy for your visitors right here.' };
        case 'banner':
            return { id, kind, enabled: true, title: 'New announcement', subtitle: 'Share a launch, offer, or update with visitors.' };
        case 'badge':
            return { id, kind, enabled: true, title: 'NEW RELEASE', subtitle: 'Check what just shipped this week' };
        case 'image':
            return { id, kind, enabled: true, title: 'Featured preview', subtitle: 'Upload an image or paste a URL', mediaUrl: '' };
        case 'video':
            return {
                id,
                kind,
                enabled: true,
                title: 'Watch quick demo',
                subtitle: 'Paste a YouTube or demo link in Inspector',
                mediaUrl: '',
            };
        case 'button':
            return {
                id,
                kind,
                enabled: true,
                title: 'Get started',
                action: { type: 'chat', value: 'Help me get started', label: 'Get started', method: 'POST' },
            };
        case 'ask':
            return { id, kind, enabled: true, subtitle: 'Ask a question…' };
        case 'shortcuts':
            return { id, kind, enabled: true, title: 'Quick links', layout: 'bento' };
        case 'highlights':
            return { id, kind, enabled: true, title: 'Why us' };
        case 'faqs':
            return { id, kind, enabled: true, title: 'Popular questions' };
        case 'contact':
            return { id, kind, enabled: true, title: 'Contact support' };
        case 'rating':
            return { id, kind, enabled: true, title: 'Rate your experience' };
        case 'calendar':
            return {
                id,
                kind,
                enabled: true,
                title: 'Book a quick call',
                subtitle: 'Pick a date that works for you.',
                ctaLabel: 'Confirm date',
                action: { type: 'chat', value: 'I want to book a call', label: 'Confirm date' },
            };
        case 'sdk_form':
            return {
                id,
                kind,
                enabled: true,
                title: 'Request a callback',
                subtitle: 'Fill the details below and our team will reach out.',
                ctaLabel: 'Submit request',
                fields: structuredClone(DEFAULT_SDK_FORM_FIELDS),
                action: { type: 'webhook', value: '', method: 'POST', label: 'Submit request' },
            };
        case 'divider':
            return { id, kind, enabled: true, style: { marginTopPx: 8, marginBottomPx: 8 } };
        case 'spacer':
            return { id, kind, enabled: true, heightPx: 20 };
    }
}

export function extractYouTubeId(url?: string): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    const match = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
    return match?.[1] ?? null;
}

export interface PageTemplate {
    id: string;
    label: string;
    desc: string;
    build: () => WindowBlock[];
}

export const PAGE_TEMPLATES: PageTemplate[] = [
    {
        id: 'support-home',
        label: 'Support Home',
        desc: 'Hero, ask bar, Bento cards, highlights & FAQs',
        build: () => [
            createElementBlock('hero'),
            createElementBlock('ask'),
            createElementBlock('shortcuts'),
            createElementBlock('highlights'),
            createElementBlock('faqs'),
        ],
    },
    {
        id: 'booking-calendar',
        label: 'Booking + Calendar',
        desc: 'Schedule a demo with real SDK Calendar & form',
        build: () => [
            { ...createElementBlock('heading'), title: 'Book a live demo', subtitle: 'Pick a day and share your details.' },
            createElementBlock('calendar'),
            {
                ...createElementBlock('sdk_form'),
                title: 'Your contact details',
                subtitle: '',
                fields: [
                    { id: uid('f'), kind: 'text', label: 'Name', placeholder: 'Your name', required: true },
                    { id: uid('f'), kind: 'email', label: 'Work email', placeholder: 'you@company.com', required: true },
                ],
            },
        ],
    },
    {
        id: 'product-demo',
        label: 'Video & Demo',
        desc: 'YouTube demo card, highlights & CTA button',
        build: () => [
            createElementBlock('badge'),
            { ...createElementBlock('heading'), title: 'See Cluaiz in action', subtitle: 'Two-minute walkthrough + quick Q&A.' },
            createElementBlock('video'),
            createElementBlock('highlights'),
            createElementBlock('button'),
        ],
    },
    {
        id: 'lead-capture',
        label: 'Lead Capture',
        desc: 'Custom form with dropdown, date & webhook action',
        build: () => [
            { ...createElementBlock('banner'), title: 'Talk to our team', subtitle: 'Fast response during business hours.' },
            createElementBlock('sdk_form'),
            createElementBlock('rating'),
        ],
    },
    {
        id: 'blank',
        label: 'Blank Canvas',
        desc: 'Start fresh and drop any elements',
        build: () => [],
    },
];
