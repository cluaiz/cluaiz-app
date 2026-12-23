import type { CSSProperties } from 'react';
import { THEMES, contrastColor, deriveRadii, deriveThemeVars } from '@cluaiz/ui/theme';

export type WindowNavMode = 'chat-only' | 'multi-page';
export type WindowNavPosition = 'bottom' | 'top' | 'hidden';
export type WindowSubTabId = 'theme' | 'pages' | 'chat' | 'advanced';
export type WindowDesignSkin = 'classic' | 'minimal' | 'glass' | 'bold';
export type WindowPageKind = 'home' | 'chat' | 'faq' | 'form' | 'about' | 'updates' | 'custom';
export type WindowPageIcon =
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
export type WindowDensity = 'compact' | 'balanced' | 'spacious';
export type WindowHandoffPlacement = 'header' | 'composer' | 'on-request';
export type WindowOfflineAction = 'form' | 'message';
export type WindowVoicePlacement = 'header' | 'composer';
export type WindowVoiceMode = 'browser' | 'live';
export type WindowShortcutAction = 'chat' | 'faq' | 'form' | 'url';
export type WindowBlockKind =
  | 'hero'
  | 'ask'
  | 'shortcuts'
  | 'highlights'
  | 'faqs'
  | 'banner'
  | 'contact'
  | 'rating'
  | 'text';

export interface WindowTypography {
  fontFamily: string;
  customGoogleFont: string;
  fontSizePx: number;
  lineHeight: number;
  headingWeight: 500 | 600 | 700;
  letterSpacingEm: number;
}

export interface WindowShortcutItem {
  id: string;
  label: string;
  subtitle?: string;
  action: WindowShortcutAction;
  value: string;
}

export interface WindowHighlightItem {
  id: string;
  title: string;
  desc: string;
}

export interface WindowUpdateItem {
  id: string;
  date: string;
  title: string;
  body: string;
}

export interface WindowBlock {
  id: string;
  kind: WindowBlockKind;
  enabled: boolean;
  title?: string;
  subtitle?: string;
  body?: string;
  bgMode?: 'solid' | 'gradient' | 'image';
  imageUrl?: string;
  showVerified?: boolean;
  showDynamicGreeting?: boolean;
}

export interface WindowPageItem {
  id: string;
  kind: WindowPageKind;
  label: string;
  icon: WindowPageIcon;
  enabled: boolean;
  blocks?: WindowBlock[];
}

export interface WindowRichConfig {
  skin: WindowDesignSkin;
  themeMode: 'auto' | 'light' | 'dark';
  brandColor: string;
  bgGlowPct: number;
  borderStrength: number;
  radiusPx: number;
  density: WindowDensity;
  showHeaderBack: boolean;
  navMode: WindowNavMode;
  navPosition: WindowNavPosition;
  showPoweredBy: boolean;
  previewViewport: 'desktop' | 'mobile';
  typography: WindowTypography;
  pages: WindowPageItem[];
  home: {
    shortcuts: WindowShortcutItem[];
  };
  chat: {
    showTimestamps: boolean;
    showReactions: boolean;
    showSpeaker: boolean;
    showSearch: boolean;
    showExport: boolean;
    showAvatars: boolean;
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
    style: 'card' | 'divider';
  };
  form: {
    title: string;
    subtitle: string;
    submitLabel: string;
    thankYouTitle: string;
    thankYouMessage: string;
    fields: Array<'name' | 'email' | 'phone' | 'company'>;
  };
  about: {
    logoUrl: string;
    coverUrl: string;
    verified: boolean;
    tagline: string;
    description: string;
    email: string;
    phone: string;
    website: string;
    address: string;
    linkedin: string;
    twitter: string;
    highlights: WindowHighlightItem[];
  };
  updates: {
    title: string;
    items: WindowUpdateItem[];
  };
  advanced: {
    includeUrls: string;
    excludeUrls: string;
    customCss: string;
  };
}

