import { useState } from 'react';
import { Check, Code2, Copy, Globe, RotateCcw } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import type { WidgetStudioConfig } from '../types';
import { DEFAULT_WINDOW_RICH } from './windowTypes';

export function AdvancedTab({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const [copied, setCopied] = useState(false);
    const rich = config.window.rich;
    const adv = rich.advanced;
    const jsonText = JSON.stringify(rich, null, 2);

    const copyJson = async () => {
        try {
            await navigator.clipboard?.writeText(jsonText);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
        } catch { /* ignore */ }
    };

    return (
        <div className="flex flex-col gap-lg">
            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Globe style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Page visibility rules</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">Control which website URLs show or hide your chat widget.</p>
                    </div>
                </div>
                <div className="grid gap-lg md:grid-cols-2">
                    <Input label="Show on URLs" labelPosition="stacked" value={adv.includeUrls} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.advanced.includeUrls = e.target.value; return c; })} />
                    <Input label="Hide on URLs" labelPosition="stacked" value={adv.excludeUrls} disabled={!canEdit} onChange={e => onPatch(c => { c.window.rich.advanced.excludeUrls = e.target.value; return c; })} />
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex items-start gap-sm">
                    <span className="flex h-[var(--control-h-md)] w-[var(--control-h-md)] shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                        <Code2 style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Custom CSS overrides</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">Inject custom CSS variables or styles directly into your live widget preview.</p>
                    </div>
                </div>
                <TextArea aria-label="Custom CSS" rows={5} value={adv.customCss} disabled={!canEdit} placeholder=".cw-chat-head { letter-spacing: 0.01em; }" onChange={e => onPatch(c => { c.window.rich.advanced.customCss = e.target.value; return c; })} />
            </Card>

            <Card variant="plain" padding="lg" className="gap-lg">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Single JSON design config</h3>
                        <p className="mt-xs text-xs text-[var(--text-secondary)]">Powers your live widget, embed runtime, and AI design customization.</p>
                    </div>
                    <div className="flex items-center gap-xs">
                        <Button variant="outline" size="sm" onClick={() => void copyJson()}>
                            {copied ? <Check style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> : <Copy style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />}
                            {copied ? 'Copied' : 'Copy JSON'}
                        </Button>
                        <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => onPatch(c => { c.window.rich = structuredClone(DEFAULT_WINDOW_RICH); return c; })}>
                            <RotateCcw style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Reset all
                        </Button>
                    </div>
                </div>
                <pre className="max-h-80 overflow-auto rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-2xs text-[var(--text-secondary)]">{jsonText}</pre>
            </Card>
        </div>
    );
}
