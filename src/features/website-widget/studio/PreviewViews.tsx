import * as Icons from '@cluaiz/ui/icon';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { LEAD_FIELD_OPTIONS, type LeadFieldKey, type WidgetStudioConfig } from './types';

export interface PreviewMessage {
    id: string;
    role: 'assistant' | 'user' | 'system';
    text: string;
}

export function HomeView({
    config,
    onStartChat,
    onQuickReply,
    onOpenFaq,
}: {
    config: WidgetStudioConfig;
    onStartChat: () => void;
    onQuickReply: (text: string) => void;
    onOpenFaq: (id: string) => void;
}) {
    return (
        <div className="flex flex-1 flex-col gap-md overflow-y-auto p-md">
            <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-secondary)] p-md">
                <p className="text-base font-semibold text-[var(--text-primary)]">
                    {config.identity.name || 'Support Assistant'}
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                    {config.identity.greeting || 'How can we help you today?'}
                </p>
                <div className="pt-xs">
                    <Button size="sm" className="w-full justify-center" onClick={onStartChat}>
                        <span>Start a conversation</span>
                        <Icons.Send size={14} aria-hidden="true" />
                    </Button>
                </div>
            </div>

            {config.content.quickReplies.length > 0 && (
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                        Quick replies
                    </span>
                    <div className="flex flex-wrap gap-xs">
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
                </div>
            )}

            {config.content.faqs.length > 0 && (
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                        Common questions
                    </span>
                    <div className="flex flex-col divide-y divide-[var(--border-color)] overflow-hidden rounded-lg bg-[var(--bg-secondary)]">
                        {config.content.faqs.slice(0, 3).map(faq => (
                            <button
                                key={faq.id}
                                type="button"
                                onClick={() => onOpenFaq(faq.id)}
                                className="state-layer flex items-center justify-between gap-sm px-md py-sm text-left text-xs text-[var(--text-primary)]"
                            >
                                <span className="truncate">{faq.question}</span>
                                <Icons.ChevronRight size={14} aria-hidden="true" className="shrink-0 text-[var(--text-muted)]" />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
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
}: {
    config: WidgetStudioConfig;
    expandedId: string | null;
    search: string;
    onSearchChange: (value: string) => void;
    onToggle: (id: string) => void;
}) {
    const q = search.trim().toLowerCase();
    const list = config.content.faqs.filter(
        item => !q || item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q),
    );
    return (
        <div className="flex flex-1 flex-col gap-sm overflow-y-auto p-md">
            <Input
                sizeVariant="sm"
                value={search}
                onChange={event => onSearchChange(event.target.value)}
                placeholder="Search FAQs…"
                aria-label="Search FAQs"
            />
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
    const activeFields = LEAD_FIELD_OPTIONS.filter(opt => config.content.leadFields.includes(opt.key));
    if (submitted) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-sm p-lg text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
                    <Icons.Check size={18} aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Preview lead captured
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                    On your live website, this creates a CRM lead in the Cluaiz App.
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
            <p className="text-xs text-[var(--text-secondary)]">
                {config.identity.offlineMessage || 'Leave your details and our team will reply.'}
            </p>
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
                Send details (preview)
            </Button>
        </form>
    );
}
