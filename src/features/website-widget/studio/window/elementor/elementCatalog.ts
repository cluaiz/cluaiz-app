import type { WindowBlock, WindowBlockKind, WindowFormField } from '../windowTypes';

export type ElementCategory = 'layout' | 'content' | 'interactive';

export interface ElementCatalogItem {
    kind: WindowBlockKind;
    category: ElementCategory;
    label: string;
    desc: string;
}

export const ELEMENT_CATEGORIES: Array<{ id: ElementCategory; label: string }> = [
    { id: 'layout', label: 'Layout (Drag inside!)' },
    { id: 'content', label: 'Content' },
    { id: 'interactive', label: 'Widget & SDK' },
];

export const ELEMENT_CATALOG: ElementCatalogItem[] = [
    { kind: 'container', category: 'layout', label: 'Container', desc: 'Flex row or column box' },
    { kind: 'columns', category: 'layout', label: '2 Columns', desc: 'Side-by-side split' },
    { kind: 'grid', category: 'layout', label: 'Grid', desc: '2×2 / multi-column grid' },
    { kind: 'divider', category: 'layout', label: 'Divider', desc: 'Clean horizontal line' },
    { kind: 'spacer', category: 'layout', label: 'Spacer', desc: 'Vertical breathing room' },

    { kind: 'heading', category: 'content', label: 'Heading', desc: 'Bold section headline' },
    { kind: 'text', category: 'content', label: 'Text block', desc: 'Paragraph or rich copy' },
    { kind: 'button', category: 'content', label: 'Button / CTA', desc: 'Action, link or webhook' },
    { kind: 'badge', category: 'content', label: 'Badge pill', desc: 'Status or promo tag' },
    { kind: 'banner', category: 'content', label: 'Notice card', desc: 'Highlight announcement' },
    { kind: 'image', category: 'content', label: 'Image', desc: 'Upload or link image' },
    { kind: 'video', category: 'content', label: 'Video / Demo', desc: 'YouTube or demo card' },

    { kind: 'hero', category: 'interactive', label: 'Hero cover', desc: 'Cover banner & logo' },
    { kind: 'ask', category: 'interactive', label: 'Chat Input', desc: 'Quick ask search bar' },
    { kind: 'sdk_form', category: 'interactive', label: 'Form', desc: 'Inputs, dropdown & date' },
    { kind: 'calendar', category: 'interactive', label: 'Calendar', desc: 'SDK date picker booking' },
    { kind: 'shortcuts', category: 'interactive', label: 'Quick cards', desc: 'Bento, Grid or List' },
    { kind: 'highlights', category: 'interactive', label: 'Highlights', desc: 'Feature bullets strip' },
    { kind: 'faqs', category: 'interactive', label: 'FAQ list', desc: 'Questions from Content' },
    { kind: 'rating', category: 'interactive', label: 'Rating', desc: '5-star feedback box' },
    { kind: 'contact', category: 'interactive', label: 'Contact info', desc: 'Email, phone & web' },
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
        case 'container':
            return {
                id,
                kind,
                enabled: true,
                title: 'Container',
                container: { direction: 'column', gapPx: 10, alignItems: 'stretch', justifyContent: 'start', wrap: false },
                style: { paddingPx: 12, radiusPx: 12, borderWidthPx: 1 },
                children: [],
            };
        case 'columns':
            return {
                id,
                kind,
                enabled: true,
                title: '2 Columns',
                container: { direction: 'row', columns: 2, gapPx: 10, alignItems: 'stretch', justifyContent: 'start' },
                children: [
                    { id: uid('col'), kind: 'container', enabled: true, title: 'Column 1', container: { direction: 'column', gapPx: 8 }, style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 }, children: [] },
                    { id: uid('col'), kind: 'container', enabled: true, title: 'Column 2', container: { direction: 'column', gapPx: 8 }, style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 }, children: [] },
                ],
            };
        case 'grid':
            return {
                id,
                kind,
                enabled: true,
                title: 'Grid',
                container: { direction: 'row', columns: 2, gapPx: 10, alignItems: 'stretch' },
                children: [
                    { id: uid('cell'), kind: 'container', enabled: true, title: 'Cell 1', container: { direction: 'column', gapPx: 6 }, style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 }, children: [] },
                    { id: uid('cell'), kind: 'container', enabled: true, title: 'Cell 2', container: { direction: 'column', gapPx: 6 }, style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 }, children: [] },
                ],
            };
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
    const match = url.trim().match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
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
        desc: 'Hero, chat input, Bento cards, highlights & FAQs',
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
        id: 'two-col-showcase',
        label: '2-Column Grid',
        desc: 'Two columns side-by-side + button & video',
        build: () => [
            { ...createElementBlock('heading'), title: 'Explore', subtitle: 'Drag anything into either column.' },
            {
                ...createElementBlock('columns'),
                children: [
                    {
                        id: uid('col'),
                        kind: 'container',
                        enabled: true,
                        title: 'Column 1',
                        container: { direction: 'column', gapPx: 8 },
                        style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 },
                        children: [createElementBlock('heading'), createElementBlock('text')],
                    },
                    {
                        id: uid('col'),
                        kind: 'container',
                        enabled: true,
                        title: 'Column 2',
                        container: { direction: 'column', gapPx: 8 },
                        style: { paddingPx: 10, radiusPx: 10, borderWidthPx: 1 },
                        children: [createElementBlock('badge'), createElementBlock('button')],
                    },
                ],
            },
            createElementBlock('video'),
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
        desc: 'Start empty and drag elements in',
        build: () => [],
    },
];
