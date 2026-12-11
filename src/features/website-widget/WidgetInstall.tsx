import { useState } from 'react';
import { Button, Card, Input } from '../../extensions/ui';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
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
    return <div className="space-y-4">
        <Card className="space-y-4 p-5">
            <h2 className="text-base font-semibold">Website installation</h2>
            <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-44 flex-1 space-y-1 text-sm">
                    <span>Hosted widget script URL</span>
                    <Input type="url" value={draft} placeholder="https://your-domain.com/widget.js"
                        onChange={event => { setDraft(event.target.value); setNotice(''); }} disabled={readOnly || saving}
                        onKeyDown={event => { if (event.key === 'Enter') void save(); }} />
                </label>
                <Button type="button" disabled={!canSave} onClick={() => void save()}>Save URL</Button>
            </div>
            {embed && <>
                <pre className="overflow-x-auto rounded-lg border border-[var(--border-color)] p-3 text-sm"><code>{embed}</code></pre>
                {copyEnabled && <Button variant="outline" onClick={() => void copy(embed, 'Embed script copied.')}><Icons.Copy size={16} /> Copy embed script</Button>}
            </>}
        </Card>
        <Card className="space-y-2 p-5">
            <h2 className="text-base font-semibold">Widget configuration</h2>
            <p className="text-sm text-[var(--text-secondary)]">Export the saved appearance for your widget deployment.</p>
            {copyEnabled ? <Button variant="outline" onClick={() => void copy(json, 'Widget configuration copied.')}>
                <Icons.Copy size={16} /> Copy configuration JSON
            </Button> : <details><summary>Show configuration JSON</summary>
                <pre className="overflow-x-auto p-3 text-sm"><code>{json}</code></pre>
            </details>}
        </Card>
        {notice && <p role="status" className="text-sm">{notice}</p>}
    </div>;
}
