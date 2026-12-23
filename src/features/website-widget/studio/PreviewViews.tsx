import type { CSSProperties } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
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
            <div
                className="flex flex-col gap-sm rounded-lg border p-md"
                style={{ backgroundColor: 'var(--w-surface)', borderColor: 'var(--w-border)' }}
            >
                <p className="text-base font-semibold" style={{ color: 'var(--w-text)' }}>
                    {config.identity.name || 'Support Assistant'}
                </p>
                <p className="text-sm" style={{ color: 'var(--w-muted)' }}>
                    {config.identity.greeting || 'How can we help you today?'}
                </p>
                <div className="pt-xs">
                    <button
                        type="button"
                        onClick={onStartChat}
                        className="flex w-full items-center justify-center gap-xs rounded-md px-md py-sm text-sm font-medium transition-opacity hover:opacity-90"
                        style={{ backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }}
                    >
                        <span>Start a conversation</span>
                        <Icons.Send size={14} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {config.content.quickReplies.length > 0 && (
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium" style={{ color: 'var(--w-muted)' }}>
                        Quick replies
                    </span>
                    <div className="flex flex-wrap gap-xs">
                        {config.content.quickReplies.map((reply, idx) => (
                            <button
                                key={`${reply}-${idx}`}
                                type="button"
                                onClick={() => onQuickReply(reply)}
                                className="rounded-full border px-sm py-xs text-xs transition-colors"
                                style={{
                                    backgroundColor: 'var(--w-well)',
                                    borderColor: 'var(--w-border)',
                                    color: 'var(--w-text)',
                                }}
                            >
                                {reply}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {config.content.faqs.length > 0 && (
                <div className="flex flex-col gap-xs">
                    <span className="text-xs font-medium" style={{ color: 'var(--w-muted)' }}>
                        Common questions
                    </span>
                    <div
                        className="flex flex-col divide-y overflow-hidden rounded-lg border"
                        style={{ backgroundColor: 'var(--w-surface)', borderColor: 'var(--w-border)' }}
                    >
                        {config.content.faqs.slice(0, 3).map(faq => (
                            <button
                                key={faq.id}
                                type="button"
                                onClick={() => onOpenFaq(faq.id)}
                                className="flex items-center justify-between gap-sm px-md py-sm text-left text-xs transition-opacity hover:opacity-80"
                                style={{ color: 'var(--w-text)', borderColor: 'var(--w-border)' }}
                            >
                                <span className="truncate">{faq.question}</span>
                                <Icons.ChevronRight size={14} aria-hidden="true" />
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
    const bubbleUser: CSSProperties = { backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' };
    const bubbleBot: CSSProperties = { backgroundColor: 'var(--w-well)', color: 'var(--w-text)' };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-sm overflow-y-auto p-md">
                {messages.map(msg => {
                    if (msg.role === 'system') {
                        return (
                            <div
                                key={msg.id}
                                className="self-center rounded-full border px-sm py-xs text-2xs"
                                style={{
                                    backgroundColor: 'var(--w-surface)',
                                    borderColor: 'var(--w-border)',
                                    color: 'var(--w-muted)',
                                }}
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
                                isUser ? 'self-end' : 'self-start'
                            }`}
                            style={isUser ? bubbleUser : bubbleBot}
                        >
                            {msg.text}
                        </div>
                    );
                })}
                {typing && (
                    <div
                        className="self-start rounded-lg px-md py-sm text-xs"
                        style={{ backgroundColor: 'var(--w-well)', color: 'var(--w-muted)' }}
                    >
                        Typing…
                    </div>
                )}
                {messages.length <= 1 && config.content.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-xs pt-xs">
                        {config.content.quickReplies.map((reply, idx) => (
                            <button
                                key={`${reply}-${idx}`}
                                type="button"
                                onClick={() => onQuickReply(reply)}
                                className="rounded-full border px-sm py-xs text-2xs transition-opacity hover:opacity-80"
                                style={{
                                    backgroundColor: 'var(--w-surface)',
                                    borderColor: 'var(--w-border)',
                                    color: 'var(--w-text)',
                                }}
                            >
                                {reply}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {config.window.allowHumanHandoff && config.behavior.mode === 'ai-and-human' && !handoffActive && (
                <div
                    className="flex items-center justify-between border-t px-md py-xs text-2xs"
                    style={{ borderColor: 'var(--w-border)', color: 'var(--w-muted)' }}
                >
                    <span>Need a person?</span>
                    <button
                        type="button"
                        onClick={onRequestHandoff}
                        className="font-medium underline"
                        style={{ color: 'var(--w-text)' }}
                    >
                        Talk to a human
                    </button>
                </div>
            )}

            <form
                onSubmit={event => {
                    event.preventDefault();
                    onSend();
                }}
                className="flex items-center gap-xs border-t p-sm"
                style={{ borderColor: 'var(--w-border)', backgroundColor: 'var(--w-surface)' }}
            >
                {config.window.allowAttachments && (
                    <span className="p-xs" style={{ color: 'var(--w-muted)' }} title="Attachments enabled">
                        <Icons.Plus size={14} aria-hidden="true" />
                    </span>
                )}
                <input
                    type="text"
                    value={draft}
                    onChange={event => onDraftChange(event.target.value)}
                    placeholder={config.identity.placeholder || 'Write a message…'}
                    className="min-w-0 flex-1 bg-transparent px-xs py-xs text-xs outline-none"
                    style={{ color: 'var(--w-text)' }}
                    aria-label="Preview message"
                />
                <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md disabled:opacity-40"
                    style={{ backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }}
                    aria-label="Send preview message"
                >
                    <Icons.Send size={13} aria-hidden="true" />
                </button>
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
                <p className="py-lg text-center text-xs" style={{ color: 'var(--w-muted)' }}>
                    {config.content.faqs.length === 0 ? 'Add FAQs in Identity & Content.' : 'No matching FAQs.'}
                </p>
            ) : (
                <div className="flex flex-col gap-xs">
                    {list.map(faq => {
                        const open = expandedId === faq.id;
                        return (
                            <div
                                key={faq.id}
                                className="overflow-hidden rounded-lg border"
                                style={{ backgroundColor: 'var(--w-surface)', borderColor: 'var(--w-border)' }}
                            >
                                <button
                                    type="button"
                                    onClick={() => onToggle(faq.id)}
                                    className="flex w-full items-center justify-between gap-sm px-md py-sm text-left text-xs font-medium"
                                    style={{ color: 'var(--w-text)' }}
                                >
                                    <span>{faq.question}</span>
                                    <Icons.ChevronDown
                                        size={14}
                                        aria-hidden="true"
                                        className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
                                    />
                                </button>
                                {open && (
                                    <div
                                        className="border-t px-md py-sm text-xs leading-relaxed"
                                        style={{ borderColor: 'var(--w-border)', color: 'var(--w-muted)' }}
                                    >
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
                <div
                    className="flex h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--w-well)', color: 'var(--w-accent)' }}
                >
                    <Icons.Check size={18} aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold" style={{ color: 'var(--w-text)' }}>
                    Preview lead captured
                </p>
                <p className="text-xs" style={{ color: 'var(--w-muted)' }}>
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
            <p className="text-xs" style={{ color: 'var(--w-muted)' }}>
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
            <button
                type="submit"
                className="mt-xs rounded-md px-md py-sm text-xs font-medium"
                style={{ backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }}
            >
                Send details (preview)
            </button>
        </form>
    );
}
