import type { ChatSamplingSettings } from '@cluaiz/ui/chat';
import { DEFAULT_WINDOW_RICH, mergeWindowRich, type WindowRichConfig } from './window/windowTypes';
import { DEFAULT_WIDGET_AI_POLICY, mergeWidgetAiPolicy, type WidgetAiPolicy } from './aiPolicy';

export type { WidgetAiPolicy };
export { DEFAULT_WIDGET_AI_POLICY, mergeWidgetAiPolicy };

export type LauncherShape = 'circle' | 'rounded' | 'square' | 'pill';
export type LauncherSize = 'sm' | 'md' | 'lg';
export type LauncherIdleAnimation = 'none' | 'ripple' | 'pulse' | 'float' | 'glow' | 'bounce' | 'swing' | 'beat';
export type LauncherEntranceAnimation = 'none' | 'popup' | 'slide' | 'fade' | 'zoom' | 'elastic';
export type LauncherHoverEffect = 'none' | 'magnetic' | 'scale' | 'bounce' | 'tilt' | 'glow';
export type LauncherClickEffect = 'none' | 'ripple' | 'pop' | 'shake' | 'flip';
export type LauncherBadgeTone = 'danger' | 'success' | 'warning' | 'info' | 'accent';
export type LauncherIconAnimationMode = 'off' | 'hover' | 'loop' | 'click';
export type LauncherTriggerMode = 'ai' | 'fixed';
export type LauncherTriggerSituation = 'time' | 'scroll' | 'idle' | 'exit' | 'return' | 'intent';
export type LauncherAiEagerness = 'silent' | 'medium' | 'progressive';
export type LauncherExitSensitivity = 'strict' | 'normal' | 'gentle';
export type LauncherSoundPreset =
    | 'none'
    | 'chime'
    | 'ripple'
    | 'pop'
    | 'bell'
    | 'pulse'
    | 'sparkle'
    | 'note'
    | 'whisper';
export type LauncherMessageSource = 'ai' | 'custom';
export type LauncherTriggerMessagePick = 'top' | 'rotate';
export type LauncherTriggerMessages = Record<LauncherTriggerSituation, string[]>;
export type LauncherIconId =
    | 'message-square'
    | 'message-circle'
    | 'bot'
    | 'sparkles'
    | 'headphones'
    | 'help-circle';
export type WindowTheme = 'auto' | 'light' | 'dark';
export type WindowAccentMode = 'theme' | 'custom';
export type WindowSize = 'compact' | 'standard' | 'tall';
export type WindowHeaderStyle = 'solid' | 'minimal' | 'glass';
export type WindowStartView = 'home' | 'chat';
export type WindowLayout = 'floating' | 'sidepanel';
export type WindowDockSide = 'left' | 'right';
export type WindowElevation = 'flat' | 'subtle' | 'elevated';
export type WidgetMode = 'ai-and-human' | 'ai-only' | 'human-only';
export type WidgetAiTone = 'friendly' | 'professional' | 'concise' | 'sales' | 'custom';
export type WidgetAiLanguage = 'auto' | 'en' | 'hi' | 'hinglish';
export type WidgetThinkingEffort = 'off' | 'auto' | 'low' | 'medium' | 'high' | number;

export interface WidgetAiBehaviorSettings extends ChatSamplingSettings {
    tone: WidgetAiTone;
    language: WidgetAiLanguage;
    stayOnTopic: boolean;
    noGuessing: boolean;
    thinkingEffort: WidgetThinkingEffort;
    budgetMessage: string;
    policy: WidgetAiPolicy;
}

export const DEFAULT_WIDGET_AI_SETTINGS: WidgetAiBehaviorSettings = {
    tone: 'friendly',
    language: 'auto',
    stayOnTopic: true,
    noGuessing: true,
    systemPrompt: '',
    thinkingEffort: 'auto',
    budgetMessage: '',
    policy: { ...DEFAULT_WIDGET_AI_POLICY },
};

export type LeadFieldKey = 'name' | 'email' | 'phone' | 'company';

export interface FaqItem {
    id: string;
    question: string;
    answer: string;
}

export interface SavedReply {
    id: string;
    title: string;
    body: string;
    updatedAt: string;
}

