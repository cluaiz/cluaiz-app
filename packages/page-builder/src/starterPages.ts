import type { BuilderPage } from './types';
import { createElementBlock } from './elementCatalog';

let sid = 1;
const spid = (p: string) => `sp-${p}-${sid++}`;

/**
 * Built-in lightweight starter set with 4 polished pages:
 * Home (fixed), Chat (fixed), About (editable/removable), Contact (editable/removable).
 */
export function buildStarterPages(): BuilderPage[] {
    return [
        {
            id: 'home',
            kind: 'home',
            label: 'Home',
            icon: 'home',
            iconName: 'House',
            enabled: true,
            showCover: true,
            blocks: [
                {
                    ...createElementBlock('ask'),
                    id: spid('ask'),
                    subtitle: 'Ask us anything…',
                },
                {
                    ...createElementBlock('shortcuts'),
                    id: spid('cards'),
                    title: 'Explore',
                    layout: 'bento',
                },
                {
                    ...createElementBlock('highlights'),
                    id: spid('hl'),
                    title: 'Why teams pick us',
                },
            ],
        },
        {
            id: 'chat',
            kind: 'chat',
            label: 'Chat',
            icon: 'message',
            iconName: 'MessageSquare',
            enabled: true,
        },
        {
            id: 'about',
            kind: 'custom',
            label: 'About',
            icon: 'info',
            iconName: 'Info',
            enabled: true,
            showCover: true,
            blocks: [
                {
                    ...createElementBlock('badge'),
                    id: spid('badge'),
                    title: 'ABOUT US',
                    subtitle: 'Who we are and what we do',
                },
                {
                    ...createElementBlock('heading'),
                    id: spid('h'),
                    title: 'Here to help you',
                    subtitle: 'A short line about what you offer.',
                },
                {
                    ...createElementBlock('text'),
                    id: spid('txt'),
                    title: 'Our mission',
                    body: 'Write what you do, for whom, and what your visitors can expect from you.',
                },
                {
                    ...createElementBlock('highlights'),
                    id: spid('ahl'),
                    title: 'What makes us different',
                },
                {
                    ...createElementBlock('button'),
                    id: spid('cta'),
                    title: 'Chat with our assistant',
                    action: { type: 'page', value: 'chat', label: 'Chat with our assistant' },
                },
            ],
        },
        {
            id: 'contact',
            kind: 'custom',
            label: 'Contact',
            icon: 'form',
            iconName: 'Mail',
            enabled: true,
            showCover: true,
            blocks: [
                {
                    ...createElementBlock('heading'),
                    id: spid('ch'),
                    title: 'Get in touch',
                    subtitle: 'Send a note and our team will reply shortly.',
                },
                {
                    ...createElementBlock('contact'),
                    id: spid('cc'),
                    title: 'Direct channels',
                },
                {
                    ...createElementBlock('sdk_form'),
                    id: spid('cf'),
                    title: 'Send us a message',
                    subtitle: '',
                    ctaLabel: 'Send message',
                    fields: [
                        { id: 'f-name', kind: 'text', label: 'Full name', placeholder: 'Your name', required: true },
                        { id: 'f-email', kind: 'email', label: 'Email address', placeholder: 'you@company.com', required: true },
                        { id: 'f-msg', kind: 'textarea', label: 'Message', placeholder: 'How can we help?' },
                    ],
                    action: { type: 'chat', value: 'Hi team, I left a contact message.', label: 'Send message' },
                },
            ],
        },
    ];
}
