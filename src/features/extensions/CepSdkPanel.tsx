import { useEffect, useState } from 'react';
import { Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { Tabs } from '@cluaiz/ui/navigation';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { CodeEditor } from '@cluaiz/ui/code';
import { EditorContextMenu } from '../workspace/components/EditorContextMenu';
import { Loader2, Lock, Play, RotateCcw } from '@cluaiz/ui/icon/lucide';
import { useApiStore, fetchActiveBearerToken } from '../../store/api/useApiStore';
import { executeApiRequest } from '../api/services/apiTransport';
import { ApiDocumentation } from '../api/components/ApiDocumentation';
import { getCepExtensionAccess } from './cepExtensionAccess';

type PanelTab = 'sdk' | 'docs';

function buildSdkSnippet(method: string, path: string, body: string): string {
    if (path.startsWith('/')) {
        const hasBody = method !== 'GET' && body.trim().length > 0;
        const bodyLine = hasBody ? `,\n  body: JSON.stringify(${body.trim()})` : '';
        return `const res = await fetch('${path}', {\n  method: '${method}',\n  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer <key>' }${bodyLine}\n});`;
    }
    let params = '';
    if (body.trim()) {
        try {
            const parsed = JSON.parse(body) as { params?: unknown };
            const inner = parsed && typeof parsed === 'object' && 'params' in parsed
                ? parsed.params
                : parsed;
            if (inner && typeof inner === 'object' && Object.keys(inner as object).length > 0) {
                params = JSON.stringify(inner, null, 2);
            }
        } catch {
            params = '';
        }
    }
    const dot = path.indexOf('.');
    if (dot > 0) {
        const group = path.slice(0, dot);
        const action = path.slice(dot + 1);
        return `import { bootstrapExtension } from '@cluaiz/connect';\nimport { createCepClient } from '@cluaiz/cep';\n\nconst conn = await bootstrapExtension();\nif (!conn) throw new Error('Run inside Cluaiz App');\n\nconst cep = createCepClient(conn.sdk);\nconst result = await cep.${group}.${action}(${params});`;
    }
    return `import { bootstrapExtension } from '@cluaiz/connect';\n\nconst conn = await bootstrapExtension();\nif (!conn) throw new Error('Run inside Cluaiz App');\nconst result = await conn.sdk.call('${path}', ${params || '{}'});`;
}

/** SDK-focused CEP view for App SDK -> CEP: no HTTP URL bar, POST badge, or Headers. */
export function CepSdkPanel() {
    const {
        apiData,
        loadApiData,
        activeEndpoint,
        selectEndpoint,
        reqMethod,
        reqProtocol,
        reqUrl,
        reqHeaders,
        reqBody,
        responseBody,
        responseMetrics,
        isExecuting,
        setReqBody,
        setExecuting,
        setResponse,
        appendStreamingResponse,
        resetPayload,
    } = useApiStore();

    const [tab, setTab] = useState<PanelTab>('sdk');
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; editor?: any } | null>(null);

    useEffect(() => {
        if (apiData.length === 0) void loadApiData();
    }, [apiData.length, loadApiData]);

    useEffect(() => {
        if (apiData.length === 0) return;
        const params = new URLSearchParams(window.location.search);
        const targetPath = params.get('endpoint');
        const targetMethod = params.get('method');
        if (!targetPath) return;
        for (const group of apiData) {
            const found = group.endpoints.find(
                ep => ep.path === targetPath && (!targetMethod || ep.method.toUpperCase() === targetMethod.toUpperCase())
            );
            if (found) {
                selectEndpoint(found);
                break;
            }
        }
    }, [apiData, selectEndpoint]);

    if (!activeEndpoint) {
        return (
            <div className="flex h-full items-center justify-center p-2xl text-center">
                <div className="max-w-md space-y-sm">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">Select a CEP method</h2>
                    <p className="text-sm text-[var(--text-muted)]">
                        Pick any method from the sidebar to see its SDK import, edit parameters, read documentation, or run a live call through the App.
                    </p>
                </div>
            </div>
        );
    }

    const access = getCepExtensionAccess(activeEndpoint.path);
    const dot = activeEndpoint.path.indexOf('.');
    const group = !activeEndpoint.path.startsWith('/') && dot > 0 ? activeEndpoint.path.slice(0, dot) : null;
    const snippet = buildSdkSnippet(activeEndpoint.method, activeEndpoint.path, reqBody);

    const handleRun = async () => {
        if (isExecuting) return;
        setExecuting(true);
        setResponse({ status: 0, statusText: 'Running...', timeMs: 0, sizeBytes: 0 }, 'Running...');
        let parsedHeaders: Record<string, string> = {};
        try { parsedHeaders = JSON.parse(reqHeaders); } catch { parsedHeaders = {}; }
        const hasAuth = Object.keys(parsedHeaders).some(k => k.toLowerCase() === 'authorization');
        if (!hasAuth) {
            try {
                const bearer = await fetchActiveBearerToken();
                if (bearer) parsedHeaders['Authorization'] = bearer;
            } catch { /* ignore */ }
        }
        try {
            const result = await executeApiRequest({
                url: reqUrl,
                method: reqMethod,
                protocol: reqProtocol,
                headers: parsedHeaders,
                body: reqBody,
                onChunk: (chunk, metrics) => appendStreamingResponse(chunk, metrics),
            });
            setResponse(result.metrics, result.body, result.audioBase64);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            setResponse({ status: 500, statusText: 'Error', timeMs: 0, sizeBytes: 0 }, JSON.stringify({ error: message }, null, 2));
        } finally {
            setExecuting(false);
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)]">
            <header className="shrink-0 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-xl py-md">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div className="min-w-0 space-y-xs">
                        <div className="flex flex-wrap items-center gap-sm">
                            <h1 className="truncate font-mono text-lg font-bold text-[var(--text-primary)]">{activeEndpoint.path}</h1>
                            {access.allowed ? (
                                <Badge tone="success">Allowed</Badge>
                            ) : (
                                <Badge tone="neutral">
                                    <span className="inline-flex items-center gap-xs">
                                        <Lock size={11} />
                                        {access.reason}
                                    </span>
                                </Badge>
                            )}
                            {group && access.allowed && (
                                <span className="font-mono text-xs text-[var(--text-muted)]">group: {group}</span>
                            )}
                        </div>
                        {activeEndpoint.desc && (
                            <p className="text-sm text-[var(--text-secondary)]">{activeEndpoint.desc}</p>
                        )}
                    </div>
                    <div className="flex shrink-0 items-center gap-sm">
                        <Button variant="ghost" size="sm" onClick={resetPayload}>
                            <span className="inline-flex items-center gap-xs">
                                <RotateCcw size={13} />
                                Reset
                            </span>
                        </Button>
                        <Button variant="default" size="sm" onClick={() => void handleRun()} disabled={isExecuting}>
                            <span className="inline-flex items-center gap-xs">
                                {isExecuting ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                                {isExecuting ? 'Running…' : 'Run'}
                            </span>
                        </Button>
                    </div>
                </div>
                <div className="mt-md">
                    <Tabs
                        variant="underline"
                        size="sm"
                        overflow={false}
                        aria-label="CEP SDK view"
                        value={tab}
                        onChange={setTab}
                        items={[
                            { id: 'sdk', label: 'SDK Usage' },
                            { id: 'docs', label: 'Documentation' },
                        ]}
                    />
                </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto">
                {tab === 'docs' ? (
                    <div className="mx-auto max-w-4xl p-xl">
                        <ApiDocumentation content={activeEndpoint.docs_content || activeEndpoint.desc || 'No documentation available for this method yet.'} />
                    </div>
                ) : (
                    <div className="mx-auto flex max-w-5xl flex-col gap-lg p-xl">
                        {access.allowed ? (
                            <section className="space-y-sm">
                                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Import &amp; call from SDK</h2>
                                <CodeBlock language="ts" value={snippet} />
                            </section>
                        ) : (
                            <section className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg text-sm text-[var(--text-secondary)]">
                                This method is <strong className="text-[var(--text-primary)]">{access.reason.toLowerCase()}</strong>. Extensions cannot call it through the SDK.
                            </section>
                        )}

                        <section className="grid gap-lg lg:grid-cols-2">
                            <div className="flex min-h-[260px] flex-col gap-sm">
                                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Parameters (JSON)</h2>
                                <div className="min-h-[220px] flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
                                    <CodeEditor
                                        language="json"
                                        value={reqBody}
                                        onChange={value => setReqBody(value ?? '')}
                                        showToolbar={false}
                                        showStatusBar={false}
                                        disableNativeContextMenu
                                        onContextMenu={setContextMenu}
                                    />
                                </div>
                            </div>
                            <div className="flex min-h-[260px] flex-col gap-sm">
                                <div className="flex items-center justify-between gap-sm">
                                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">Response</h2>
                                    {responseMetrics && responseMetrics.status > 0 && (
                                        <span className="font-mono text-xs text-[var(--text-muted)]">
                                            {responseMetrics.status} · {responseMetrics.timeMs}ms
                                        </span>
                                    )}
                                </div>
                                <div className="min-h-[220px] flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">
                                    <CodeEditor
                                        language="json"
                                        value={responseBody}
                                        readOnly
                                        showToolbar={false}
                                        showStatusBar={false}
                                        disableNativeContextMenu
                                        onContextMenu={setContextMenu}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>
                )}
            </div>
            {contextMenu && (
                <EditorContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    isOpen
                    onClose={() => setContextMenu(null)}
                    editor={contextMenu.editor}
                />
            )}
        </div>
    );
}
