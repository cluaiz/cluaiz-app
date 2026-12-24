import type { WindowPageItem } from '../windowTypes';
import { createElementBlock } from './elementCatalog';

let sid = 1;
const spid = (p: string) => `sp-${p}-${sid++}`;

/**
 * Built-in lightweight starter widget with 4 polished pages:
 * Home (fixed), Chat (fixed), About (editable/removable), Contact (editable/removable).
 */
export function buildStarterPages(): WindowPageItem[] {
    return [
        {
            id: 'home',
            kind: 'home',
            label: 'Home',
            icon: 'home',
            iconName: 'Home',
            enabled: true,
            showCover: true,
            blocks: [
                {
                    ...createElementBlock('ask'),
                    id: spid('ask'),
                    subtitle: 'Ask anything about Cluaiz…',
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
                    title: 'ABOUT CLUAIZ',
                    subtitle: 'Models, voice, vision, memory & tools as one',
                },
                {
                    ...createElementBlock('heading'),
                    id: spid('h'),
                    title: 'Built under your control',
                    subtitle: 'One AI engine for your personal workspace and the apps you build.',
                },
                {
                    ...createElementBlock('text'),
                    id: spid('txt'),
                    title: 'Our mission',
                    body: 'Connect your models, tools, agents, and support workflows in one unified engine with full ownership of your data.',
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
