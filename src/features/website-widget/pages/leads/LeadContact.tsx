import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Building2, Check, Copy, Mail, MessageCircle, Phone } from '@cluaiz/ui/icon/lucide';
import type { Lead } from '../../data/leadRecords.ts';
import { openSite } from '../../../sources/openSite';
import { chatNumber } from './leadsText.ts';

/** The check comes only after the text is really on the clipboard */
function CopyButton({ text, what }: { text: string; what: string }) {
    const [copied, setCopied] = useState(false), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const copy = () => void navigator.clipboard.writeText(text).then(() => { setCopied(true); clearTimeout(timer.current); timer.current = setTimeout(() => setCopied(false), 1500); }, () => toast.error(`The ${what} could not be copied.`));
    return <IconButton size="sm" aria-label={copied ? 'Copied' : `Copy the ${what}`} title={copied ? 'Copied' : `Copy the ${what}`} onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}</IconButton>;
}

const Line = ({ icon, text, children }: { icon: ReactNode; text: string; children?: ReactNode }) => <div className="flex min-h-[var(--control-h-sm)] items-center gap-sm text-sm">
    <span aria-hidden="true" className="flex shrink-0 text-[var(--text-secondary)]">{icon}</span><span className="min-w-0 flex-1 select-text truncate text-[var(--text-primary)]" title={text}>{text}</span>{children && <span className="flex shrink-0 items-center">{children}</span>}</div>;

/** How to reach this person: every way stands beside what it uses */
export function LeadContact({ lead }: { lead: Pick<Lead, 'phone' | 'email' | 'company'> }) {
    const { phone, email, company } = lead, chat = phone && chatNumber(phone);
    if (!phone && !email && !company) return <p className="m-0 text-sm text-[var(--text-secondary)]">No phone number and no email yet.</p>;
    return <div>
        {phone && <Line icon={<Phone size={14} />} text={phone}>
            <IconButton size="sm" aria-label="Call" title="Call" onClick={() => { window.location.href = `tel:${phone.replace(/[^\d+]/g, '')}`; }}><Phone size={16} /></IconButton>
            <IconButton size="sm" aria-label="Write on WhatsApp" title={chat ? 'Write on WhatsApp' : 'WhatsApp needs the number with its country code, for example +91'} disabled={!chat} onClick={() => openSite(`https://wa.me/${chat}`)}><MessageCircle size={16} /></IconButton>
            <CopyButton text={phone} what="phone number" /></Line>}
        {email && <Line icon={<Mail size={14} />} text={email}>
            <IconButton size="sm" aria-label="Write an email" title="Write an email" onClick={() => { window.location.href = `mailto:${encodeURIComponent(email).replace('%40', '@')}`; }}><Mail size={16} /></IconButton>
            <CopyButton text={email} what="email" /></Line>}
        {company && <Line icon={<Building2 size={14} />} text={company} />}
    </div>;
}
