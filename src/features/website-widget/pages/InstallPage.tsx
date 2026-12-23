import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { buildEmbedSnippet, normalizeScriptUrl, type WidgetStudioConfig } from '../studio/types';

export function InstallPage({
    orgId,
    scriptUrl,
    studioConfig,
    readOnly,
    onSaveScriptUrl,
    onEditDomains,
}: {
    orgId: string;
    scriptUrl: string;
    studioConfig: WidgetStudioConfig;
    readOnly: boolean;
    onSaveScriptUrl: (url: string) => void | Promise<void>;
    onEditDomains: () => void;
}) {
    const [draft, setDraft] = useState(scriptUrl);
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);

    const savedUrl = normalizeScriptUrl(scriptUrl);
    const draftUrl = normalizeScriptUrl(draft);
    const canSave = !readOnly && !saving && Boolean(draftUrl) && draftUrl?.href !== scriptUrl;
    const snippet = savedUrl ? buildEmbedSnippet(savedUrl.href, orgId) : '';
    const jsonExport = JSON.stringify(studioConfig, null, 2);

    const copy = async (text: string, msg: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setNotice(msg);
        } catch {
            setNotice('Could not access clipboard.');
        }
    };

    const handleSave = async () => {
        if (!canSave || !draftUrl) return;
        setSaving(true);
        try {
            await onSaveScriptUrl(draftUrl.href);
            setNotice('Hosted script URL saved.');
        } catch {
            /* Workspace surfaces error */
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader actions={<Badge tone={savedUrl ? 'success' : 'neutral'}>{savedUrl ? 'Snippet ready' : 'URL needed'}</Badge>}>
                    <CardTitle>Embed script</CardTitle>
                    <CardDescription>
                        Paste your hosted widget script URL (HTTPS or localhost ending in <code>.js</code>) to generate the tag for your website.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-md">
                    <div className="flex flex-wrap items-end gap-sm">
                        <div className="min-w-52 flex-1">
                            <Input
                                label="Hosted script URL"
                                labelPosition="stacked"
                                type="url"
                                value={draft}
                                disabled={readOnly || saving}
                                placeholder="https://your-domain.com/embed.js"
                                onChange={e => { setDraft(e.target.value); setNotice(''); }}
                                onKeyDown={e => { if (e.key === 'Enter') void handleSave(); }}
                            />
                        </div>
                        <Button size="sm" disabled={!canSave} onClick={() => void handleSave()}>
                            Save URL
                        </Button>
                    </div>
                    {draft.trim() && !draftUrl && (
                        <p className="text-xs text-[var(--status-error)]">
                            Enter a valid HTTPS (or localhost HTTP) URL ending in .js with no query string.
                        </p>
                    )}
                    {snippet && (
                        <>
                            <pre className="overflow-x-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-xs leading-relaxed text-[var(--text-primary)]">
                                <code>{snippet}</code>
                            </pre>
                            <div className="flex flex-wrap gap-sm">
                                <Button variant="outline" size="sm" onClick={() => void copy(snippet, 'Embed script copied.')}>
                                    <Icons.Copy size={14} aria-hidden="true" /> Copy embed script
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => void copy(orgId, 'Organization ID copied.')}>
                                    Org ID: {orgId}
                                </Button>
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>

            <Card padding="md">
                <CardHeader actions={<Button variant="outline" size="sm" onClick={onEditDomains}>Edit domains</Button>}>
                    <CardTitle>Allowed website domains</CardTitle>
                    <CardDescription>Only these origins will be allowed to load the live widget config.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-xs">
                    {studioConfig.behavior.allowedOrigins.length === 0 ? (
                        <span className="text-sm text-[var(--text-muted)]">No domains configured yet.</span>
                    ) : (
                        studioConfig.behavior.allowedOrigins.map(origin => (
                            <Tag key={origin}>{origin}</Tag>
                        ))
                    )}
                </CardContent>
            </Card>

            <Card padding="md">
                <CardHeader
                    actions={
                        <Button variant="outline" size="sm" onClick={() => void copy(jsonExport, 'Configuration JSON copied.')}>
                            <Icons.Copy size={14} aria-hidden="true" /> Copy JSON
                        </Button>
                    }
                >
                    <CardTitle>Configuration export</CardTitle>
                    <CardDescription>Export your complete studio settings for self-hosted deployments.</CardDescription>
                </CardHeader>
                <CardContent>
                    <details>
                        <summary className="cursor-pointer text-sm text-[var(--text-secondary)]">View configuration JSON</summary>
                        <pre className="mt-sm max-h-72 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-xs text-[var(--text-primary)]">
                            <code>{jsonExport}</code>
                        </pre>
                    </details>
                </CardContent>
            </Card>

            {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
        </div>
    );
}