export interface WidgetStudioConfig {
    status: 'active' | 'paused';
    identity: {
        name: string;
        subtitle: string;
        greeting: string;
        placeholder: string;
        offlineMessage: string;
    };
    launcher: {
        shape: LauncherShape;
        size: LauncherSize;
        sizePx: number;
        icon: LauncherIconId;
        iconScale: number;
        animatedIcon: boolean;
        iconAnimationMode: LauncherIconAnimationMode;
        label: string;
        showTeaser: boolean;
        triggerMode: LauncherTriggerMode;
        triggerSituation: LauncherTriggerSituation;
        triggerBehaviors: LauncherTriggerSituation[];
        scrollTriggerCount: number;
        returnVisitCount: number;
        intentDwellSecs: number;
        aiEagerness: LauncherAiEagerness;
        messageSource: LauncherMessageSource;
        triggerMessagePick: LauncherTriggerMessagePick;
        triggerMessages: LauncherTriggerMessages;
        notificationSound: LauncherSoundPreset;
        teaserMessage: string;
        teaserDelaySecs: number;
        scrollDepthPct: number;
        idleTriggerSecs: number;
        exitSensitivity: LauncherExitSensitivity;
        teaserDurationSecs: number;
        teaserCooldownSecs: number;
        notificationBudget: number;
        showUnreadBadge: boolean;
        badgeColor: LauncherBadgeTone;
        badgeCount: number;
        idleAnimation: LauncherIdleAnimation;
        entranceAnimation: LauncherEntranceAnimation;
        entranceDelaySecs: number;
        loopDelaySecs: number;
        hoverEffect: LauncherHoverEffect;
        magneticStrength: number;
        clickEffect: LauncherClickEffect;
        motionSpeed: number;
        motionIntensity: number;
        horizontal: 'left' | 'right';
        vertical: 'top' | 'bottom';
        offsetX: number;
        offsetY: number;
    };
    window: {
        layout: WindowLayout;
        dockSide: WindowDockSide;
        widthPx: number;
        heightPx: number;
        radiusPx: number;
        elevation: WindowElevation;
        theme: WindowTheme;
        accentMode: WindowAccentMode;
        customAccent: string;
        headerStyle: WindowHeaderStyle;
        size: WindowSize;
        startView: WindowStartView;
        showHomePage: boolean;
        showFaqPage: boolean;
        showFormPage: boolean;
        allowAttachments: boolean;
        allowHumanHandoff: boolean;
        allowVoiceCall: boolean;
        rich: WindowRichConfig;
    };
    content: {
        quickReplies: string[];
        faqs: FaqItem[];
        leadFields: LeadFieldKey[];
    };
    behavior: {
        mode: WidgetMode;
        handoffTimeoutSecs: number;
        aiReturnHours: number;
        allowedOrigins: string[];
        ai: WidgetAiBehaviorSettings;
    };
}

export const DEFAULT_STUDIO_CONFIG: WidgetStudioConfig = {
    status: 'active',
    identity: {
        name: 'Support Assistant',
        subtitle: 'Replies in a few seconds',
        greeting: 'Hi! Ask anything about our product, pricing, or setup.',
        placeholder: 'Write a message…',
        offlineMessage: 'Our team is away right now. Leave your email and we will follow up.',
    },
    launcher: {
        shape: 'circle',
        size: 'md',
        sizePx: 56,
        icon: 'message-square',
        iconScale: 1,
        animatedIcon: true,
        iconAnimationMode: 'hover',
        label: 'Chat with us',
        showTeaser: true,
        triggerMode: 'ai',
        triggerSituation: 'time',
        triggerBehaviors: ['time', 'scroll', 'exit', 'intent'],
        scrollTriggerCount: 1,
        returnVisitCount: 2,
        intentDwellSecs: 12,
        aiEagerness: 'medium',
        messageSource: 'ai',
        triggerMessagePick: 'top',
        triggerMessages: {
            time: ['Hi! Still browsing? Ask me anything.'],
            scroll: ['Want a quick summary of what you are reading?'],
            idle: ['Need help finding what you are looking for?'],
            exit: ['Before you go, want a quick answer from us?'],
            return: ['Welcome back! Ready to pick up where you left off?'],
            intent: ['Questions about pricing or setup? Ask me.'],
        },
        notificationSound: 'pulse',
        teaserMessage: 'Hi! Need help choosing the right plan?',
        teaserDelaySecs: 15,
        scrollDepthPct: 50,
        idleTriggerSecs: 30,
        exitSensitivity: 'normal',
        teaserDurationSecs: 8,
        teaserCooldownSecs: 45,
        notificationBudget: 2,
        showUnreadBadge: true,
        badgeColor: 'danger',
        badgeCount: 0,
        idleAnimation: 'pulse',
        entranceAnimation: 'popup',
        entranceDelaySecs: 0.5,
        loopDelaySecs: 4,
        hoverEffect: 'magnetic',
        magneticStrength: 0.25,
        clickEffect: 'ripple',
        motionSpeed: 1,
        motionIntensity: 1,
        horizontal: 'right',
        vertical: 'bottom',
        offsetX: 20,
        offsetY: 20,
    },
    window: {
        layout: 'floating',
        dockSide: 'right',
        widthPx: 380,
        heightPx: 520,
        radiusPx: 16,
        elevation: 'elevated',
        theme: 'auto',
        accentMode: 'theme',
        customAccent: '#2563EB',
        headerStyle: 'solid',
        size: 'standard',
        startView: 'home',
        showHomePage: true,
        showFaqPage: true,
        showFormPage: true,
        allowAttachments: true,
        allowHumanHandoff: true,
        allowVoiceCall: false,
        rich: structuredClone(DEFAULT_WINDOW_RICH),
    },
    content: {
        quickReplies: ['Pricing details', 'How does setup work?', 'Talk to a human'],
        faqs: [
            {
                id: 'faq-setup',
                question: 'How do I add this widget to my website?',
                answer: 'Paste the generated script tag before the closing body tag of your website.',
            },
            {
                id: 'faq-handoff',
                question: 'Can a person take over from AI?',
                answer: 'Yes. Click Talk to a human to bring your team into the chat.',
            },
        ],
        leadFields: ['name', 'email', 'company'],
    },
    behavior: {
        mode: 'ai-and-human',
        handoffTimeoutSecs: 60,
        aiReturnHours: 24,
        allowedOrigins: [],
        ai: { ...DEFAULT_WIDGET_AI_SETTINGS },
    },
};

