import { CalendarDays, Check, ShoppingBag, Tag } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import type { InlineCardKey } from './windowTypes';

/** Compact live sample card rendered inside the chat preview when a card type is highlighted. */
export function SampleInlineCard({ cardKey }: { cardKey: Exclude<InlineCardKey, 'quickReplies'> }) {
    if (cardKey === 'leadForm') {
        return (
            <div className="flex flex-col gap-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                <div className="text-xs font-semibold text-[var(--text-primary)]">Leave your details</div>
                <Input sizeVariant="sm" placeholder="Your name" aria-label="Sample name" />
                <Input sizeVariant="sm" placeholder="you@company.com" aria-label="Sample email" />
                <Button size="sm" className="w-full">Send details</Button>
            </div>
        );
    }

    if (cardKey === 'booking') {
        return (
            <div className="flex flex-col gap-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                <div className="flex items-center gap-xs text-xs font-semibold text-[var(--text-primary)]">
                    <CalendarDays size={14} className="text-[var(--accent-color)]" aria-hidden="true" />
                    <span>Pick a demo slot</span>
                </div>
                <div className="grid grid-cols-3 gap-xs">
                    {['10:30 AM', '2:00 PM', '4:30 PM'].map((slot, i) => (
                        <span
                            key={slot}
                            className={`rounded-sm border px-xs py-xs text-center text-2xs font-medium ${
                                i === 0
                                    ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                                    : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                            }`}
                        >
                            {slot}
                        </span>
                    ))}
                </div>
            </div>
        );
    }

    if (cardKey === 'product') {
        return (
            <div className="flex items-center gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                    <ShoppingBag size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">Pro Workspace Plan</div>
                    <div className="text-2xs text-[var(--text-secondary)]">₹999 / month · Priority support</div>
                </div>
                <Button size="sm" variant="outline">View</Button>
            </div>
        );
    }

    if (cardKey === 'offer') {
        return (
            <div className="flex items-center justify-between gap-sm rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                <div className="flex min-w-0 items-center gap-xs">
                    <Tag size={14} className="shrink-0 text-[var(--accent-color)]" aria-hidden="true" />
                    <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">20% off first month</div>
                        <div className="text-2xs text-[var(--text-muted)]">Apply at checkout</div>
                    </div>
                </div>
                <Badge tone="accent" size="md">SAVE20</Badge>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
            <div className="text-xs font-semibold text-[var(--text-primary)]">Was this answer helpful?</div>
            <div className="flex flex-col gap-xs">
                {['Yes, solved my question', 'Almost, need more detail'].map((opt, idx) => (
                    <div
                        key={opt}
                        className={`flex items-center justify-between rounded-sm border px-sm py-xs text-2xs ${
                            idx === 0
                                ? 'border-[var(--accent-color)] text-[var(--accent-color)] font-medium'
                                : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                        }`}
                    >
                        <span>{opt}</span>
                        {idx === 0 && <Check size={12} aria-hidden="true" />}
                    </div>
                ))}
            </div>
        </div>
    );
}
