import { useEffect, useId, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { LEAD_FIELD_OPTIONS, type LeadFieldKey, type WidgetStudioConfig } from './types';
import { computeBlockStyle, computeCoverClipPath, getCoverApexRatio } from './window/windowTypes';
import { BannerIndicators, BannerSlideLayers } from './window/BannerSlides';
import { ElementorBlockView } from './window/elementor/ElementorBlocks';

import type { ChatWindowAttachment } from '@cluaiz/ui/chat';

export interface PreviewMessage {
    id: string;
    role: 'assistant' | 'user' | 'system';
    text: string;
    time?: string;
    attachments?: ChatWindowAttachment[];
    reactions?: string[];
}

function dynamicGreetingText(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

export function ChatView({
    config,
    messages,
    draft,
    typing,
    handoffActive,
    onDraftChange,
    onSend,
    onQuickReply,
    onRequestHandoff,
}: {
    config: WidgetStudioConfig;
    messages: PreviewMessage[];
    draft: string;
    typing: boolean;
    handoffActive: boolean;
    onDraftChange: (value: string) => void;
    onSend: () => void;
    onQuickReply: (text: string) => void;
    onRequestHandoff: () => void;
}) {
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-sm overflow-y-auto p-md">
                {messages.map(msg => {
                    if (msg.role === 'system') {
                        return (
                            <div
                                key={msg.id}
                                className="self-center rounded-full bg-[var(--bg-secondary)] px-sm py-xs text-2xs text-[var(--text-muted)]"
                            >
                                {msg.text}
                            </div>
                        );
                    }
                    const isUser = msg.role === 'user';
                    return (
                        <div
                            key={msg.id}
                            className={`max-w-[85%] rounded-lg px-md py-sm text-xs leading-relaxed ${
                                isUser
                                    ? 'self-end bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                    : 'self-start bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                            }`}
                        >
                            {msg.text}
                        </div>
                    );
                })}
                {typing && (
                    <div className="self-start rounded-lg bg-[var(--bg-tertiary)] px-md py-sm text-xs text-[var(--text-muted)]">
                        Typing…
                    </div>
                )}
                {messages.length <= 1 && config.content.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-xs pt-xs">
                        {config.content.quickReplies.map((reply, idx) => (
                            <Button
                                key={`${reply}-${idx}`}
                                variant="outline"
                                size="sm"
                                onClick={() => onQuickReply(reply)}
                            >
                                {reply}
                            </Button>
                        ))}
                    </div>
                )}
            </div>

            {config.window.allowHumanHandoff && config.behavior.mode === 'ai-and-human' && !handoffActive && (
                <div className="flex items-center justify-between border-t border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xs text-xs text-[var(--text-muted)]">
                    <span>Need a person?</span>
                    <Button variant="ghost" size="sm" onClick={onRequestHandoff}>
                        Talk to a human
                    </Button>
                </div>
            )}

            <form
                onSubmit={event => {
                    event.preventDefault();
                    onSend();
                }}
                className="flex items-center gap-xs border-t border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm"
            >
                {config.window.allowAttachments && (
                    <IconButton size="xs" disabled aria-label="Attachments enabled in preview">
                        <Icons.Plus size={14} aria-hidden="true" />
                    </IconButton>
                )}
                <div className="min-w-0 flex-1">
                    <Input
                        sizeVariant="sm"
                        value={draft}
                        onChange={event => onDraftChange(event.target.value)}
                        placeholder={config.identity.placeholder || 'Write a message…'}
                        aria-label="Preview message"
                    />
                </div>
                <Button
                    type="submit"
                    size="sm"
                    disabled={!draft.trim()}
                    aria-label="Send preview message"
                >
                    <Icons.Send size={14} aria-hidden="true" />
                </Button>
            </form>
        </div>
    );
}

