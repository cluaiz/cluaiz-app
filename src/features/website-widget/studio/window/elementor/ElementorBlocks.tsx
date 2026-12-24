import { useState } from 'react';
import { ArrowRight, ExternalLink, Image as ImageIcon, Play } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Calendar, Dropdown } from '@cluaiz/ui/select';
import { useResolvedAssetUrl } from '../../widgetAssets';
import type { WindowBlock } from '../windowTypes';
import { extractYouTubeId } from './elementCatalog';

export function ElementorBlockView({
    blk,
    onRunAction,
}: {
    blk: WindowBlock;
    onRunAction: (blk: WindowBlock, payload?: Record<string, string>) => void;
}) {
    const [pickedDate, setPickedDate] = useState<Date>(() => new Date());
    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [formChecks, setFormChecks] = useState<Record<string, boolean>>({});
    const [formNotice, setFormNotice] = useState<string | null>(null);
    const resolvedMediaUrl = useResolvedAssetUrl(blk.mediaUrl);

    if (blk.kind === 'heading') {
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <h2 className="font-bold leading-tight text-[var(--text-primary)]" style={{ fontSize: '1.25em' }}>{blk.title || 'Section heading'}</h2>
                {blk.subtitle && <p className="mt-0.5 text-[var(--text-secondary)]" style={{ fontSize: '0.8em' }}>{blk.subtitle}</p>}
            </div>
        );
    }

    if (blk.kind === 'badge') {
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <div className="inline-flex flex-wrap items-center gap-sm">
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 font-bold tracking-wide text-[var(--accent-color)]" style={{ fontSize: '0.65em', background: 'color-mix(in srgb, var(--accent-color) 18%, var(--bg-secondary))' }}>
                        {blk.title || 'NEW'}
                    </span>
                    {blk.subtitle && <span className="text-[var(--text-secondary)]" style={{ fontSize: '0.8em' }}>{blk.subtitle}</span>}
                </div>
            </div>
        );
    }

    if (blk.kind === 'image') {
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <div className="overflow-hidden bg-[var(--bg-secondary)]" style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)', borderRadius: 'var(--cw-card-r, 12px)' }}>
                    {resolvedMediaUrl ? (
                        <img src={resolvedMediaUrl} alt={blk.title || 'Image'} className="block max-h-40 w-full object-cover" />
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-xs bg-[var(--bg-tertiary)] p-lg text-xs text-[var(--text-muted)]">
                            <ImageIcon size={20} aria-hidden="true" />
                            <span>Upload or link an image in Inspector</span>
                        </div>
                    )}
                    {(blk.title || blk.subtitle) && (
                        <div className="flex flex-col gap-0.5 p-sm text-xs">
                            {blk.title && <strong className="text-[var(--text-primary)]">{blk.title}</strong>}
                            {blk.subtitle && <span className="text-2xs text-[var(--text-secondary)]">{blk.subtitle}</span>}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    if (blk.kind === 'video') {
        const ytId = extractYouTubeId(blk.mediaUrl);
        const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '';
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <button
                    type="button"
                    className="flex w-full cursor-pointer flex-col overflow-hidden bg-[var(--bg-secondary)] p-0 text-left"
                    style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)', borderRadius: 'var(--cw-card-r, 12px)' }}
                    onClick={e => {
                        e.stopPropagation();
                        if (blk.mediaUrl) window.open(blk.mediaUrl, '_blank', 'noopener,noreferrer');
                    }}
                >
                    <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                        {thumb && <img src={thumb} alt={blk.title || 'Video thumbnail'} className="block h-full w-full object-cover" />}
                        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-lg" aria-hidden="true">
                            <Play size={18} fill="currentColor" />
                        </span>
                    </div>
                    <div className="flex flex-col gap-0.5 p-sm text-xs">
                        <div className="flex items-center justify-between gap-sm">
                            <strong className="text-[var(--text-primary)]">{blk.title || 'Watch demo video'}</strong>
                            <ExternalLink size={12} className="text-[var(--text-muted)]" aria-hidden="true" />
                        </div>
                        {blk.subtitle && <span className="text-2xs text-[var(--text-secondary)]">{blk.subtitle}</span>}
                    </div>
                </button>
            </div>
        );
    }

    if (blk.kind === 'button') {
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <button
                    type="button"
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-sm border-0 bg-[var(--accent-color)] px-md py-2.5 text-sm font-semibold text-[var(--accent-contrast)]"
                    style={{ borderRadius: 'var(--cw-ctrl-r, 10px)' }}
                    onClick={e => { e.stopPropagation(); onRunAction(blk); }}
                >
                    <span>{blk.title || blk.action?.label || 'Get started'}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                </button>
            </div>
        );
    }

    if (blk.kind === 'calendar') {
        const label = pickedDate.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <div className="flex flex-col gap-sm bg-[var(--bg-secondary)] p-md" style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)', borderRadius: 'var(--cw-card-r, 12px)' }}>
                    {blk.title && <strong className="text-sm font-bold text-[var(--text-primary)]">{blk.title}</strong>}
                    {blk.subtitle && <p className="text-xs text-[var(--text-secondary)]">{blk.subtitle}</p>}
                    <Dropdown trigger="button" size="md" popupRole="dialog" aria-label="Pick a date" value={label} options={[{ value: label, label }]} onChange={() => {}}>
                        {({ close }) => (
                            <Calendar mode="single" date={pickedDate} maxDate={new Date(2099, 11, 31)} onDateChange={d => { setPickedDate(d); close(); }} />
                        )}
                    </Dropdown>
                    <Button size="sm" onClick={e => { e.stopPropagation(); onRunAction(blk, { date: pickedDate.toISOString().slice(0, 10) }); }}>
                        {blk.ctaLabel || 'Confirm date'}
                    </Button>
                </div>
            </div>
        );
    }

    if (blk.kind === 'sdk_form') {
        const fields = blk.fields ?? [];
        return (
            <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}>
                <form
                    className="flex flex-col gap-sm bg-[var(--bg-secondary)] p-md"
                    style={{ border: 'var(--cw-bw, 1px) solid var(--border-color)', borderRadius: 'var(--cw-card-r, 12px)' }}
                    onSubmit={e => {
                        e.preventDefault();
                        e.stopPropagation();
                        if ((blk.action?.type ?? 'none') === 'webhook') {
                            setFormNotice(
                                blk.action?.value
                                    ? `Preview mode: would ${blk.action.method || 'POST'} to ${blk.action.value} once Engine backend is connected.`
                                    : 'Add a Webhook Endpoint URL in the Advanced tab.',
                            );
                            return;
                        }
                        setFormNotice('Preview submitted locally (not sent to a live server).');
                        onRunAction(blk, formValues);
                    }}
                >
                    {blk.title && <strong className="text-sm font-bold text-[var(--text-primary)]">{blk.title}</strong>}
                    {blk.subtitle && <p className="text-xs text-[var(--text-secondary)]">{blk.subtitle}</p>}
                    {fields.map(f => {
                        if (f.kind === 'textarea') {
                            return <TextArea key={f.id} label={f.label} rows={2} placeholder={f.placeholder} value={formValues[f.id] ?? ''} onChange={e => setFormValues(p => ({ ...p, [f.id]: e.target.value }))} />;
                        }
                        if (f.kind === 'select') {
                            const opts = (f.options?.length ? f.options : ['Option A', 'Option B']).map(o => ({ value: o, label: o }));
                            return (
                                <div key={f.id} className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">{f.label}</span>
                                    <Dropdown trigger="button" size="sm" select="single" aria-label={f.label} value={formValues[f.id] ?? opts[0].value} options={opts} onChange={v => setFormValues(p => ({ ...p, [f.id]: String(v) }))} />
                                </div>
                            );
                        }
                        if (f.kind === 'date') {
                            const dLabel = formValues[f.id] || f.placeholder || 'Pick a date';
                            return (
                                <div key={f.id} className="flex flex-col gap-xs">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">{f.label}</span>
                                    <Dropdown trigger="button" size="sm" popupRole="dialog" aria-label={f.label} value={dLabel} options={[{ value: dLabel, label: dLabel }]} onChange={() => {}}>
                                        {({ close }) => (
                                            <Calendar mode="single" date={formValues[f.id] ? new Date(formValues[f.id]) : new Date()} maxDate={new Date(2099, 11, 31)} onDateChange={d => { setFormValues(p => ({ ...p, [f.id]: d.toISOString().slice(0, 10) })); close(); }} />
                                        )}
                                    </Dropdown>
                                </div>
                            );
                        }
                        if (f.kind === 'checkbox') {
                            return (
                                <label key={f.id} className="flex cursor-pointer items-center gap-xs text-xs text-[var(--text-primary)]">
                                    <Checkbox checked={Boolean(formChecks[f.id])} onChange={() => setFormChecks(p => ({ ...p, [f.id]: !p[f.id] }))} />
                                    <span>{f.label}</span>
                                </label>
                            );
                        }
                        return <Input key={f.id} type={f.kind === 'email' ? 'email' : f.kind === 'phone' ? 'tel' : 'text'} label={f.label} labelPosition="stacked" placeholder={f.placeholder} value={formValues[f.id] ?? ''} onChange={e => setFormValues(p => ({ ...p, [f.id]: e.target.value }))} />;
                    })}
                    <Button type="submit" size="sm">{blk.ctaLabel || 'Submit'}</Button>
                    {formNotice && <p className="rounded-sm bg-[var(--bg-primary)] px-sm py-xs text-2xs text-[var(--text-secondary)]">{formNotice}</p>}
                </form>
            </div>
        );
    }

    if (blk.kind === 'divider') {
        return <div style={{ padding: '0.4rem var(--cw-sec-x, 1.15rem)' }}><hr className="border-0 border-t border-[var(--border-color)]" /></div>;
    }
    if (blk.kind === 'spacer') {
        return <div style={{ height: `${blk.heightPx ?? 20}px` }} aria-hidden="true" />;
    }
    return null;
}