export const DESIGN_SKINS: Array<{
  id: WindowDesignSkin;
  label: string;
  desc: string;
  defaults: { borderStrength: number; radiusPx: number; density: WindowDensity; navPosition: WindowNavPosition };
}> = [
  {
    id: 'classic',
    label: 'Classic',
    desc: 'Solid brand header, cards & footer bar',
    defaults: { borderStrength: 50, radiusPx: 14, density: 'balanced', navPosition: 'bottom' },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    desc: 'Clean flat surface, hairline top tabs',
    defaults: { borderStrength: 20, radiusPx: 10, density: 'balanced', navPosition: 'top' },
  },
  {
    id: 'glass',
    label: 'Glass',
    desc: 'Translucent blur, floating soft cards',
    defaults: { borderStrength: 35, radiusPx: 20, density: 'spacious', navPosition: 'bottom' },
  },
  {
    id: 'bold',
    label: 'Bold',
    desc: 'High-contrast sharp frame, crisp borders',
    defaults: { borderStrength: 90, radiusPx: 4, density: 'compact', navPosition: 'bottom' },
  },
];

export const BRAND_SWATCHES = ['#7c6ff7', '#2563eb', '#10b981', '#0ea5e9', '#f59e0b', '#e11d48', '#18181b'];

export const FONT_OPTIONS: Array<{ value: string; label: string; stack: string }> = [
  { value: 'system', label: 'System UI', stack: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { value: 'Inter', label: 'Inter', stack: '"Inter", system-ui, sans-serif' },
  { value: 'Geist', label: 'Geist', stack: '"Geist", system-ui, sans-serif' },
  { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', stack: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { value: 'DM Sans', label: 'DM Sans', stack: '"DM Sans", system-ui, sans-serif' },
  { value: 'Poppins', label: 'Poppins', stack: '"Poppins", system-ui, sans-serif' },
  { value: 'Rubik', label: 'Rubik', stack: '"Rubik", system-ui, sans-serif' },
  { value: 'JetBrains Mono', label: 'JetBrains Mono', stack: '"JetBrains Mono", ui-monospace, monospace' },
  { value: 'custom', label: 'Custom Google Font', stack: 'system-ui, sans-serif' },
];

export const DEFAULT_HOME_BLOCKS: WindowBlock[] = [
  {
    id: 'blk-hero',
    kind: 'hero',
    enabled: true,
    title: 'Hi there',
    subtitle: 'Ask us anything or browse quick help below.',
    bgMode: 'gradient',
    showVerified: true,
    showDynamicGreeting: true,
  },
  { id: 'blk-ask', kind: 'ask', enabled: true, subtitle: 'Ask a question…' },
  { id: 'blk-shortcuts', kind: 'shortcuts', enabled: true, title: 'Quick links' },
  { id: 'blk-highlights', kind: 'highlights', enabled: true, title: 'Why us' },
  { id: 'blk-faqs', kind: 'faqs', enabled: true, title: 'Popular questions' },
  { id: 'blk-contact', kind: 'contact', enabled: false, title: 'Contact support' },
  { id: 'blk-rating', kind: 'rating', enabled: false, title: 'Rate your experience' },
];

export const DEFAULT_WINDOW_RICH: WindowRichConfig = {
  skin: 'classic',
  themeMode: 'dark',
  brandColor: '#7c6ff7',
  bgGlowPct: 12,
  borderStrength: 50,
  radiusPx: 14,
  density: 'balanced',
  showHeaderBack: true,
  navMode: 'multi-page',
  navPosition: 'bottom',
  showPoweredBy: true,
  previewViewport: 'desktop',
  typography: {
    fontFamily: 'Inter',
    customGoogleFont: '',
    fontSizePx: 13,
    lineHeight: 1.5,
    headingWeight: 600,
    letterSpacingEm: 0,
  },
  pages: [
    { id: 'home', kind: 'home', label: 'Home', icon: 'home', enabled: true, blocks: structuredClone(DEFAULT_HOME_BLOCKS) },
    { id: 'chat', kind: 'chat', label: 'Chat', icon: 'message', enabled: true },
    { id: 'faq', kind: 'faq', label: 'FAQ', icon: 'help', enabled: true },
    { id: 'form', kind: 'form', label: 'Form', icon: 'form', enabled: true },
    { id: 'about', kind: 'about', label: 'About', icon: 'info', enabled: false },
    { id: 'updates', kind: 'updates', label: 'Updates', icon: 'news', enabled: false },
  ],
  home: {
    shortcuts: [
      { id: 'sc-pricing', label: 'Pricing & plans', subtitle: 'Compare tiers', action: 'chat', value: 'Tell me about pricing' },
      { id: 'sc-help', label: 'Browse FAQs', subtitle: 'Instant answers', action: 'faq', value: '' },
      { id: 'sc-contact', label: 'Contact team', subtitle: 'Leave a message', action: 'form', value: '' },
    ],
  },
  chat: {
    showTimestamps: true,
    showReactions: true,
    showSpeaker: true,
    showSearch: true,
    showExport: true,
    showAvatars: true,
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
    style: 'card',
  },
  form: {
    title: 'Send us a message',
    subtitle: 'Leave your details and our team will follow up.',
    submitLabel: 'Send message',
    thankYouTitle: 'Thanks! We got it.',
    thankYouMessage: 'Our team will reach out shortly.',
    fields: ['name', 'email', 'company'],
  },
  about: {
    logoUrl: '',
    coverUrl: '',
    verified: true,
    tagline: 'Here to help whenever you need us.',
    description: 'Share a short overview of your company, mission, or support hours.',
    email: 'support@example.com',
    phone: '',
    website: 'https://example.com',
    address: '',
    linkedin: '',
    twitter: '',
    highlights: [
      { id: 'hl-fast', title: 'Fast replies', desc: 'Instant AI help with human backup.' },
      { id: 'hl-secure', title: 'Private by design', desc: 'Runs on your own engine and data.' },
    ],
  },
  updates: {
    title: 'What’s new',
    items: [
      { id: 'up-1', date: 'Today', title: 'Live side-panel mode', body: 'Visitors can dock chat right beside your website.' },
    ],
  },
  advanced: {
    includeUrls: '*',
    excludeUrls: '/checkout, /admin/*',
    customCss: '',
  },
};

export function resolveFontFamily(typo: WindowTypography): string {
  if (typo.fontFamily === 'custom' && typo.customGoogleFont.trim()) {
    return `"${typo.customGoogleFont.trim()}", system-ui, sans-serif`;
  }
  return FONT_OPTIONS.find((f) => f.value === typo.fontFamily)?.stack ?? FONT_OPTIONS[0].stack;
}

export function resolveGoogleFontUrl(typo: WindowTypography): string | null {
  const family =
    typo.fontFamily === 'custom'
      ? typo.customGoogleFont.trim()
      : typo.fontFamily === 'system'
        ? ''
        : typo.fontFamily;
  if (!family) return null;
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`;
}

export function buildWindowDesignVars(
  rich: WindowRichConfig,
  windowTheme: 'auto' | 'light' | 'dark',
  accentOverride?: string,
): CSSProperties {
  const effectiveTheme: 'light' | 'dark' =
    rich.themeMode === 'light' || rich.themeMode === 'dark'
      ? rich.themeMode
      : windowTheme === 'light'
        ? 'light'
        : 'dark';
  const accent = accentOverride || rich.brandColor || '#7c6ff7';
  const baseTheme = THEMES[effectiveTheme];
  const derived = deriveThemeVars(baseTheme, {
    dark: effectiveTheme === 'dark',
    accent,
    bgGlowOpacity: rich.bgGlowPct ?? 12,
    borderStrength: rich.borderStrength ?? 50,
    fontSize: rich.typography.fontSizePx,
    textScale: 1,
    fontFamily: resolveFontFamily(rich.typography),
    compactMode: rich.density === 'compact',
  });
  const radii = deriveRadii(`${rich.radiusPx ?? 14}px`);
  const bw = rich.borderStrength === 0 ? 0 : rich.borderStrength >= 85 || rich.skin === 'bold' ? 2 : 1;
  const pad = rich.density === 'compact' ? '0.5rem' : rich.density === 'spacious' ? '1rem' : '0.75rem';
  const isClassicOrBold = rich.skin === 'classic' || rich.skin === 'bold';
  const hdrBg = isClassicOrBold ? accent : 'var(--bg-secondary)';
  const hdrFg = isClassicOrBold ? contrastColor(accent) : 'var(--text-primary)';

  return {
    ...derived.vars,
    ...radii,
    '--bg-glow-opacity': String((rich.bgGlowPct ?? 12) / 100),
    fontFamily: resolveFontFamily(rich.typography),
    fontSize: `${rich.typography.fontSizePx}px`,
    lineHeight: String(rich.typography.lineHeight),
    letterSpacing: `${rich.typography.letterSpacingEm}em`,
    '--cw-hdr-bg': hdrBg,
    '--cw-hdr-fg': hdrFg,
    '--cw-hw': String(rich.typography.headingWeight),
    '--cw-win-r': `${rich.radiusPx ?? 14}px`,
    '--cw-card-r': `${Math.max(0, (rich.radiusPx ?? 14) - 2)}px`,
    '--cw-ctrl-r': `${Math.max(0, (rich.radiusPx ?? 14) - 4)}px`,
    '--cw-bw': `${bw}px`,
    '--cw-pad': pad,
  } as CSSProperties;
}

export function mergeWindowRich(raw?: Partial<WindowRichConfig>): WindowRichConfig {
  const base = structuredClone(DEFAULT_WINDOW_RICH);
  if (!raw || typeof raw !== 'object') return base;
  const validSkin: WindowDesignSkin =
    raw.skin === 'minimal' || raw.skin === 'glass' || raw.skin === 'bold' ? raw.skin : 'classic';
  const validNavPos: WindowNavPosition =
    raw.navPosition === 'top' || raw.navPosition === 'hidden' ? raw.navPosition : 'bottom';
  return {
    ...base,
    ...raw,
    skin: validSkin,
    themeMode: raw.themeMode === 'light' || raw.themeMode === 'auto' ? raw.themeMode : 'dark',
    brandColor: typeof raw.brandColor === 'string' && raw.brandColor.startsWith('#') ? raw.brandColor : base.brandColor,
    bgGlowPct: typeof raw.bgGlowPct === 'number' ? raw.bgGlowPct : base.bgGlowPct,
    borderStrength: typeof raw.borderStrength === 'number' ? raw.borderStrength : base.borderStrength,
    radiusPx: typeof raw.radiusPx === 'number' ? raw.radiusPx : base.radiusPx,
    showHeaderBack: typeof raw.showHeaderBack === 'boolean' ? raw.showHeaderBack : base.showHeaderBack,
    navMode: raw.navMode === 'chat-only' ? 'chat-only' : 'multi-page',
    navPosition: validNavPos,
    typography: { ...base.typography, ...(raw.typography ?? {}) },
    pages: Array.isArray(raw.pages) && raw.pages.length > 0 ? raw.pages : base.pages,
    home: {
      shortcuts: Array.isArray(raw.home?.shortcuts) ? raw.home.shortcuts : base.home.shortcuts,
    },
    chat: {
      ...base.chat,
      ...(raw.chat ?? {}),
      cards: { ...base.chat.cards, ...(raw.chat?.cards ?? {}) },
    },
    faq: { ...base.faq, ...(raw.faq ?? {}) },
    form: {
      ...base.form,
      ...(raw.form ?? {}),
      fields: Array.isArray(raw.form?.fields) ? raw.form.fields : base.form.fields,
    },
    about: {
      ...base.about,
      ...(raw.about ?? {}),
      highlights: Array.isArray(raw.about?.highlights) ? raw.about.highlights : base.about.highlights,
    },
    updates: {
      ...base.updates,
      ...(raw.updates ?? {}),
      items: Array.isArray(raw.updates?.items) ? raw.updates.items : base.updates.items,
    },
    advanced: { ...base.advanced, ...(raw.advanced ?? {}) },
  };
}
