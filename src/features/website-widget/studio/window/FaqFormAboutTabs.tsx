import { FileText, HelpCircle, Info, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { LEAD_FIELD_OPTIONS, type LeadFieldKey, type WidgetStudioConfig } from '../types';

export function FaqTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const faq = config.window.rich.faq;
    return (
        <Card variant="plain" padding="lg" className="gap-lg">
            <div className="flex items-start gap-sm">
                <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                    <HelpCircle style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                </span>
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">FAQ page design</h3>
                    <p className="mt-xs text-xs text-[var(--text-secondary)]">
                        Controls the Help Center layout; questions sync directly from Content FAQs.
                    </p>
                </div>
            </div>
            <div className="grid gap-lg md:grid-cols-2">
                <Input
                    label="Page title"
                    labelPosition="stacked"
                    value={faq.title}
                    disabled={!canEdit}
                    onChange={e => onPatch(c => { c.window.rich.faq.title = e.target.value; return c; })}
                />
                <Input
                    label="Description"
                    labelPosition="stacked"
                    value={faq.description}
                    disabled={!canEdit}
                    onChange={e => onPatch(c => { c.window.rich.faq.description = e.target.value; return c; })}
                />
                <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                    <span className="text-xs font-medium text-[var(--text-primary)]">Show search bar</span>
                    <ToggleSwitch
                        size="sm"
                        active={faq.showSearch}
                        disabled={!canEdit}
                        aria-label="Toggle FAQ search bar"
                        onToggle={() => onPatch(c => { c.window.rich.faq.showSearch = !c.window.rich.faq.showSearch; return c; })}
                    />
                </div>
                <div className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                    <span className="text-xs font-medium text-[var(--text-primary)]">Show bottom chat CTA</span>
                    <ToggleSwitch
                        size="sm"
                        active={faq.showChatCta}
                        disabled={!canEdit}
                        aria-label="Toggle FAQ chat CTA"
                        onToggle={() => onPatch(c => { c.window.rich.faq.showChatCta = !c.window.rich.faq.showChatCta; return c; })}
                    />
                </div>
                {faq.showChatCta && (
                    <div className="md:col-span-2">
                        <Input
                            label="CTA button label"
                            labelPosition="stacked"
                            value={faq.ctaText}
                            disabled={!canEdit}
                            onChange={e => onPatch(c => { c.window.rich.faq.ctaText = e.target.value; return c; })}
                        />
                    </div>
                )}
            </div>
        </Card>
    );
}

export function FormTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const form = config.window.rich.form;
    const toggleField = (key: LeadFieldKey) => {
        onPatch(c => {
            const exists = c.content.leadFields.includes(key);
            c.content.leadFields = exists
                ? c.content.leadFields.filter(f => f !== key)
                : [...c.content.leadFields, key];
            return c;
        });
    };
    return (
        <Card variant="plain" padding="lg" className="gap-lg">
            <div className="flex items-start gap-sm">
                <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                    <FileText style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                </span>
                <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Lead capture form</h3>
                    <p className="mt-xs text-xs text-[var(--text-secondary)]">
                        Configure copy and active fields (single source of truth with Content).
                    </p>
                </div>
            </div>
            <div className="grid gap-lg md:grid-cols-2">
                <Input label="Form title" labelPosition="stacked" value={form.title} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.form.title = e.target.value; return c; })} />
                <Input label="Subtitle" labelPosition="stacked" value={form.subtitle} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.form.subtitle = e.target.value; return c; })} />
                <Input label="Submit button text" labelPosition="stacked" value={form.submitLabel} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.form.submitLabel = e.target.value; return c; })} />
                <Input label="Thank-you heading" labelPosition="stacked" value={form.thankYouTitle} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.form.thankYouTitle = e.target.value; return c; })} />
                <div className="md:col-span-2">
                    <Input label="Thank-you message" labelPosition="stacked" value={form.thankYouMessage} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.form.thankYouMessage = e.target.value; return c; })} />
                </div>
            </div>
            <div className="grid gap-md md:grid-cols-2">
                {LEAD_FIELD_OPTIONS.map(f => (
                    <div key={f.key} className="flex h-[var(--control-h-md)] items-center justify-between rounded-md bg-[var(--bg-primary)] px-md">
                        <span className="text-xs font-medium text-[var(--text-primary)]">{f.label}</span>
                        <ToggleSwitch
                            size="sm"
                            active={config.content.leadFields.includes(f.key)}
                            disabled={!canEdit}
                            aria-label={`Toggle ${f.label} field`}
                            onToggle={() => toggleField(f.key)}
                        />
                    </div>
                ))}
            </div>
        </Card>
    );
}

export function AboutTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const about = config.window.rich.about;
    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Info style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">About & contact page</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">
                            Optional company profile and contact details (enable it under Navigation).
                        </p>
                    </div>
                </div>
                <div className="grid gap-lg md:grid-cols-2">
                    <Input label="Tagline" labelPosition="stacked" value={about.tagline} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.about.tagline = e.target.value; return c; })} />
                    <Input label="Support email" labelPosition="stacked" value={about.email} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.about.email = e.target.value; return c; })} />
                    <Input label="Phone" labelPosition="stacked" value={about.phone} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.about.phone = e.target.value; return c; })} />
                    <Input label="Website" labelPosition="stacked" value={about.website} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.about.website = e.target.value; return c; })} />
                    <div className="md:col-span-2">
                        <TextArea label="Description" labelPosition="stacked" rows={2} value={about.description} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.about.description = e.target.value; return c; })} />
                    </div>
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-center justify-between gap-md">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Highlights</h3>
                    {about.highlights.length < 4 && (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!canEdit}
                            onClick={() => onPatch(c => {
                                c.window.rich.about.highlights = [
                                    ...c.window.rich.about.highlights,
                                    { id: `hl-${Date.now()}`, title: 'New highlight', desc: '' },
                                ];
                                return c;
                            })}
                        >
                            <Plus style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Add highlight
                        </Button>
                    )}
                </div>
                <div className="flex flex-col gap-sm">
                    {about.highlights.map(hl => (
                        <div key={hl.id} className="grid gap-sm rounded-md bg-[var(--bg-tertiary)] p-sm md:grid-cols-[1fr_1.4fr_auto]">
                            <Input
                                aria-label="Highlight title"
                                value={hl.title}
                                disabled={!canEdit}
                                onChange={e => onPatch(c => {
                                    c.window.rich.about.highlights = c.window.rich.about.highlights.map(x =>
                                        x.id === hl.id ? { ...x, title: e.target.value } : x,
                                    );
                                    return c;
                                })}
                            />
                            <Input
                                aria-label="Highlight description"
                                value={hl.desc}
                                disabled={!canEdit}
                                onChange={e => onPatch(c => {
                                    c.window.rich.about.highlights = c.window.rich.about.highlights.map(x =>
                                        x.id === hl.id ? { ...x, desc: e.target.value } : x,
                                    );
                                    return c;
                                })}
                            />
                            <IconButton
                                size="md"
                                disabled={!canEdit}
                                aria-label={`Remove ${hl.title}`}
                                onClick={() => onPatch(c => {
                                    c.window.rich.about.highlights = c.window.rich.about.highlights.filter(x => x.id !== hl.id);
                                    return c;
                                })}
                            >
                                <Trash2 style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                            </IconButton>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}
