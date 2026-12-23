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
    const { home, about } = config.window.rich;
    const [magic, setMagic] = useState('');
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [feedbackSent, setFeedbackSent] = useState(false);

    const botName = config.identity.name || 'Cluaiz Assistant';
    const botTagline = config.identity.subtitle || 'Online • Typically replies in seconds';
    const initial = botName.trim().slice(0, 1).toUpperCase() || 'C';

    return (
        <div className="flex flex-1 flex-col overflow-y-auto bg-[var(--bg-primary)] pb-md text-[var(--text-primary)]">
            {blocks.filter(b => b.enabled).map(blk => {
                if (blk.kind === 'hero') {
                    const coverStyle =
                        blk.bgMode === 'image' && blk.imageUrl
                            ? { backgroundImage: `linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0.45)), url(${blk.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                            : { background: 'linear-gradient(135deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 62%, #6d28d9))' };
                    return (
                        <div key={blk.id} className="relative">
                            <div className="relative h-28 w-full overflow-hidden rounded-b-[2rem] shadow-md" style={coverStyle}>
                                <div className="absolute -bottom-8 -left-8 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
                                <div className="absolute right-6 top-4 h-20 w-20 rounded-full bg-white/15 blur-xl" />
                            </div>
                            <div className="relative z-10 -mt-11 flex justify-center">
                                <div className="relative rounded-full bg-[var(--bg-primary)] p-1 shadow-lg">
                                    <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--border-color)] bg-[var(--bg-secondary)] text-4xl font-extrabold text-[var(--accent-color)]">
                                        {about.logoUrl ? <img src={about.logoUrl} alt={botName} className="h-full w-full object-cover" /> : initial}
                                    </div>
                                    <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-[3px] border-[var(--bg-primary)] bg-emerald-500" />
                                </div>
                            </div>
                            <div className="px-lg pb-xs pt-sm text-center">
                                <h1 className="text-xl font-bold leading-tight text-[var(--text-primary)]">{blk.title || botName}</h1>
                                <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">{blk.subtitle || botTagline}</p>
                                {blk.showDynamicGreeting !== false && (
                                    <p className="mt-sm text-xs font-bold uppercase tracking-wider text-[var(--accent-color)]">
                                        {dynamicGreetingText()} 👋
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'ask') {
                    return (
                        <div key={blk.id} className="px-lg py-sm">
                            <form
                                className="flex items-center gap-xs rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] py-1.5 pl-md pr-1.5 shadow-md"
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
                                    className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                                />
                                <button
                                    type="submit"
                                    aria-label="Send question"
                                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[var(--accent-color)] hover:text-[var(--accent-contrast)]"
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
                                            className="rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-1 text-2xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--text-primary)]"
                                        >
                                            {sc.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                }
                if (blk.kind === 'shortcuts') {
                    return (
                        <div key={blk.id} className="px-lg py-sm">
                            <div className="grid grid-cols-2 grid-rows-2 gap-sm">
                                <button
                                    type="button"
                                    onClick={onOpenAbout}
                                    className="relative row-span-2 flex flex-col items-start justify-between overflow-hidden rounded-2xl p-md text-left shadow-md"
                                    style={{
                                        background: 'linear-gradient(145deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 65%, #4f46e5))',
                                        color: 'var(--accent-contrast)',
                                    }}
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                                        <Icons.User size={22} aria-hidden="true" />
                                    </span>
                                    <div className="mt-lg">
                                        <div className="text-base font-bold">About Us</div>
                                        <div className="mt-0.5 text-2xs opacity-90">{about.tagline || 'Discover our story & mission.'}</div>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onOpenFaq(config.content.faqs[0]?.id ?? '')}
                                    className="flex flex-col items-start justify-center gap-0.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md text-left hover:border-[var(--accent-color)]"
                                >
                                    <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400">
                                        <Icons.HelpCircle size={18} aria-hidden="true" />
                                    </span>
                                    <span className="text-xs font-bold text-[var(--text-primary)]">Help Center</span>
                                    <span className="text-2xs text-[var(--text-muted)]">Browse FAQs</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={onOpenForm}
                                    className="flex flex-col items-start justify-center gap-0.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md text-left hover:border-[var(--accent-color)]"
                                >
                                    <span className="mb-1 flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/15 text-pink-400">
                                        <Icons.FileText size={18} aria-hidden="true" />
                                    </span>
                                    <span className="text-xs font-bold text-[var(--text-primary)]">Contact Us</span>
                                    <span className="text-2xs text-[var(--text-muted)]">Drop a line</span>
                                </button>
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'highlights' && about.highlights.length > 0) {
                    return (
                        <div key={blk.id} className="px-lg py-xs">
                            <div className="mb-xs text-2xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{blk.title || 'Highlights'}</div>
                            <div className="flex flex-col gap-xs">
                                {about.highlights.map(hl => (
                                    <div key={hl.id} className="flex items-center gap-sm rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
                                            <Icons.Sparkles size={16} aria-hidden="true" />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="truncate text-xs font-bold text-[var(--text-primary)]">{hl.title}</div>
                                            {hl.desc && <div className="truncate text-2xs text-[var(--text-secondary)]">{hl.desc}</div>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                }
                if (blk.kind === 'faqs' && config.content.faqs.length > 0) {
                    return (
                        <div key={blk.id} className="px-lg py-xs">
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
                    );
                }
                if (blk.kind === 'rating') {
                    return (
                        <div key={blk.id} className="px-lg py-xs">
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
                    );
                }
                return null;
            })}
        </div>
    );
}
