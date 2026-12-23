import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import * as Icons from '@cluaiz/ui/icon';
import type { WidgetConfig } from './design';

function scriptSource(input: string): URL | undefined {
    try {
        const url = new URL(input);
        const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if ((!local && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash ||
            !url.pathname.endsWith('.js')) return;
        return url;
    } catch { return; }
}

const attribute = (value: string) => value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

export function WidgetInstall({ orgId, scriptUrl, design, readOnly, onSave, copyEnabled = true }: {
    orgId: string; scriptUrl: string; design: WidgetConfig; readOnly: boolean; onSave: (url: string) => void | Promise<void>;
    copyEnabled?: boolean;
}) {
    const [draft, setDraft] = useState(scriptUrl);
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const source = scriptSource(scriptUrl);
    const next = scriptSource(draft);
    const canSave = !readOnly && !saving && next && next.href !== scriptUrl;
    const embed = source && `<script\n  src="${attribute(source.href)}"\n  data-org-id="${attribute(orgId)}"\n  defer>\n</script>`;
    const json = JSON.stringify({ widgetConfig: design }, null, 2);
    const copy = async (text: string, message: string) => {
        try { await navigator.clipboard.writeText(text); setNotice(message); }
        catch { setNotice('Could not access the clipboard.'); }
    };
    const save = async () => {
        if (!canSave || !next) return;
        setSaving(true);
        try { await onSave(next.href); setNotice('Script URL saved.'); }
        catch { /* Workspace shows the save error. */ }
        finally { setSaving(false); }
    };
    return <div className="space-y-lg">
        <Card padding="md">
            <CardHeader>
                <CardTitle>Website installation</CardTitle>
                <CardDescription>Paste your hosted script URL to generate the embed snippet.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-md">
                <div className="flex flex-wrap items-end gap-sm">
                    <div className="min-w-44 flex-1">
                        <Input
                            label="Hosted widget script URL"
                            labelPosition="stacked"
                            type="url"
                            value={draft}
                            placeholder="https://your-domain.com/widget.js"
                            onChange={event => { setDraft(event.target.value); setNotice(''); }}
                            disabled={readOnly || saving}
                            onKeyDown={event => { if (event.key === 'Enter') void save(); }}
                        />
                    </div>
                    <Button type="button" disabled={!canSave} onClick={() => void save()}>Save URL</Button>
                </div>
                {embed && <>
                    <pre className="overflow-x-auto rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-sm"><code>{embed}</code></pre>
                    {copyEnabled && <Button variant="outline" size="sm" onClick={() => void copy(embed, 'Embed script copied.')}><Icons.Copy size={14} /> Copy embed script</Button>}
                </>}
            </CardContent>
        </Card>
        <Card padding="md">
            <CardHeader>
                <CardTitle>Widget configuration</CardTitle>
                <CardDescription>Export the saved appearance for your widget deployment.</CardDescription>
            </CardHeader>
            <CardContent>
                {copyEnabled ? <Button variant="outline" size="sm" onClick={() => void copy(json, 'Widget configuration copied.')}>
                    <Icons.Copy size={14} /> Copy configuration JSON
                </Button> : <details><summary className="text-sm text-[var(--text-secondary)]">Show configuration JSON</summary>
                    <pre className="mt-sm overflow-x-auto rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-sm"><code>{json}</code></pre>
                </details>}
            </CardContent>
        </Card>
        {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
    </div>;
}
