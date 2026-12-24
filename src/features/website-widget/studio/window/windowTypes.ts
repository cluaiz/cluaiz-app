import type { CSSProperties } from 'react';
import { THEMES, contrastColor, deriveRadii, deriveThemeVars } from '@cluaiz/ui/theme';

export type WindowNavMode = 'chat-only' | 'multi-page';
export type WindowSubTabId = 'theme' | 'pages' | 'chat' | 'advanced';
export type PreviewHighlightZone = 'header' | 'messages' | 'composer' | 'cards' | 'handover' | 'voice';
export type AttachmentPolicyMode = 'auto' | 'images' | 'pdf' | 'documents' | 'custom';
export type AttachmentCustomType = 'images' | 'pdf' | 'documents' | 'audio' | 'video';

export type InlineCardKey = 'leadForm' | 'quickReplies' | 'offer' | 'booking' | 'product' | 'poll';

export interface PreviewHighlight {
  zone: PreviewHighlightZone;
  label: string;
  cardKey?: InlineCardKey;
}

const CUSTOM_ACCEPT_MAP: Record<AttachmentCustomType, string> = {
  images: 'image/*',
  pdf: '.pdf,application/pdf',
  documents: '.pdf,.doc,.docx,.txt,.md,.csv',
  audio: 'audio/*',
  video: 'video/*',
};

/** Maps widget attachment policy to the real HTML/SDK `accept` attribute. `undefined` = Auto (AI model decides). */
export function resolveAttachmentAccept(
  mode?: AttachmentPolicyMode,
  customTypes?: AttachmentCustomType[],
): string | undefined {
  if (!mode || mode === 'auto') return undefined;
  if (mode === 'images') return CUSTOM_ACCEPT_MAP.images;
  if (mode === 'pdf') return CUSTOM_ACCEPT_MAP.pdf;
  if (mode === 'documents') return CUSTOM_ACCEPT_MAP.documents;
  const parts = (customTypes ?? []).map(k => CUSTOM_ACCEPT_MAP[k]).filter(Boolean);
  return parts.length > 0 ? parts.join(',') : undefined;
}
export type WindowDesignSkin = 'bottom-bar' | 'side-drawer' | 'back-stack' | 'bottom-sheet';
export type WindowHeaderStyle = 'brand' | 'flat' | 'glass';
export type WindowLogoAlign = 'left' | 'center' | 'right';
export type BannerIndicatorPos = 'auto' | 'top-left' | 'bottom';
export type BannerIndicatorStyle = 'dots' | 'line';
export type BannerTransitionEffect = 'fade' | 'slide' | 'zoom';
export type ResolvedIndicatorPos = 'top-left' | 'bottom-left' | 'bottom-right';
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
  | 'container'
  | 'columns'
  | 'grid'
  | 'hero'
  | 'heading'
  | 'text'
  | 'banner'
  | 'image'
  | 'video'
  | 'badge'
  | 'button'
  | 'ask'
  | 'shortcuts'
  | 'highlights'
  | 'faqs'
  | 'contact'
  | 'rating'
  | 'calendar'
  | 'sdk_form'
  | 'divider'
  | 'spacer';

export interface WindowContainerConfig {
  direction?: 'row' | 'column';
  columns?: number;
  gapPx?: number;
  alignItems?: 'start' | 'center' | 'end' | 'stretch';
  justifyContent?: 'start' | 'center' | 'end' | 'between';
  wrap?: boolean;
}

export type BlockAlign = 'left' | 'center' | 'right';
export type BlockActionType = 'none' | 'chat' | 'page' | 'url' | 'webhook';
export type ShortcutsLayout = 'bento' | 'grid' | 'list';
export type WindowFormFieldKind = 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'date' | 'checkbox';

export interface WindowBlockStyle {
  align?: BlockAlign;
  bgColor?: string;
  textColor?: string;
  borderColor?: string;
  borderWidthPx?: number;
  radiusPx?: number;
  paddingPx?: number;
  marginTopPx?: number;
  marginBottomPx?: number;
  fontSizePx?: number;
  shadow?: 'none' | 'sm' | 'md' | 'lg';
}

export interface WindowBlockAction {
  type: BlockActionType;
  value?: string;
  method?: 'POST' | 'GET';
  label?: string;
  openInNewTab?: boolean;
}

