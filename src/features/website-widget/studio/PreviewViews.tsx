import { useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { LEAD_FIELD_OPTIONS, type LeadFieldKey, type WidgetStudioConfig } from './types';

export interface PreviewMessage {
    id: string;
    role: 'assistant' | 'user' | 'system';
    text: string;
    time?: string;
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
}: {
    config: WidgetStudioConfig;
    blocks: import('./window/windowTypes').WindowBlock[];
    onStartChat: () => void;
    onQuickReply: (text: string) => void;
    onOpenFaq: (id: string) => void;
    onOpenForm: () => void;
    onOpenAbout: () => void;
}) {
    const { home, about, skin } = config.window.rich;
    const [magic, setMagic] = useState('');
    const [rating, setRating] = useState(0);
    const isClassic = skin === 'classic';
    const isMinimal = skin === 'minimal';
    const isGlass = skin === 'glass';
    const isBold = skin === 'bold';
    const padX = isClassic || isBold ? 'px-md' : '';

    return (
        <div
            className={`flex flex-1 flex-col overflow-y-auto pb-md ${
                isClassic || isBold ? 'gap-md' : 'gap-md p-md'
            }`}
        >
            {blocks.filter(b => b.enabled).map(blk => {
                if (blk.kind === 'hero') {
                    if (isMinimal) {
                        return (
                            <div key={blk.id} className="flex flex-col items-start gap-sm pb-xs pt-sm">
                                {blk.showDynamicGreeting !== false && (
                                    <span className="text-2xs font-medium uppercase tracking-widest text-[var(--text-muted)]">
                                        {dynamicGreetingText()}
                                    </span>
                                )}
                                <p className="text-2xl font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
                                    {blk.title || config.identity.name || 'How can we help?'}
                                </p>
                                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                                    {blk.subtitle || config.identity.greeting}
                                </p>
                                <button
                                    type="button"
                                    onClick={onStartChat}
                                    className="mt-xs inline-flex items-center gap-sm rounded-full bg-[var(--accent-color)] px-md py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                                >
                                    <Icons.MessageSquare size={14} aria-hidden="true" />
                                    <span>Start a conversation</span>
                                    <Icons.ArrowRight size={13} aria-hidden="true" />
                                </button>
                            </div>
                        );
                    }
                    if (isGlass) {
                        return (
                            <div
                                key={blk.id}
                                className="flex flex-col gap-xs rounded-2xl p-lg backdrop-blur-xl"
                                style={{
                                    background: 'color-mix(in srgb, var(--bg-secondary) 55%, transparent)',
                                    border: '1px solid color-mix(in srgb, var(--text-primary) 14%, transparent)',
                                }}
                            >
                                {blk.showDynamicGreeting !== false && (
                                    <span className="text-2xs font-medium uppercase tracking-wider text-[var(--accent-color)]">
                                        {dynamicGreetingText()}
                                    </span>
                                )}
                                <p className="text-xl font-semibold leading-tight text-[var(--text-primary)]">
                                    {blk.title || config.identity.name || 'How can we help?'}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)]">
                                    {blk.subtitle || config.identity.greeting}
                                </p>
                            </div>
                        );
                    }
                    if (isBold) {
                        return (
                            <div
                                key={blk.id}
                                className="flex flex-col gap-xs border-b-2 border-[var(--text-primary)] px-md pb-lg pt-sm"
                                style={{ background: 'var(--cw-hdr-bg, var(--accent-color))', color: 'var(--cw-hdr-fg, var(--accent-contrast))' }}
                            >
                                {blk.showDynamicGreeting !== false && (
                                    <span className="text-2xs font-bold uppercase tracking-widest opacity-85">
                                        {dynamicGreetingText()}
                                    </span>
                                )}
                                <p className="text-xl font-bold uppercase leading-tight tracking-wide">
                                    {blk.title || config.identity.name || 'How can we help?'}
                                </p>
                                <p className="text-xs opacity-90">{blk.subtitle || config.identity.greeting}</p>
                            </div>
                        );
                    }
                    const heroStyle =
                        blk.bgMode === 'image' && blk.imageUrl
                            ? { backgroundImage: `linear-gradient(rgba(0,0,0,0.42), rgba(0,0,0,0.58)), url(${blk.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center', color: '#ffffff' }
                            : { background: 'var(--cw-hdr-bg, var(--accent-color))', color: 'var(--cw-hdr-fg, var(--accent-contrast))' };
                    return (
                        <div key={blk.id} className="flex flex-col gap-xs rounded-b-[24px] px-md pb-9 pt-xs" style={heroStyle}>
                            {blk.showDynamicGreeting !== false && (
                                <span className="text-2xs font-medium opacity-85">{dynamicGreetingText()}</span>
                            )}
                            <p className="text-xl font-semibold leading-tight">{blk.title || config.identity.name || 'How can we help?'}</p>
                            <p className="text-xs opacity-90">{blk.subtitle || config.identity.greeting}</p>
                        </div>
                    );
                }
                if (blk.kind === 'ask') {
                    return (
                        <div key={blk.id} className={isClassic ? '-mt-9 px-md' : padX}>
                            <form
                                className={`flex items-center gap-xs px-sm py-1.5 ${
                                    isBold
                                        ? 'rounded-sm border-2 border-[var(--text-primary)] bg-[var(--bg-primary)] shadow-[3px_3px_0_var(--text-primary)]'
                                        : isGlass
                                            ? 'rounded-full border border-[var(--text-primary)]/15 bg-[var(--bg-secondary)]/65 backdrop-blur-xl'
                                            : isMinimal
                                                ? 'rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)]'
                                                : 'rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-[var(--shadow-md)]'
                                }`}
                                onSubmit={e => {
                                    e.preventDefault();
                                    if (!magic.trim()) { onStartChat(); return; }
                                    onQuickReply(magic);
                                    setMagic('');
                                }}
                            >
                                <input
                                    type="text"
                                    value={magic}
                                    onChange={e => setMagic(e.target.value)}
                                    placeholder={blk.subtitle || config.identity.placeholder || 'Ask a question…'}
                                    className="min-w-0 flex-1 bg-transparent px-xs text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                                />
                                <IconButton size="xs" type="submit" aria-label="Send quick question"><Icons.Send size={13} aria-hidden="true" /></IconButton>
                            </form>
                        </div>
                    );
                }
                if (blk.kind === 'shortcuts' && home.shortcuts.length > 0) {
                    return (
                        <div key={blk.id} className={`flex flex-col gap-xs ${padX}`}>
                            {blk.title && <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{blk.title}</span>}
                            <div
                                className={
                                    isBold
                                        ? 'grid grid-cols-2 gap-sm'
                                        : isMinimal
                                            ? 'flex flex-col divide-y divide-[var(--border-color)] border-t border-b border-[var(--border-color)]'
                                            : 'flex flex-col gap-xs'
                                }
                            >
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
                                        className={`state-layer flex items-center justify-between gap-sm text-left text-xs text-[var(--text-primary)] ${
                                            isBold
                                                ? 'rounded-sm border-2 border-[var(--text-primary)] bg-[var(--bg-secondary)] p-sm font-bold shadow-[3px_3px_0_var(--text-primary)] last:odd:col-span-2'
                                                : isMinimal
                                                    ? 'py-sm font-medium'
                                                    : isGlass
                                                        ? 'rounded-2xl border border-[var(--text-primary)]/12 bg-[var(--bg-secondary)]/55 px-md py-sm backdrop-blur-lg'
                                                        : 'rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm'
                                        }`}
                                    >
                                        <span className="flex min-w-0 flex-col">
                                            <span className="truncate font-semibold">{sc.label}</span>
                                            {sc.subtitle && !isBold && <span className="truncate text-2xs text-[var(--text-muted)]">{sc.subtitle}</span>}
                                        </span>
                                        <Icons.ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'highlights' && about.highlights.length > 0) {
                    return (
                        <div key={blk.id} className={`grid grid-cols-2 gap-sm ${padX}`}>
                            {about.highlights.slice(0, 2).map(hl => (
                                <div
                                    key={hl.id}
                                    className={`flex flex-col gap-0.5 p-sm ${
                                        isMinimal
                                            ? 'border-l-2 border-[var(--accent-color)] bg-transparent pl-sm'
                                            : isBold
                                                ? 'rounded-sm border-2 border-[var(--text-primary)] bg-[var(--bg-primary)]'
                                                : isGlass
                                                    ? 'rounded-2xl border border-[var(--text-primary)]/12 bg-[var(--bg-secondary)]/50 backdrop-blur-lg'
                                                    : 'rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]'
                                    }`}
                                >
                                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{hl.title}</div>
                                    {hl.desc && <div className="line-clamp-2 text-2xs text-[var(--text-secondary)]">{hl.desc}</div>}
                                </div>
                            ))}
                        </div>
                    );
                }
                if (blk.kind === 'faqs' && config.content.faqs.length > 0) {
                    return (
                        <div key={blk.id} className={`flex flex-col gap-xs ${padX}`}>
                            {blk.title && <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{blk.title}</span>}
                            <div className={isMinimal ? 'flex flex-col divide-y divide-[var(--border-color)] border-t border-b border-[var(--border-color)]' : 'flex flex-col gap-xs'}>
                                {config.content.faqs.slice(0, 3).map(faq => (
                                    <button
                                        key={faq.id}
                                        type="button"
                                        onClick={() => onOpenFaq(faq.id)}
                                        className={`state-layer flex items-center justify-between gap-sm text-left text-xs text-[var(--text-primary)] ${
                                            isMinimal
                                                ? 'py-sm'
                                                : isBold
                                                    ? 'rounded-sm border-2 border-[var(--text-primary)] bg-[var(--bg-secondary)] px-sm py-2 font-semibold'
                                                    : isGlass
                                                        ? 'rounded-2xl border border-[var(--text-primary)]/12 bg-[var(--bg-secondary)]/55 px-md py-sm backdrop-blur-lg'
                                                        : 'rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm'
                                        }`}
                                    >
                                        <span className="truncate">{faq.question}</span>
                                        <Icons.ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'banner' || blk.kind === 'text') {
                    return (
                        <div key={blk.id} className={padX}>
                            <div className="flex flex-col gap-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                                {blk.title && <div className="text-xs font-semibold text-[var(--text-primary)]">{blk.title}</div>}
                                {blk.subtitle && <div className="text-2xs text-[var(--text-secondary)]">{blk.subtitle}</div>}
                                {blk.body && <div className="text-xs text-[var(--text-primary)]">{blk.body}</div>}
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'contact' && (about.email || about.phone || about.website)) {
                    return (
                        <div key={blk.id} className={padX}>
                            <button type="button" onClick={onOpenAbout} className="state-layer flex w-full items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-left text-xs text-[var(--text-primary)]">
                                <span className="truncate">Contact: {about.email || about.phone || about.website}</span>
                                <Icons.ChevronRight size={14} aria-hidden="true" />
                            </button>
                        </div>
                    );
                }
                if (blk.kind === 'rating') {
                    return (
                        <div key={blk.id} className={padX}>
                            <div className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-xs text-[var(--text-secondary)]">
                                <span>{rating > 0 ? `Thanks! Rated ${rating}/5` : blk.title || 'Rate your experience'}</span>
                                <div className="flex gap-xs">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button key={star} type="button" onClick={() => setRating(star)} className={star <= rating ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)]'}>★</button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                }
                return null;
            })}
        </div>
    );
}