export function FaqView({
    config,
    expandedId,
    search,
    onSearchChange,
    onToggle,
    onStartChat,
}: {
    config: WidgetStudioConfig;
    expandedId: string | null;
    search: string;
    onSearchChange: (value: string) => void;
    onToggle: (id: string) => void;
    onStartChat?: () => void;
}) {
    const richFaq = config.window.rich.faq;
    const q = richFaq.showSearch ? search.trim().toLowerCase() : '';
    const list = config.content.faqs.filter(
        item => !q || item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q),
    );
    return (
        <div className="flex flex-1 flex-col gap-sm overflow-y-auto p-md">
            {(richFaq.title || richFaq.description) && (
                <div className="flex flex-col gap-xs">
                    {richFaq.title && <h4 className="text-sm font-semibold text-[var(--text-primary)]">{richFaq.title}</h4>}
                    {richFaq.description && <p className="text-xs text-[var(--text-secondary)]">{richFaq.description}</p>}
                </div>
            )}
            {richFaq.showSearch && (
                <Input
                    sizeVariant="sm"
                    value={search}
                    onChange={event => onSearchChange(event.target.value)}
                    placeholder="Search FAQs…"
                    aria-label="Search FAQs"
                />
            )}
            {list.length === 0 ? (
                <p className="py-lg text-center text-xs text-[var(--text-muted)]">
                    {config.content.faqs.length === 0 ? 'Add FAQs in Content.' : 'No matching FAQs.'}
                </p>
            ) : (
                <div className="flex flex-col gap-xs">
                    {list.map(faq => {
                        const open = expandedId === faq.id;
                        return (
                            <div
                                key={faq.id}
                                className="overflow-hidden rounded-lg bg-[var(--bg-secondary)]"
                            >
                                <button
                                    type="button"
                                    onClick={() => onToggle(faq.id)}
                                    className="state-layer flex w-full items-center justify-between gap-sm px-md py-sm text-left text-xs font-medium text-[var(--text-primary)]"
                                >
                                    <span>{faq.question}</span>
                                    <Icons.ChevronDown
                                        size={14}
                                        aria-hidden="true"
                                        className={`shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
                                    />
                                </button>
                                {open && (
                                    <div className="border-t border-[var(--border-color)] px-md py-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                                        {faq.answer}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            {richFaq.showChatCta && onStartChat && (
                <Button size="sm" variant="outline" className="mt-auto w-full justify-center" onClick={onStartChat}>
                    {richFaq.ctaText || 'Still need help? Start a chat'}
                </Button>
            )}
        </div>
    );
}

export function FormView({
    config,
    submitted,
    onSubmit,
    onReset,
}: {
    config: WidgetStudioConfig;
    submitted: boolean;
    onSubmit: (values: Record<string, string>) => void;
    onReset: () => void;
}) {
    const richForm = config.window.rich.form;
    const activeFields = LEAD_FIELD_OPTIONS.filter(opt => config.content.leadFields.includes(opt.key));
    if (submitted) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-sm p-lg text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
                    <Icons.Check size={18} aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {richForm.thankYouTitle || 'Preview lead captured'}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                    {richForm.thankYouMessage || 'On your live website, this creates a CRM lead in the Cluaiz App.'}
                </p>
                <Button size="sm" variant="outline" onClick={onReset}>Reset form</Button>
            </div>
        );
    }
    return (
        <form
            className="flex flex-1 flex-col gap-sm overflow-y-auto p-md"
            onSubmit={event => {
                event.preventDefault();
                const fd = new FormData(event.currentTarget);
                const out: Record<string, string> = {};
                fd.forEach((v, k) => { out[k] = String(v); });
                onSubmit(out);
            }}
        >
            {(richForm.title || richForm.subtitle) && (
                <div className="flex flex-col gap-xs">
                    {richForm.title && <h4 className="text-sm font-semibold text-[var(--text-primary)]">{richForm.title}</h4>}
                    <p className="text-xs text-[var(--text-secondary)]">
                        {richForm.subtitle || config.identity.offlineMessage || 'Leave your details and our team will reply.'}
                    </p>
                </div>
            )}
            {activeFields.map((field: { key: LeadFieldKey; label: string; placeholder: string; required?: boolean }) => (
                <Input
                    key={field.key}
                    name={field.key}
                    sizeVariant="sm"
                    label={field.label}
                    labelPosition="stacked"
                    placeholder={field.placeholder}
                    required={field.required}
                />
            ))}
            <TextArea
                name="message"
                sizeVariant="sm"
                rows={2}
                label="Message"
                labelPosition="stacked"
                placeholder="How can we help?"
            />
            <Button type="submit" size="sm" className="mt-xs justify-center">
                {richForm.submitLabel || 'Send details (preview)'}
            </Button>
        </form>
    );
}

export function AboutView({ config }: { config: WidgetStudioConfig }) {
    const about = config.window.rich.about;
    return (
        <div className="flex flex-1 flex-col gap-md overflow-y-auto p-md">
            <div className="flex flex-col gap-xs rounded-lg bg-[var(--bg-secondary)] p-md">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    {config.identity.name || 'Support Assistant'}
                </h4>
                {about.tagline && <p className="text-xs font-medium text-[var(--accent-color)]">{about.tagline}</p>}
                {about.description && <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{about.description}</p>}
            </div>

            {about.highlights.length > 0 && (
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-muted)]">Highlights</span>
                    <div className="grid grid-cols-1 gap-xs">
                        {about.highlights.map(hl => (
                            <div key={hl.id} className="rounded-lg bg-[var(--bg-secondary)] p-sm">
                                <div className="text-xs font-semibold text-[var(--text-primary)]">{hl.title}</div>
                                {hl.desc && <div className="mt-xs text-2xs text-[var(--text-secondary)]">{hl.desc}</div>}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {(about.email || about.phone || about.website || about.address) && (
                <div className="flex flex-col gap-xs rounded-lg bg-[var(--bg-secondary)] p-md text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">Contact</span>
                    {about.email && <div>Email: {about.email}</div>}
                    {about.phone && <div>Phone: {about.phone}</div>}
                    {about.website && <div className="truncate">Website: {about.website}</div>}
                    {about.address && <div>{about.address}</div>}
                </div>
            )}
        </div>
    );
}

export function UpdatesView({ config }: { config: WidgetStudioConfig }) {
    const updates = config.window.rich.updates;
    return (
        <div className="flex flex-1 flex-col gap-sm overflow-y-auto p-md">
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">{updates.title || 'What’s new'}</h4>
            {updates.items.map(up => (
                <div key={up.id} className="flex flex-col gap-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                    <span className="text-2xs text-[var(--text-muted)]">{up.date}</span>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">{up.title}</span>
                    {up.body && <span className="text-xs text-[var(--text-secondary)]">{up.body}</span>}
                </div>
            ))}
        </div>
    );
}

export function BlocksView({
    config,
    blocks,
    onStartChat,
    onQuickReply,
    onOpenFaq,
    onOpenForm,
    onOpenAbout,
    onOpenPage,
    selectedBlockId = null,
    onSelectBlock,
}: {
    config: WidgetStudioConfig;
    blocks: import('./window/windowTypes').WindowBlock[];
    onStartChat: () => void;
    onQuickReply: (text: string) => void;
    onOpenFaq: (id: string) => void;
    onOpenForm: () => void;
    onOpenAbout: () => void;
    onOpenPage?: (pageId: string) => void;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string) => void;
}) {
    const { home, about } = config.window.rich;
    const [magic, setMagic] = useState('');
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [feedbackSent, setFeedbackSent] = useState(false);
    const [bannerState, setBannerState] = useState({ idx: 0, prev: -1 });
    const [bannerPaused, setBannerPaused] = useState(false);
    const clipId = `cw-cv-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const banners = home.banners ?? [];
    const intervalMs = Math.max(2, Math.min(15, home.bannerIntervalSec || 6)) * 1000;

    useEffect(() => {
        if (bannerState.idx >= banners.length && banners.length > 0) setBannerState({ idx: 0, prev: -1 });
    }, [banners.length, bannerState.idx]);

    useEffect(() => {
        if (!home.bannerAutoSlide || banners.length < 2 || bannerPaused) return;
        const t = window.setInterval(
            () => setBannerState(s => ({ prev: s.idx % banners.length, idx: (s.idx + 1) % banners.length })),
            intervalMs,
        );
        return () => window.clearInterval(t);
    }, [home.bannerAutoSlide, banners.length, intervalMs, bannerPaused]);

    const botName = config.identity.name || 'Cluaiz Assistant';
    const botTagline = config.identity.subtitle || 'Online • Typically replies in seconds';
    const initial = botName.trim().slice(0, 1).toUpperCase() || 'C';
    const curveVal = config.window.rich.coverCurvePct ?? -40;
    const curvePath = computeCoverClipPath(curveVal);
    const apexRatio = getCoverApexRatio(curveVal);
    const logoAlign = config.window.rich.logoAlign || 'center';
    const avPosStyle =
        logoAlign === 'left'
            ? { left: 'var(--cw-sec-x, 1.15rem)', right: 'auto', transform: 'translate(0, -50%)' }
            : logoAlign === 'right'
                ? { left: 'auto', right: 'var(--cw-sec-x, 1.15rem)', transform: 'translate(0, -50%)' }
                : { left: '50%', right: 'auto', transform: 'translate(-50%, -50%)' };
    const brandTextAlign = logoAlign === 'left' ? 'text-left' : logoAlign === 'right' ? 'text-right' : 'text-center';

    const runBlockAction = (blk: import('./window/windowTypes').WindowBlock, payload?: Record<string, string>) => {
        const act = blk.action;
        if (!act || act.type === 'none') {
            if (payload?.date) onQuickReply(`I want to book for ${payload.date}`);
            else onStartChat();
            return;
        }
        if (act.type === 'chat') {
            const msg = payload?.date ? `${act.value || 'I want to book a call'} (${payload.date})` : act.value || blk.title || 'Hello';
            onQuickReply(msg);
        } else if (act.type === 'page' && act.value) {
            onOpenPage?.(act.value);
        } else if (act.type === 'url' && act.value) {
            window.open(act.value, '_blank', 'noopener,noreferrer');
        }
    };

    const wrapBlock = (blk: import('./window/windowTypes').WindowBlock, node: React.ReactNode) => {
        if (!node) return null;
        const isSel = selectedBlockId === blk.id;
        return (
            <div
                key={blk.id}
                data-block-id={blk.id}
                data-block-kind={blk.kind}
                onClick={onSelectBlock ? e => { e.stopPropagation(); onSelectBlock(blk.id); } : undefined}
                className={`group/el relative ${onSelectBlock ? 'cursor-pointer' : ''} ${
                    isSel ? 'outline outline-2 -outline-offset-2 outline-[var(--accent-color)]' : onSelectBlock ? 'hover:outline hover:outline-1 hover:outline-dashed hover:-outline-offset-1 hover:outline-[var(--accent-color)]' : ''
                }`}
                style={computeBlockStyle(blk)}
            >
                {onSelectBlock && (
                    <span
                        className={`pointer-events-none absolute right-1 top-0.5 z-30 rounded bg-[var(--accent-color)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--accent-contrast)] transition-opacity ${
                            isSel ? 'opacity-100' : 'opacity-0 group-hover/el:opacity-100'
                        }`}
                    >
                        {blk.kind}
                    </span>
                )}
                {node}
            </div>
        );
    };

    return (
        <div
            className="flex flex-1 flex-col overflow-y-auto text-[var(--text-primary)]"
            style={{ background: 'var(--cw-glow-bg, var(--bg-primary))', paddingBottom: 'var(--cw-pad, 0.85rem)' }}
        >
            <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true">
                <defs>
                    <clipPath id={clipId} clipPathUnits="objectBoundingBox">
                        <path d={curvePath} />
                    </clipPath>
                </defs>
            </svg>
            {blocks.filter(b => b.enabled).map(blk => {
                if (blk.kind === 'hero') {
                    const hdrStyle = config.window.rich.headerStyle || 'brand';
                    const fallbackBg = blk.bgMode === 'image' && blk.imageUrl ? blk.imageUrl : '';
                    const slideList = banners.length > 0 ? banners : fallbackBg ? [fallbackBg] : [];
                    const coverStyle =
                        slideList.length > 0
                            ? {}
                            : hdrStyle === 'flat'
                                ? { background: 'var(--bg-secondary)', borderBottom: 'var(--cw-bw, 1px) solid var(--border-color)' }
                                : hdrStyle === 'glass'
                                    ? { background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent-color) 42%, transparent), color-mix(in srgb, var(--bg-secondary) 55%, transparent))', backdropFilter: 'blur(20px)', borderBottom: 'var(--cw-bw, 1px) solid var(--border-color)' }
                                    : { background: 'linear-gradient(135deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 62%, #6d28d9))' };
                    return wrapBlock(blk, (
                        <div className="relative">
                            <div
                                className="relative"
                                style={{ height: 'var(--cw-cover-h, 7.25rem)' }}
                                onMouseEnter={() => setBannerPaused(true)}
                                onMouseLeave={() => setBannerPaused(false)}
                            >
                                <div
                                    className="relative h-full w-full overflow-hidden"
                                    style={{
                                        ...coverStyle,
                                        clipPath: `url(#${clipId})`,
                                        WebkitClipPath: `url(#${clipId})`,
                                        boxShadow: 'var(--cw-shadow-hero, none)',
                                    }}
                                >
                                    {slideList.length > 0 ? (
                                        <BannerSlideLayers
                                            banners={slideList}
                                            activeIdx={bannerState.idx}
                                            prevIdx={bannerState.prev}
                                            effect={home.bannerEffect || 'fade'}
                                            transitionMs={home.bannerTransitionMs || 1200}
                                        />
                                    ) : hdrStyle !== 'flat' && (
                                        <>
                                            <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
                                            <div className="absolute right-6 top-4 h-20 w-20 rounded-full bg-white/15 blur-xl" />
                                        </>
                                    )}
                                </div>
                                <BannerIndicators
                                    count={banners.length}
                                    activeIdx={bannerState.idx}
                                    indicatorPos={home.bannerIndicatorPos || 'auto'}
                                    indicatorStyle={home.bannerIndicatorStyle || 'dots'}
                                    coverCurvePct={curveVal}
                                    logoAlign={logoAlign}
                                    onSelect={next => setBannerState(s => ({ prev: s.idx, idx: next }))}
                                />
                                <div
                                    className="absolute z-10 transition-[top,left,right,transform] duration-150"
                                    style={{ top: `${Math.round(apexRatio * 1000) / 10}%`, ...avPosStyle }}
                                >
                                    <div className="relative rounded-full bg-[var(--bg-primary)] p-1" style={{ boxShadow: 'var(--cw-shadow-card, none)' }}>
                                        <div
                                            className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[var(--bg-secondary)] font-extrabold text-[var(--accent-color)]"
                                            style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)', fontSize: '2.3em' }}
                                        >
                                            {about.logoUrl ? <img src={about.logoUrl} alt={botName} className="h-full w-full object-cover" /> : initial}
                                        </div>
                                        <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-[3px] border-[var(--bg-primary)] bg-emerald-500" />
                                    </div>
                                </div>
                            </div>
                            {logoAlign !== 'center' && (
                                <div
                                    className={`flex min-h-[2.65rem] items-center gap-sm pt-2 ${logoAlign === 'right' ? 'justify-start' : 'justify-end'}`}
                                    style={{ paddingLeft: 'var(--cw-sec-x, 1.15rem)', paddingRight: 'var(--cw-sec-x, 1.15rem)' }}
                                >
                                    <button
                                        type="button"
                                        onClick={onStartChat}
                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[var(--accent-color)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-contrast)]"
                                        style={{ boxShadow: 'var(--cw-shadow-card, none)' }}
                                    >
                                        <Icons.MessageCircle size={13} aria-hidden="true" />
                                        <span>{blk.ctaLabel?.trim() || 'Start chat'}</span>
                                        <Icons.ArrowRight size={13} aria-hidden="true" />
                                    </button>
                                </div>
                            )}
                            <div
                                className={brandTextAlign}
                                style={{ padding: `${logoAlign === 'center' ? '2.8rem' : '0.55rem'} var(--cw-sec-x, 1.15rem) var(--cw-gap, 0.5rem)` }}
                            >
                                <h1 className="font-bold leading-tight text-[var(--text-primary)]" style={{ fontSize: '1.55em' }}>{blk.title || botName}</h1>
                                <p className="mt-0.5 font-medium text-[var(--text-secondary)]" style={{ fontSize: '0.92em' }}>{blk.subtitle || botTagline}</p>
                                {blk.showDynamicGreeting !== false && (
                                    <p className="mt-sm font-bold uppercase tracking-wider text-[var(--accent-color)]" style={{ fontSize: '0.82em' }}>
                                        {dynamicGreetingText()} 👋
                                    </p>
                                )}
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'ask') {
                    return wrapBlock(blk, (
                        <div style={{ padding: 'var(--cw-gap, 0.65rem) var(--cw-sec-x, 1.15rem)' }}>
                            <form
                                className="flex items-center gap-xs bg-[var(--bg-secondary)] py-1.5 pl-md pr-1.5"
                                style={{
                                    borderRadius: 'var(--cw-ctrl-r, 12px)',
                                    border: 'var(--cw-bw, 1px) solid var(--border-color)',
                                    boxShadow: 'var(--cw-shadow-card, none)',
                                }}
                                onSubmit={e => {
                                    e.preventDefault();
                                    if (!magic.trim()) { onStartChat(); return; }
                                    onQuickReply(magic);
                                    setMagic('');
                                }}
                            >
                                <Icons.Search size={16} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                                <input
                                    type="text"
                                    value={magic}
                                    onChange={e => setMagic(e.target.value)}
                                    placeholder={blk.subtitle || config.identity.placeholder || 'Ask anything…'}
                                    className="min-w-0 flex-1 bg-transparent py-1.5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                                    style={{ fontSize: '0.95em' }}
                                />
                                <button
                                    type="submit"
                                    aria-label="Send question"
                                    className="flex h-8 w-8 items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)]"
                                    style={{ borderRadius: 'var(--cw-ctrl-r, 8px)' }}
                                >
                                    <Icons.ArrowRight size={16} aria-hidden="true" />
                                </button>
                            </form>
                            {home.shortcuts.length > 0 && (
                                <div className="mt-sm flex flex-wrap justify-center gap-xs">
                                    {home.shortcuts.map(sc => (
                                        <button
                                            key={sc.id}
                                            type="button"
                                            onClick={() => {
                                                if (sc.action === 'faq') onOpenFaq(config.content.faqs[0]?.id ?? '');
                                                else if (sc.action === 'form') onOpenForm();
                                                else if (sc.action === 'url' && sc.value) window.open(sc.value, '_blank', 'noopener,noreferrer');
                                                else onQuickReply(sc.value || sc.label);
                                            }}
                                            className="bg-[var(--bg-secondary)] px-3 py-1 font-medium text-[var(--text-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]"
                                            style={{
                                                borderRadius: 'var(--cw-chip-r, 999px)',
                                                border: 'var(--cw-bw, 1px) solid var(--border-color)',
                                                fontSize: '0.84em',
                                            }}
                                        >
                                            {sc.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ));
                }
                if (blk.kind === 'shortcuts') {
                    const mode = blk.layout ?? 'bento';
                    if (mode === 'grid' || mode === 'list') {
                        return wrapBlock(blk, (
                            <div style={{ padding: 'var(--cw-gap, 0.5rem) var(--cw-sec-x, 1.15rem) var(--cw-pad, 0.95rem)' }}>
                                {blk.title && <div className="mb-xs font-bold uppercase tracking-wider text-[var(--text-muted)]" style={{ fontSize: '0.78em' }}>{blk.title}</div>}
                                <div className={mode === 'grid' ? 'grid grid-cols-3 gap-2' : 'flex flex-col gap-2'}>
                                    <button type="button" onClick={onOpenAbout} className="flex flex-col items-start gap-0.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 text-left hover:border-[var(--accent-color)]">
                                        <Icons.User size={15} className="text-[var(--accent-color)]" aria-hidden="true" />
                                        <span className="text-xs font-bold text-[var(--text-primary)]">About Us</span>
                                    </button>
                                    <button type="button" onClick={() => onOpenFaq(config.content.faqs[0]?.id ?? '')} className="flex flex-col items-start gap-0.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 text-left hover:border-[var(--accent-color)]">
                                        <Icons.HelpCircle size={15} className="text-purple-400" aria-hidden="true" />
                                        <span className="text-xs font-bold text-[var(--text-primary)]">Help Center</span>
                                    </button>
                                    <button type="button" onClick={onOpenForm} className="flex flex-col items-start gap-0.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 text-left hover:border-[var(--accent-color)]">
                                        <Icons.FileText size={15} className="text-pink-400" aria-hidden="true" />
                                        <span className="text-xs font-bold text-[var(--text-primary)]">Contact Us</span>
                                    </button>
                                </div>
                            </div>
                        ));
                    }
                    return wrapBlock(blk, (
                        <div style={{ padding: 'var(--cw-gap, 0.5rem) var(--cw-sec-x, 1.15rem) var(--cw-pad, 0.95rem)' }}>
                            <div className="grid grid-cols-2 grid-rows-2" style={{ gap: 'var(--cw-gap, 0.7rem)' }}>
                                <button
                                    type="button"
                                    onClick={onOpenAbout}
                                    className="relative row-span-2 flex flex-col items-start justify-between overflow-hidden text-left"
                                    style={{
                                        padding: 'var(--cw-pad, 1rem)',
                                        borderRadius: 'var(--cw-card-r, 16px)',
                                        boxShadow: 'var(--cw-shadow-card, none)',
                                        background: 'linear-gradient(145deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 65%, #4f46e5))',
                                        color: 'var(--accent-contrast)',
                                    }}
                                >
                                    <span className="flex h-11 w-11 items-center justify-center bg-white/20 backdrop-blur" style={{ borderRadius: 'var(--cw-ctrl-r, 12px)' }}>
                                        <Icons.User size={22} aria-hidden="true" />
                                    </span>
                                    <div className="mt-lg">
                                        <div className="font-bold" style={{ fontSize: '1.25em' }}>About Us</div>
                                        <div className="mt-0.5 opacity-90" style={{ fontSize: '0.86em' }}>{about.tagline || 'Discover our story & mission.'}</div>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onOpenFaq(config.content.faqs[0]?.id ?? '')}
                                    className="flex flex-col items-start justify-center gap-0.5 bg-[var(--bg-secondary)] text-left hover:border-[var(--accent-color)]"
                                    style={{
                                        padding: 'var(--cw-pad, 0.85rem)',
                                        borderRadius: 'var(--cw-card-r, 16px)',
                                        border: 'var(--cw-bw, 1px) solid var(--border-color)',
                                        boxShadow: 'var(--cw-shadow-card, none)',
                                    }}
                                >
                                    <span className="mb-1 flex h-9 w-9 items-center justify-center bg-purple-500/15 text-purple-400" style={{ borderRadius: 'var(--cw-ctrl-r, 10px)' }}>
                                        <Icons.HelpCircle size={18} aria-hidden="true" />
                                    </span>
                                    <span className="font-bold text-[var(--text-primary)]" style={{ fontSize: '0.98em' }}>Help Center</span>
                                    <span className="text-[var(--text-muted)]" style={{ fontSize: '0.82em' }}>Browse FAQs</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={onOpenForm}
                                    className="flex flex-col items-start justify-center gap-0.5 bg-[var(--bg-secondary)] text-left hover:border-[var(--accent-color)]"
                                    style={{
                                        padding: 'var(--cw-pad, 0.85rem)',
                                        borderRadius: 'var(--cw-card-r, 16px)',
                                        border: 'var(--cw-bw, 1px) solid var(--border-color)',
                                        boxShadow: 'var(--cw-shadow-card, none)',
                                    }}
                                >
                                    <span className="mb-1 flex h-9 w-9 items-center justify-center bg-pink-500/15 text-pink-400" style={{ borderRadius: 'var(--cw-ctrl-r, 10px)' }}>
                                        <Icons.FileText size={18} aria-hidden="true" />
                                    </span>
                                    <span className="font-bold text-[var(--text-primary)]" style={{ fontSize: '0.98em' }}>Contact Us</span>
                                    <span className="text-[var(--text-muted)]" style={{ fontSize: '0.82em' }}>Drop a line</span>
                                </button>
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'highlights' && about.highlights.length > 0) {
                    return wrapBlock(blk, (
                        <div style={{ padding: '0 var(--cw-sec-x, 1.15rem) var(--cw-pad, 0.9rem)' }}>
                            <div className="mb-xs font-bold uppercase tracking-wider text-[var(--text-muted)]" style={{ fontSize: '0.78em' }}>{blk.title || 'Highlights'}</div>
                            <div className="flex flex-col" style={{ gap: 'var(--cw-gap, 0.5rem)' }}>
                                {about.highlights.map(hl => (
                                    <div
                                        key={hl.id}
                                        className="flex items-center gap-sm bg-[var(--bg-secondary)]"
                                        style={{
                                            padding: 'var(--cw-pad, 0.7rem)',
                                            borderRadius: 'var(--cw-card-r, 14px)',
                                            border: 'var(--cw-bw, 1px) solid var(--border-color)',
                                            boxShadow: 'var(--cw-shadow-card, none)',
                                        }}
                                    >
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--bg-tertiary)] text-[var(--accent-color)]" style={{ borderRadius: 'var(--cw-ctrl-r, 10px)' }}>
                                            <Icons.Sparkles size={16} aria-hidden="true" />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="truncate font-bold text-[var(--text-primary)]" style={{ fontSize: '0.96em' }}>{hl.title}</div>
                                            {hl.desc && <div className="truncate text-[var(--text-secondary)]" style={{ fontSize: '0.86em' }}>{hl.desc}</div>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'faqs' && config.content.faqs.length > 0) {
                    return wrapBlock(blk, (
                        <div className="px-lg py-xs">
                            <div className="mb-xs flex items-center justify-between">
                                <span className="text-xs font-bold text-[var(--text-primary)]">{blk.title || 'Popular Questions'}</span>
                                <button type="button" onClick={() => onOpenFaq(config.content.faqs[0]?.id ?? '')} className="text-2xs font-semibold text-[var(--accent-color)]">View all</button>
                            </div>
                            <div className="flex flex-col gap-xs">
                                {config.content.faqs.slice(0, 4).map(faq => (
                                    <button key={faq.id} type="button" onClick={() => onOpenFaq(faq.id)} className="flex items-center justify-between gap-sm rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-left text-xs text-[var(--text-primary)] hover:border-[var(--accent-color)]">
                                        <span className="truncate">{faq.question}</span>
                                        <Icons.ArrowRight size={13} className="shrink-0 opacity-60" aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'rating') {
                    return wrapBlock(blk, (
                        <div className="px-lg py-xs">
                            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md text-center">
                                <h3 className="text-sm font-bold text-[var(--text-primary)]">{blk.title || 'Rate Your Experience'}</h3>
                                <p className="mb-sm text-2xs text-[var(--text-secondary)]">We value your feedback!</p>
                                <div className="mb-sm flex justify-center gap-xs">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button key={star} type="button" onMouseEnter={() => setHoverRating(star)} onMouseLeave={() => setHoverRating(0)} onClick={() => setRating(star)} className={star <= (hoverRating || rating) ? 'text-amber-400' : 'text-[var(--text-muted)]'}>★</button>
                                    ))}
                                </div>
                                {feedbackSent ? (
                                    <p className="text-xs font-semibold text-emerald-500">Thanks for your feedback!</p>
                                ) : (
                                    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-xs">
                                        <textarea rows={2} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="How can we improve?" className="w-full resize-none bg-transparent text-xs text-[var(--text-primary)] focus:outline-none" />
                                        <div className="flex justify-end">
                                            <button type="button" onClick={() => setFeedbackSent(true)} className="rounded-lg bg-[var(--accent-color)] px-sm py-1 text-2xs font-bold text-[var(--accent-contrast)]">Send</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'banner' || blk.kind === 'text') {
                    return wrapBlock(blk, (
                        <div className="px-lg py-xs">
                            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                                {blk.title && <div className="text-xs font-bold text-[var(--text-primary)]">{blk.title}</div>}
                                {blk.subtitle && <p className="mt-0.5 text-2xs text-[var(--text-secondary)]">{blk.subtitle}</p>}
                                {blk.body && <p className="mt-xs text-2xs text-[var(--text-secondary)]">{blk.body}</p>}
                            </div>
                        </div>
                    ));
                }
                if (blk.kind === 'heading' || blk.kind === 'badge' || blk.kind === 'image' || blk.kind === 'video' || blk.kind === 'button' || blk.kind === 'calendar' || blk.kind === 'sdk_form' || blk.kind === 'divider' || blk.kind === 'spacer') {
                    return wrapBlock(blk, <ElementorBlockView blk={blk} onRunAction={runBlockAction} />);
                }
                return null;
            })}
        </div>
    );
}