export interface WindowFormField {
  id: string;
  kind: WindowFormFieldKind;
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
}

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
  ctaLabel?: string;
  mediaUrl?: string;
  layout?: ShortcutsLayout;
  fields?: WindowFormField[];
  style?: WindowBlockStyle;
  action?: WindowBlockAction;
  customCss?: string;
  hideOnMobile?: boolean;
  heightPx?: number;
  container?: WindowContainerConfig;
  children?: WindowBlock[];
}

export interface WindowPageItem {
  id: string;
  kind: WindowPageKind;
  label: string;
  icon: WindowPageIcon;
  iconName?: string;
  enabled: boolean;
  showCover?: boolean;
  blocks?: WindowBlock[];
}

export interface WindowRichConfig {
  skin: WindowDesignSkin;
  headerStyle: WindowHeaderStyle;
  themeMode: 'light' | 'dark';
  darkBgColor: string;
  lightBgColor: string;
  brandColor: string;
  bgGlowPct: number;
  borderStrength: number;
  radiusPx: number;
  coverCurvePct: number;
  logoAlign: WindowLogoAlign;
  density: WindowDensity;
  showHeaderBack: boolean;
  navMode: WindowNavMode;
  showPoweredBy: boolean;
  hideScrollbar?: boolean;
  previewViewport: 'desktop' | 'mobile';
  typography: WindowTypography;
  pages: WindowPageItem[];
  home: {
    shortcuts: WindowShortcutItem[];
    banners: string[];
    bannerAutoSlide: boolean;
    bannerIntervalSec: number;
    bannerTransitionMs: number;
    bannerEffect: BannerTransitionEffect;
    bannerIndicatorPos: BannerIndicatorPos;
    bannerIndicatorStyle: BannerIndicatorStyle;
  };
  chat: {
    showTimestamps: boolean;
    showReactions: boolean;
    showSpeaker: boolean;
    showSearch: boolean;
    showExport: boolean;
    showAvatars: boolean;
    showThinking?: boolean;
    showTools?: boolean;
    showSources?: boolean;
    showScrollToBottom?: boolean;
    showMinimap?: boolean;
    showVoiceInput?: boolean;
    showDockToggle?: boolean;
    showSamplePreview?: boolean;
    showWelcomeMessage?: boolean;
    welcomeMode?: 'ai' | 'custom';
    attachmentMode?: AttachmentPolicyMode;
    attachmentCustomTypes?: AttachmentCustomType[];
    maxAttachmentMb?: number;
    allowScreenCapture?: boolean;
    captureScreenshot?: boolean;
    captureRecord?: boolean;
    captureAudio?: boolean;
    privacyNote?: string;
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
  defaults: { borderStrength: number; radiusPx: number; density: WindowDensity; headerStyle: WindowHeaderStyle };
}> = [
  {
    id: 'bottom-bar',
    label: 'Bottom Bar',
    desc: 'Full-width bottom bar for 1-tap page switching',
    defaults: { borderStrength: 45, radiusPx: 16, density: 'balanced', headerStyle: 'brand' },
  },
  {
    id: 'side-drawer',
    label: 'Side Drawer',
    desc: 'Slide-out right sidebar menu opened from header',
    defaults: { borderStrength: 40, radiusPx: 16, density: 'balanced', headerStyle: 'brand' },
  },
  {
    id: 'back-stack',
    label: 'Back-Stack',
    desc: 'No bar or menu — clean cards with header Back button',
    defaults: { borderStrength: 30, radiusPx: 14, density: 'balanced', headerStyle: 'flat' },
  },
  {
    id: 'bottom-sheet',
    label: 'Command Sheet',
    desc: 'Floating pill opens slide-up tile hub with search',
    defaults: { borderStrength: 35, radiusPx: 20, density: 'spacious', headerStyle: 'glass' },
  },
];

export const BRAND_SWATCHES = ['#7c6ff7', '#2563eb', '#10b981', '#0ea5e9', '#f59e0b', '#e11d48', '#18181b'];

export const DARK_BG_PRESETS: Array<{ bg: string; label: string }> = [
  { bg: '#000000', label: 'OLED Black' },
  { bg: '#0c0c0d', label: 'Charcoal' },
  { bg: '#080c0b', label: 'Jade Dark' },
  { bg: '#080b0d', label: 'Ocean Dark' },
  { bg: '#0b090d', label: 'Aubergine' },
  { bg: '#141416', label: 'Graphite' },
];

export const LIGHT_BG_PRESETS: Array<{ bg: string; label: string }> = [
  { bg: '#ffffff', label: 'Pure White' },
  { bg: '#fafafa', label: 'Warm Pearl' },
  { bg: '#fafcfb', label: 'Jade Light' },
  { bg: '#fafbfc', label: 'Ocean Light' },
  { bg: '#fbfafc', label: 'Aubergine Light' },
  { bg: '#f4f4f5', label: 'Soft Gray' },
];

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

export const MAX_WIDGET_PAGES = 7;

export function isFixedWidgetPage(page: Pick<WindowPageItem, 'kind'>): boolean {
  return page.kind === 'home' || page.kind === 'chat';
}

export const DEFAULT_WINDOW_RICH: WindowRichConfig = {
  skin: 'bottom-bar',
  headerStyle: 'brand',
  themeMode: 'dark',
  darkBgColor: '#0c0c0d',
  lightBgColor: '#ffffff',
  brandColor: '#7c6ff7',
  bgGlowPct: 12,
  borderStrength: 45,
  radiusPx: 16,
  coverCurvePct: -40,
  logoAlign: 'center',
  density: 'balanced',
  showHeaderBack: true,
  navMode: 'multi-page',
  showPoweredBy: true,
  hideScrollbar: true,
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
    { id: 'home', kind: 'home', label: 'Home', icon: 'home', enabled: true, showCover: true, blocks: [
      { id: 'def-ask', kind: 'ask', enabled: true, subtitle: 'Ask anything about Cluaiz…' },
      { id: 'def-cards', kind: 'shortcuts', enabled: true, title: 'Explore', layout: 'bento' },
      { id: 'def-hl', kind: 'highlights', enabled: true, title: 'Why teams pick us' },
    ] },
    { id: 'chat', kind: 'chat', label: 'Chat', icon: 'message', enabled: true },
    { id: 'about', kind: 'custom', label: 'About', icon: 'info', enabled: true, showCover: true, blocks: [
      { id: 'def-ab-badge', kind: 'badge', enabled: true, title: 'ABOUT CLUAIZ', subtitle: 'Models, voice, vision, memory & tools as one' },
      { id: 'def-ab-h', kind: 'heading', enabled: true, title: 'Built under your control', subtitle: 'One AI engine for your workspace and the apps you build.' },
      { id: 'def-ab-txt', kind: 'text', enabled: true, title: 'Our mission', body: 'Connect your models, tools, agents, and support workflows in one unified engine with full ownership of your data.' },
      { id: 'def-ab-btn', kind: 'button', enabled: true, title: 'Chat with our assistant', action: { type: 'page', value: 'chat', label: 'Chat with our assistant' } },
    ] },
    { id: 'contact', kind: 'custom', label: 'Contact', icon: 'form', enabled: true, showCover: true, blocks: [
      { id: 'def-ct-h', kind: 'heading', enabled: true, title: 'Get in touch', subtitle: 'Send a note and our team will reply shortly.' },
      { id: 'def-ct-info', kind: 'contact', enabled: true, title: 'Direct channels' },
      { id: 'def-ct-form', kind: 'sdk_form', enabled: true, title: 'Send us a message', subtitle: '', ctaLabel: 'Send message', fields: [
        { id: 'f-name', kind: 'text', label: 'Full name', placeholder: 'Your name', required: true },
        { id: 'f-email', kind: 'email', label: 'Email address', placeholder: 'you@company.com', required: true },
        { id: 'f-msg', kind: 'textarea', label: 'Message', placeholder: 'How can we help?' },
      ], action: { type: 'chat', value: 'Hi team, I left a contact message.', label: 'Send message' } },
    ] },
  ],
  home: {
    shortcuts: [
      { id: 'sc-pricing', label: 'Pricing & plans', subtitle: 'Compare tiers', action: 'chat', value: 'Tell me about pricing' },
      { id: 'sc-help', label: 'Browse FAQs', subtitle: 'Instant answers', action: 'faq', value: '' },
      { id: 'sc-contact', label: 'Contact team', subtitle: 'Leave a message', action: 'form', value: '' },
    ],
    banners: [],
    bannerAutoSlide: true,
    bannerIntervalSec: 6,
    bannerTransitionMs: 1200,
    bannerEffect: 'fade',
    bannerIndicatorPos: 'auto',
    bannerIndicatorStyle: 'dots',
  },
  chat: {
    showTimestamps: true,
    showReactions: true,
    showSpeaker: true,
    showSearch: true,
    showExport: false,
    showAvatars: true,
    showThinking: false,
    showTools: false,
    showSources: true,
    showScrollToBottom: true,
    showMinimap: false,
    showVoiceInput: false,
    showDockToggle: true,
    showSamplePreview: true,
    showWelcomeMessage: true,
    welcomeMode: 'custom',
    attachmentMode: 'custom',
    attachmentCustomTypes: ['images', 'pdf', 'documents'],
    maxAttachmentMb: 10,
    allowScreenCapture: false,
    captureScreenshot: true,
    captureRecord: false,
    captureAudio: false,
    privacyNote: '',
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

function mixHexColor(a: string, b: string, amount: number): string {
  const safe = (h: string, fb: string) => (/^#[0-9a-f]{6}$/i.test(h) ? h : fb);
  const ha = safe(a, '#0c0c0d');
  const hb = safe(b, '#7c6ff7');
  const ca = [1, 3, 5].map((i) => parseInt(ha.slice(i, i + 2), 16));
  const cb = [1, 3, 5].map((i) => parseInt(hb.slice(i, i + 2), 16));
  return `#${ca.map((c, i) => Math.round(c + (cb[i] - c) * amount).toString(16).padStart(2, '0')).join('')}`;
}

export function getCoverApexRatio(curvePct: number): number {
  const c = Math.max(-100, Math.min(100, curvePct || 0));
  if (c >= 0) return 1;
  return 1 - (Math.abs(c) / 100) * 0.24;
}

export function resolveBannerIndicatorPlacement(
  setting: BannerIndicatorPos,
  coverCurvePct: number,
  logoAlign: WindowLogoAlign,
): ResolvedIndicatorPos {
  if (setting === 'top-left') return 'top-left';
  if (setting === 'auto' && Math.abs(coverCurvePct || 0) >= 50) return 'top-left';
  return logoAlign === 'left' ? 'bottom-right' : 'bottom-left';
}

export function getHomeHeroBlock(rich: WindowRichConfig): WindowBlock {
  const homePage = rich.pages.find((p) => p.kind === 'home');
  const hero = homePage?.blocks?.find((b) => b.kind === 'hero');
  if (hero) return hero;
  return DEFAULT_HOME_BLOCKS[0];
}

export function patchHomeHeroBlock(rich: WindowRichConfig, patch: Partial<WindowBlock>): WindowRichConfig {
  return {
    ...rich,
    pages: rich.pages.map((p) => {
      if (p.kind !== 'home') return p;
      const list = p.blocks ?? structuredClone(DEFAULT_HOME_BLOCKS);
      const hasHero = list.some((b) => b.kind === 'hero');
      const nextBlocks = hasHero
        ? list.map((b) => (b.kind === 'hero' ? { ...b, ...patch } : b))
        : [{ ...DEFAULT_HOME_BLOCKS[0], ...patch }, ...list];
      return { ...p, blocks: nextBlocks };
    }),
  };
}

export function computeCoverClipPath(curvePct: number): string {
  const c = Math.max(-100, Math.min(100, curvePct || 0));
  if (Math.abs(c) < 1) return 'M0,0 L1,0 L1,1 L0,1 Z';
  const t = Math.abs(c) / 100;
  const dy = t * 0.24;
  const dx = t * 0.08;
  if (c > 0) {
    const sideY = (1 - dy).toFixed(4);
    const leftX = dx.toFixed(4);
    const rightX = (1 - dx).toFixed(4);
    return `M0,0 L1,0 L1,${sideY} Q1,1 ${rightX},1 L${leftX},1 Q0,1 0,${sideY} Z`;
  }
  const midY = (1 - dy).toFixed(4);
  const leftX = dx.toFixed(4);
  const rightX = (1 - dx).toFixed(4);
  return `M0,0 L1,0 L1,1 Q1,${midY} ${rightX},${midY} L${leftX},${midY} Q0,${midY} 0,1 Z`;
}

export function buildThemeSurfaceVars(
  mode: 'light' | 'dark',
  bgHex: string,
  brandHex: string,
  bgGlowPct = 0,
  borderStrength = 50,
): Record<string, string> {
  const isDark = mode === 'dark';
  const baseBg = /^#[0-9a-f]{6}$/i.test(bgHex) ? bgHex : isDark ? '#0c0c0d' : '#ffffff';
  const accent = /^#[0-9a-f]{6}$/i.test(brandHex) ? brandHex : '#7c6ff7';
  const glowRatio = Math.max(0, Math.min(1, bgGlowPct / 100));
  const bg = mixHexColor(baseBg, accent, glowRatio * (isDark ? 0.28 : 0.16));
  const text = isDark ? mixHexColor('#fafafa', accent, 0.08 + glowRatio * 0.08) : mixHexColor('#0a0a0a', accent, 0.14);
  const step = isDark ? '#ffffff' : '#000000';
  const bStrength = Math.max(0, Math.min(1, borderStrength / 100));
  const borderHex =
    borderStrength <= 0
      ? 'transparent'
      : mixHexColor(bg, isDark ? mixHexColor(step, accent, glowRatio * 0.5) : mixHexColor(step, accent, glowRatio * 0.35), isDark ? 0.06 + bStrength * 0.36 : 0.05 + bStrength * 0.32);

  return {
    '--bg-primary': bg,
    '--bg-secondary': mixHexColor(bg, isDark ? mixHexColor(step, accent, glowRatio * 0.35) : step, isDark ? 0.055 + glowRatio * 0.03 : 0.035 + glowRatio * 0.025),
    '--bg-tertiary': mixHexColor(bg, isDark ? mixHexColor(step, accent, glowRatio * 0.45) : step, isDark ? 0.11 + glowRatio * 0.04 : 0.075 + glowRatio * 0.035),
    '--border-color': borderHex,
    '--text-primary': text,
    '--text-secondary': mixHexColor(bg, text, 0.74),
    '--text-muted': mixHexColor(bg, text, 0.52),
    '--accent-color': accent,
    '--accent-contrast': contrastColor(accent),
  };
}

export function buildWindowDesignVars(
  rich: WindowRichConfig,
  windowTheme: 'auto' | 'light' | 'dark',
  accentOverride?: string,
  elevation: 'flat' | 'subtle' | 'elevated' = 'elevated',
): CSSProperties {
  const effectiveTheme: 'light' | 'dark' =
    rich.themeMode === 'light' || rich.themeMode === 'dark'
      ? rich.themeMode
      : windowTheme === 'light'
        ? 'light'
        : 'dark';
  const isDark = effectiveTheme === 'dark';
  const accent = accentOverride && /^#[0-9a-f]{6}$/i.test(accentOverride)
    ? accentOverride
    : rich.brandColor || '#7c6ff7';
  const chosenBg = isDark ? rich.darkBgColor || '#0c0c0d' : rich.lightBgColor || '#ffffff';
  const glowPct = Math.max(0, Math.min(100, rich.bgGlowPct ?? 12));
  const bStr = Math.max(0, Math.min(100, rich.borderStrength ?? 50));
  const r = Math.max(0, Math.min(24, rich.radiusPx ?? 14));
  const baseTheme = THEMES[effectiveTheme];
  const derived = deriveThemeVars(baseTheme, {
    dark: isDark,
    accent,
    bgGlowOpacity: glowPct,
    borderStrength: bStr,
    fontSize: rich.typography.fontSizePx,
    textScale: 1,
    fontFamily: resolveFontFamily(rich.typography),
    compactMode: rich.density === 'compact',
  });
  const surface = buildThemeSurfaceVars(effectiveTheme, chosenBg, accent, glowPct, bStr);
  const radii = deriveRadii(`${r}px`);
  const bw = bStr <= 0 ? 0 : bStr >= 80 ? 2 : 1;
  const pad = rich.density === 'compact' ? '0.55rem' : rich.density === 'spacious' ? '1.15rem' : '0.85rem';
  const gap = rich.density === 'compact' ? '0.4rem' : rich.density === 'spacious' ? '0.95rem' : '0.65rem';
  const secX = rich.density === 'compact' ? '0.75rem' : rich.density === 'spacious' ? '1.35rem' : '1.1rem';
  const coverH = rich.density === 'compact' ? '5.75rem' : rich.density === 'spacious' ? '8.5rem' : '7.25rem';
  const isBrandHdr = rich.headerStyle === 'brand';
  const hdrBg = isBrandHdr ? accent : 'var(--bg-secondary)';
  const hdrFg = isBrandHdr ? contrastColor(accent) : 'var(--text-primary)';
  const shadowCard =
    elevation === 'flat'
      ? 'none'
      : elevation === 'subtle'
        ? isDark ? '0 2px 8px rgba(0,0,0,0.28)' : '0 2px 8px rgba(15,23,42,0.06)'
        : isDark ? '0 8px 24px rgba(0,0,0,0.45)' : '0 10px 26px rgba(15,23,42,0.10)';
  const shadowHero =
    elevation === 'flat'
      ? 'none'
      : elevation === 'subtle'
        ? isDark ? '0 4px 14px rgba(0,0,0,0.32)' : '0 4px 14px rgba(15,23,42,0.08)'
        : isDark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 12px 30px rgba(15,23,42,0.14)';

  return {
    ...derived.vars,
    ...surface,
    ...radii,
    '--bg-glow-opacity': String(glowPct / 100),
    '--cw-glow-bg':
      glowPct > 0
        ? `radial-gradient(circle at 18% 8%, color-mix(in srgb, ${accent} ${Math.round(glowPct * 0.45)}%, transparent), transparent 55%), radial-gradient(circle at 86% 90%, color-mix(in srgb, ${accent} ${Math.round(glowPct * 0.28)}%, transparent), transparent 50%), ${surface['--bg-primary']}`
        : surface['--bg-primary'],
    fontFamily: resolveFontFamily(rich.typography),
    fontSize: `${rich.typography.fontSizePx}px`,
    lineHeight: String(rich.typography.lineHeight),
    letterSpacing: `${rich.typography.letterSpacingEm}em`,
    '--cw-hdr-bg': hdrBg,
    '--cw-hdr-fg': hdrFg,
    '--cw-hw': String(rich.typography.headingWeight),
    '--cw-win-r': `${r}px`,
    '--cw-cover-r': `${r === 0 ? 0 : Math.min(36, Math.round(r * 1.6))}px`,
    '--cw-card-r': `${r}px`,
    '--cw-ctrl-r': `${Math.max(0, Math.round(r * 0.72))}px`,
    '--cw-chip-r': `${r === 0 ? 0 : r >= 12 ? 999 : r * 2}px`,
    '--cw-bw': `${bw}px`,
    '--cw-pad': pad,
    '--cw-gap': gap,
    '--cw-sec-x': secX,
    '--cw-cover-h': coverH,
    '--cw-shadow-card': shadowCard,
    '--cw-shadow-hero': shadowHero,
  } as CSSProperties;
}

export function computeBlockStyle(blk: WindowBlock): CSSProperties {
  const s = blk.style;
  if (!s) return {};
  const css: CSSProperties = {};
  if (s.align) css.textAlign = s.align;
  if (s.bgColor) css.backgroundColor = s.bgColor;
  if (s.textColor) css.color = s.textColor;
  if (s.borderColor) css.borderColor = s.borderColor;
  if (typeof s.borderWidthPx === 'number') {
    css.borderStyle = s.borderWidthPx > 0 ? 'solid' : 'none';
    css.borderWidth = `${s.borderWidthPx}px`;
  }
  if (typeof s.radiusPx === 'number') css.borderRadius = `${s.radiusPx}px`;
  if (typeof s.paddingPx === 'number') css.padding = `${s.paddingPx}px`;
  if (typeof s.marginTopPx === 'number') css.marginTop = `${s.marginTopPx}px`;
  if (typeof s.marginBottomPx === 'number') css.marginBottom = `${s.marginBottomPx}px`;
  if (typeof s.fontSizePx === 'number') css.fontSize = `${s.fontSizePx}px`;
  if (s.shadow === 'sm') css.boxShadow = '0 2px 8px rgba(0,0,0,0.12)';
  if (s.shadow === 'md') css.boxShadow = '0 8px 20px rgba(0,0,0,0.18)';
  if (s.shadow === 'lg') css.boxShadow = '0 14px 32px rgba(0,0,0,0.28)';
  if (s.shadow === 'none') css.boxShadow = 'none';
  return css;
}

export function mergeWindowRich(raw?: Partial<WindowRichConfig>): WindowRichConfig {
  const base = structuredClone(DEFAULT_WINDOW_RICH);
  if (!raw || typeof raw !== 'object') return base;
  const validSkin: WindowDesignSkin =
    raw.skin === 'bottom-bar' || raw.skin === 'side-drawer' || raw.skin === 'back-stack' || raw.skin === 'bottom-sheet'
      ? raw.skin
      : 'bottom-bar';
  const validHeaderStyle: WindowHeaderStyle =
    raw.headerStyle === 'flat' || raw.headerStyle === 'glass' ? raw.headerStyle : 'brand';
  return {
    ...base,
    ...raw,
    skin: validSkin,
    headerStyle: validHeaderStyle,
    themeMode: raw.themeMode === 'light' ? 'light' : 'dark',
    darkBgColor: typeof raw.darkBgColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.darkBgColor) ? raw.darkBgColor : base.darkBgColor,
    lightBgColor: typeof raw.lightBgColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.lightBgColor) ? raw.lightBgColor : base.lightBgColor,
    brandColor: typeof raw.brandColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.brandColor) ? raw.brandColor : base.brandColor,
    bgGlowPct: typeof raw.bgGlowPct === 'number' ? raw.bgGlowPct : base.bgGlowPct,
    borderStrength: typeof raw.borderStrength === 'number' ? raw.borderStrength : base.borderStrength,
    radiusPx: typeof raw.radiusPx === 'number' ? raw.radiusPx : base.radiusPx,
    coverCurvePct: typeof raw.coverCurvePct === 'number' ? Math.max(-100, Math.min(100, raw.coverCurvePct)) : base.coverCurvePct,
    logoAlign: raw.logoAlign === 'left' || raw.logoAlign === 'right' ? raw.logoAlign : 'center',
    showHeaderBack: typeof raw.showHeaderBack === 'boolean' ? raw.showHeaderBack : base.showHeaderBack,
    navMode: raw.navMode === 'chat-only' ? 'chat-only' : 'multi-page',
    typography: { ...base.typography, ...(raw.typography ?? {}) },
    pages: (() => {
      const incoming = Array.isArray(raw.pages) && raw.pages.length > 0 ? raw.pages : base.pages;
      const rawHome = incoming.find((p) => p.kind === 'home');
      const rawChat = incoming.find((p) => p.kind === 'chat');
      const fixedHome: WindowPageItem = {
        ...base.pages[0],
        ...(rawHome ?? {}),
        id: rawHome?.id || 'home',
        kind: 'home',
        label: 'Home',
        icon: 'home',
        enabled: true,
      };
      const fixedChat: WindowPageItem = {
        ...base.pages[1],
        ...(rawChat ?? {}),
        id: rawChat?.id || 'chat',
        kind: 'chat',
        label: 'Chat',
        icon: 'message',
        enabled: true,
      };
      const rest = incoming
        .filter((p) => p.kind !== 'home' && p.kind !== 'chat')
        .slice(0, MAX_WIDGET_PAGES - 2);
      return [fixedHome, fixedChat, ...rest];
    })(),
    home: {
      shortcuts: Array.isArray(raw.home?.shortcuts) ? raw.home.shortcuts : base.home.shortcuts,
      banners: Array.isArray(raw.home?.banners) ? raw.home.banners.filter((u): u is string => typeof u === 'string' && u.length > 0) : base.home.banners,
      bannerAutoSlide: typeof raw.home?.bannerAutoSlide === 'boolean' ? raw.home.bannerAutoSlide : base.home.bannerAutoSlide,
      bannerIntervalSec: typeof raw.home?.bannerIntervalSec === 'number' ? Math.max(2, Math.min(15, raw.home.bannerIntervalSec)) : base.home.bannerIntervalSec,
      bannerTransitionMs: typeof raw.home?.bannerTransitionMs === 'number' ? Math.max(500, Math.min(2500, raw.home.bannerTransitionMs)) : base.home.bannerTransitionMs,
      bannerEffect: raw.home?.bannerEffect === 'slide' || raw.home?.bannerEffect === 'zoom' ? raw.home.bannerEffect : 'fade',
      bannerIndicatorPos: raw.home?.bannerIndicatorPos === 'top-left' || raw.home?.bannerIndicatorPos === 'bottom' ? raw.home.bannerIndicatorPos : 'auto',
      bannerIndicatorStyle: raw.home?.bannerIndicatorStyle === 'line' ? 'line' : 'dots',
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
