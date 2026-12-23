import type { CSSProperties } from 'react';
import { contrastColor } from '@cluaiz/ui/theme';

export type WindowNavMode = 'chat-only' | 'multi-page';
export type WindowNavPosition = 'bottom' | 'top';
export type WindowSubTabId = 'theme' | 'layout' | 'pages' | 'chat' | 'advanced';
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
export type WindowThemePresetId =
  | 'cluaiz-dark'
  | 'clean-light'
  | 'midnight'
  | 'ocean'
  | 'emerald'
  | 'minimal'
  | 'custom';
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

export interface WindowPalette {
  accent: string;
  bg: string;
  surface: string;
  border: string;
  headerBg: string;
  headerText: string;
  text: string;
  muted: string;
  userBg: string;
  userText: string;
  botBg: string;
  botText: string;
}

export interface WindowTypography {
  fontFamily: string;
  customGoogleFont: string;
  fontSizePx: number;
  lineHeight: number;
  headingWeight: 500 | 600 | 700;
  letterSpacingEm: number;
}

export interface WindowGeometry {
  windowRadiusPx: number;
  cardRadiusPx: number;
  bubbleRadiusPx: number;
  controlRadiusPx: number;
  borderWidthPx: number;
  glassBlur: boolean;
  density: WindowDensity;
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

export interface WindowMenuItem {
  id: 'home' | 'chat' | 'faq' | 'form' | 'about';
  label: string;
  enabled: boolean;
}

export interface WindowRichConfig {
  navMode: WindowNavMode;
  navPosition: WindowNavPosition;
  showPoweredBy: boolean;
  previewViewport: 'desktop' | 'mobile';
  editPaletteMode: 'dark' | 'light';
  themePreset: WindowThemePresetId;
  palettes: {
    dark: WindowPalette;
    light: WindowPalette;
  };
  typography: WindowTypography;
  geometry: WindowGeometry;
  pages: WindowPageItem[];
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

export const THEME_PRESETS: Array<{
  id: Exclude<WindowThemePresetId, 'custom'>;
  label: string;
  mode: 'dark' | 'light';
  dark: WindowPalette;
  light: WindowPalette;
  geometry?: Partial<WindowGeometry>;
}> = [
  {
    id: 'cluaiz-dark',
    label: 'Cluaiz Dark',
    mode: 'dark',
    dark: {
      accent: '#7c6ff7',
      bg: '#0d0d11',
      surface: '#16161d',
      border: '#262632',
      headerBg: '#16161d',
      headerText: '#f5f5f7',
      text: '#f5f5f7',
      muted: '#9898a8',
      userBg: '#7c6ff7',
      userText: '#ffffff',
      botBg: '#1b1b24',
      botText: '#f0f0f5',
    },
    light: {
      accent: '#5b4ce6',
      bg: '#ffffff',
      surface: '#f5f5f8',
      border: '#e5e5ec',
      headerBg: '#5b4ce6',
      headerText: '#ffffff',
      text: '#141418',
      muted: '#666675',
      userBg: '#5b4ce6',
      userText: '#ffffff',
      botBg: '#f2f2f6',
      botText: '#141418',
    },
  },
  {
    id: 'clean-light',
    label: 'Clean Light',
    mode: 'light',
    light: {
      accent: '#18181b',
      bg: '#ffffff',
      surface: '#f4f4f5',
      border: '#e4e4e7',
      headerBg: '#ffffff',
      headerText: '#09090b',
      text: '#09090b',
      muted: '#71717a',
      userBg: '#18181b',
      userText: '#fafafa',
      botBg: '#f4f4f5',
      botText: '#18181b',
    },
    dark: {
      accent: '#f4f4f5',
      bg: '#09090b',
      surface: '#18181b',
      border: '#27272a',
      headerBg: '#18181b',
      headerText: '#fafafa',
      text: '#fafafa',
      muted: '#a1a1aa',
      userBg: '#f4f4f5',
      userText: '#09090b',
      botBg: '#18181b',
      botText: '#fafafa',
    },
  },
  {
    id: 'midnight',
    label: 'Midnight',
    mode: 'dark',
    dark: {
      accent: '#38bdf8',
      bg: '#0b1120',
      surface: '#111a2e',
      border: '#1e293b',
      headerBg: '#0f172a',
      headerText: '#f8fafc',
      text: '#f8fafc',
      muted: '#94a3b8',
      userBg: '#0284c7',
      userText: '#ffffff',
      botBg: '#162036',
      botText: '#e2e8f0',
    },
    light: {
      accent: '#0284c7',
      bg: '#f8fafc',
      surface: '#eef2f6',
      border: '#cbd5e1',
      headerBg: '#0284c7',
      headerText: '#ffffff',
      text: '#0f172a',
      muted: '#475569',
      userBg: '#0284c7',
      userText: '#ffffff',
      botBg: '#e2e8f0',
      botText: '#0f172a',
    },
  },
  {
    id: 'ocean',
    label: 'Ocean',
    mode: 'light',
    light: {
      accent: '#2563eb',
      bg: '#ffffff',
      surface: '#eff6ff',
      border: '#dbeafe',
      headerBg: '#2563eb',
      headerText: '#ffffff',
      text: '#0f172a',
      muted: '#64748b',
      userBg: '#2563eb',
      userText: '#ffffff',
      botBg: '#f1f5f9',
      botText: '#0f172a',
    },
    dark: {
      accent: '#60a5fa',
      bg: '#0a0f1c',
      surface: '#111b33',
      border: '#1e3a5f',
      headerBg: '#1d4ed8',
      headerText: '#ffffff',
      text: '#f8fafc',
      muted: '#93c5fd',
      userBg: '#2563eb',
      userText: '#ffffff',
      botBg: '#162238',
      botText: '#f1f5f9',
    },
  },
  {
    id: 'emerald',
    label: 'Emerald',
    mode: 'dark',
    dark: {
      accent: '#10b981',
      bg: '#071410',
      surface: '#0e221b',
      border: '#17382c',
      headerBg: '#065f46',
      headerText: '#ecfdf5',
      text: '#ecfdf5',
      muted: '#6ee7b7',
      userBg: '#059669',
      userText: '#ffffff',
      botBg: '#112a21',
      botText: '#d1fae5',
    },
    light: {
      accent: '#059669',
      bg: '#ffffff',
      surface: '#ecfdf5',
      border: '#d1fae5',
      headerBg: '#059669',
      headerText: '#ffffff',
      text: '#064e3b',
      muted: '#047857',
      userBg: '#059669',
      userText: '#ffffff',
      botBg: '#f0fdf4',
      botText: '#064e3b',
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    mode: 'dark',
    geometry: { windowRadiusPx: 8, cardRadiusPx: 6, bubbleRadiusPx: 6, controlRadiusPx: 6, borderWidthPx: 1 },
    dark: {
      accent: '#e5e5e5',
      bg: '#111111',
      surface: '#191919',
      border: '#2c2c2c',
      headerBg: '#111111',
      headerText: '#ffffff',
      text: '#f5f5f5',
      muted: '#9e9e9e',
      userBg: '#e5e5e5',
      userText: '#111111',
      botBg: '#1e1e1e',
      botText: '#f5f5f5',
    },
    light: {
      accent: '#111111',
      bg: '#ffffff',
      surface: '#f7f7f7',
      border: '#e5e5e5',
      headerBg: '#ffffff',
      headerText: '#111111',
      text: '#111111',
      muted: '#6b6b6b',
      userBg: '#111111',
      userText: '#ffffff',
      botBg: '#f2f2f2',
      botText: '#111111',
    },
  },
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
  navMode: 'multi-page',
  navPosition: 'bottom',
  showPoweredBy: true,
  previewViewport: 'desktop',
  editPaletteMode: 'dark',
  themePreset: 'cluaiz-dark',
  palettes: {
    dark: { ...THEME_PRESETS[0].dark },
    light: { ...THEME_PRESETS[0].light },
  },
  typography: {
    fontFamily: 'Inter',
    customGoogleFont: '',
    fontSizePx: 13,
    lineHeight: 1.5,
    headingWeight: 600,
    letterSpacingEm: 0,
  },
  geometry: {
    windowRadiusPx: 16,
    cardRadiusPx: 12,
    bubbleRadiusPx: 14,
    controlRadiusPx: 10,
    borderWidthPx: 1,
    glassBlur: false,
    density: 'balanced',
  },
  pages: [
    { id: 'home', kind: 'home', label: 'Home', icon: 'home', enabled: true, blocks: structuredClone(DEFAULT_HOME_BLOCKS) },
    { id: 'chat', kind: 'chat', label: 'Chat', icon: 'message', enabled: true },
    { id: 'faq', kind: 'faq', label: 'FAQ', icon: 'help', enabled: true },
    { id: 'form', kind: 'form', label: 'Form', icon: 'form', enabled: true },
    { id: 'about', kind: 'about', label: 'About', icon: 'info', enabled: false },
    { id: 'updates', kind: 'updates', label: 'Updates', icon: 'news', enabled: false },
  ],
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
    heroBg: 'gradient',
    showDynamicGreeting: true,
    showMagicInput: true,
    showLatestFaqs: true,
    showHighlights: true,
    showContact: false,
    showRating: false,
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
  const activeMode = windowTheme === 'auto' ? rich.editPaletteMode : windowTheme;
  const p = rich.palettes[activeMode];
  const accent = accentOverride || p.accent;
  const accentContrast = contrastColor(accent);
  const g = rich.geometry;
  const t = rich.typography;
  const pad = g.density === 'compact' ? '0.5rem' : g.density === 'spacious' ? '1rem' : '0.75rem';
  return {
    '--accent-color': accent,
    '--accent-contrast': accentContrast,
    '--bg-primary': p.bg,
    '--bg-secondary': p.surface,
    '--bg-tertiary': p.surface,
    '--border-color': p.border,
    '--text-primary': p.text,
    '--text-secondary': p.muted,
    '--text-muted': p.muted,
    '--font-family': resolveFontFamily(t),
    fontFamily: resolveFontFamily(t),
    fontSize: `${t.fontSizePx}px`,
    lineHeight: String(t.lineHeight),
    letterSpacing: `${t.letterSpacingEm}em`,
    '--cw-hdr-bg': p.headerBg,
    '--cw-hdr-fg': p.headerText,
    '--cw-user-bg': p.userBg,
    '--cw-user-fg': p.userText,
    '--cw-bot-bg': p.botBg,
    '--cw-bot-fg': p.botText,
    '--cw-hw': String(t.headingWeight),
    '--cw-win-r': `${g.windowRadiusPx}px`,
    '--cw-card-r': `${g.cardRadiusPx}px`,
    '--cw-bubble-r': `${g.bubbleRadiusPx}px`,
    '--cw-ctrl-r': `${g.controlRadiusPx}px`,
    '--cw-bw': `${g.borderWidthPx}px`,
    '--cw-pad': pad,
    '--chat-bubble-bg-my': p.userBg,
    '--chat-bubble-fg-my': p.userText,
    '--chat-bubble-bg-ai': p.botBg,
    '--chat-bubble-fg-ai': p.botText,
    '--radius-md': `${g.controlRadiusPx}px`,
    '--radius-lg': `${g.cardRadiusPx}px`,
  } as CSSProperties;
}

export function mergeWindowRich(raw?: Partial<WindowRichConfig>): WindowRichConfig {
  const base = structuredClone(DEFAULT_WINDOW_RICH);
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    navMode: raw.navMode === 'chat-only' ? 'chat-only' : 'multi-page',
    navPosition: raw.navPosition === 'top' ? 'top' : 'bottom',
    palettes: {
      dark: { ...base.palettes.dark, ...(raw.palettes?.dark ?? {}) },
      light: { ...base.palettes.light, ...(raw.palettes?.light ?? {}) },
    },
    typography: { ...base.typography, ...(raw.typography ?? {}) },
    geometry: { ...base.geometry, ...(raw.geometry ?? {}) },
    pages: Array.isArray(raw.pages) && raw.pages.length > 0 ? raw.pages : base.pages,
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