export const LEAD_FIELD_OPTIONS: Array<{ key: LeadFieldKey; label: string; placeholder: string; required?: boolean }> = [
    { key: 'name', label: 'Full name', placeholder: 'Your name', required: true },
    { key: 'email', label: 'Email address', placeholder: 'you@company.com', required: true },
    { key: 'phone', label: 'Phone number', placeholder: '+91 98765 43210' },
    { key: 'company', label: 'Company', placeholder: 'Company name' },
];

export { CRM_STAGES, type LeadStageId } from './stages';

export const ACCENT_SWATCHES = [
    '#2563EB',
    '#4F46E5',
    '#0D9488',
    '#16A34A',
    '#D97706',
    '#DC2626',
    '#111827',
] as const;

export function mergeStudioConfig(raw: unknown): WidgetStudioConfig {
    const base = structuredClone(DEFAULT_STUDIO_CONFIG);
    if (!raw || typeof raw !== 'object') return base;
    const obj = raw as Partial<WidgetStudioConfig>;
    return {
        status: obj.status === 'paused' ? 'paused' : base.status,
        identity: { ...base.identity, ...(obj.identity ?? {}) },
        launcher: {
            ...base.launcher,
            ...(obj.launcher ?? {}),
            triggerMessages: {
                ...base.launcher.triggerMessages,
                ...(obj.launcher?.triggerMessages ?? {}),
            },
        },
        window: {
            ...base.window,
            ...(obj.window ?? {}),
            layout: (obj.window?.layout as string) === 'footer' ? 'sidepanel' : (obj.window?.layout ?? base.window.layout),
            rich: mergeWindowRich(obj.window?.rich),
        },
        content: {
            quickReplies: Array.isArray(obj.content?.quickReplies)
                ? obj.content.quickReplies.filter((item): item is string => typeof item === 'string')
                : base.content.quickReplies,
            faqs: Array.isArray(obj.content?.faqs)
                ? obj.content.faqs.filter((f): f is FaqItem => !!f && typeof f.id === 'string' && typeof f.question === 'string' && typeof f.answer === 'string')
                : base.content.faqs,
            leadFields: Array.isArray(obj.content?.leadFields)
                ? obj.content.leadFields.filter((k): k is LeadFieldKey => k === 'name' || k === 'email' || k === 'phone' || k === 'company')
                : base.content.leadFields,
        },
        behavior: {
            ...base.behavior,
            ...(obj.behavior ?? {}),
            allowedOrigins: Array.isArray(obj.behavior?.allowedOrigins)
                ? obj.behavior.allowedOrigins.filter((item): item is string => typeof item === 'string')
                : base.behavior.allowedOrigins,
            ai: {
                ...DEFAULT_WIDGET_AI_SETTINGS,
                ...(obj.behavior?.ai ?? {}),
                policy: mergeWidgetAiPolicy(obj.behavior?.ai?.policy),
            },
        },
    };
}

export function normalizeScriptUrl(input: string): URL | undefined {
    try {
        const url = new URL(input.trim());
        const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if ((!local && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash || !url.pathname.endsWith('.js')) {
            return undefined;
        }
        return url;
    } catch {
        return undefined;
    }
}

export function normalizeOrigin(input: string): string | null {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
        return parsed.origin;
    } catch {
        return null;
    }
}

const escapeAttr = (value: string) =>
    value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

export function buildEmbedSnippet(scriptUrl: string, orgId: string): string {
    return `<script\n  src="${escapeAttr(scriptUrl)}"\n  data-org-id="${escapeAttr(orgId)}"\n  defer>\n</script>`;
}
