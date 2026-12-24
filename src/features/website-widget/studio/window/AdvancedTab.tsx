import { useRef, useState } from 'react';
import { Check, Code2, Copy, Download, Globe, RotateCcw, Upload } from 'lucide-react';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import type { WidgetStudioConfig } from '../types';
import { WIDGET_SCHEMA_VERSION, serializeWidgetJson } from '../widgetFileStore';
import { useWidgetRuntime } from '../widgetRuntimeContext';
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
    const [importMsg, setImportMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const runtime = useWidgetRuntime();
    const rich = config.window.rich;
    const adv = rich.advanced;

    const jsonText = runtime?.doc
        ? serializeWidgetJson(runtime.doc)
        : JSON.stringify({ schemaVersion: WIDGET_SCHEMA_VERSION, studioConfig: config }, null, 2);

    const copyJson = async () => {
        try {
            await navigator.clipboard?.writeText(jsonText);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
        } catch { /* ignore */ }
    };

    const handleImportFile = async (file: File) => {
        setImportMsg(null);
        try {
            const raw = await file.text();
            if (runtime?.importJson) {
                await runtime.importJson(raw);
                setImportMsg({ tone: 'success', text: `Imported ${file.name} and saved to widget.json.` });
            } else {
                setImportMsg({ tone: 'error', text: 'Storage runtime is not ready yet.' });
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Invalid widget JSON file.';
            setImportMsg({ tone: 'error', text: `${msg} Your current design was kept unchanged.` });
        }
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
                    <div className="flex flex-col gap-xs">
                        <div className="flex items-center gap-sm">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Single widget.json config</h3>
                            <Badge tone="neutral" size="sm">v{WIDGET_SCHEMA_VERSION}</Badge>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                            Saved via Engine fs.read / fs.write. Images live in assets/ and secrets are stripped automatically.
                        </p>
                        {runtime?.filePath && (
                            <p className="font-mono text-2xs text-[var(--text-muted)]">{runtime.filePath}</p>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-xs">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".json,application/json"
                            className="hidden"
                            onChange={e => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) void handleImportFile(file);
                            }}
                        />
                        <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => fileInputRef.current?.click()}>
                            <Upload style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Import JSON
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => runtime?.exportJson()}>
                            <Download style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Export JSON
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => void copyJson()}>
                            {copied ? <Check style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" /> : <Copy style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />}
                            {copied ? 'Copied' : 'Copy'}
                        </Button>
                        <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => onPatch(c => { c.window.rich = structuredClone(DEFAULT_WINDOW_RICH); return c; })}>
                            <RotateCcw style={{ width: 'var(--icon-xs)', height: 'var(--icon-xs)' }} aria-hidden="true" />
                            Reset
                        </Button>
                    </div>
                </div>

                {importMsg && (
                    <p
                        role={importMsg.tone === 'error' ? 'alert' : 'status'}
                        className={`text-xs ${importMsg.tone === 'error' ? 'text-[var(--status-error)]' : 'text-[var(--status-success)]'}`}
                    >
                        {importMsg.text}
                    </p>
                )}

                <pre className="max-h-80 overflow-auto rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-2xs text-[var(--text-secondary)]">{jsonText}</pre>
            </Card>
        </div>
    );
}
