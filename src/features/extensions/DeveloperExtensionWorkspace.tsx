import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@cluaiz/ui/display';
import { ExtensionPermissions } from './ExtensionPermissions';
import { EXTENSION_DOCUMENT_LIMIT_BYTES } from '../../extensions/contract';
import type { ExtensionCapability } from '../../extensions/manifest';
import { readDeveloperDocument, type DeveloperDocument } from '../../extensions/surfaces/document';
import { GuestWorkspaceHost } from './GuestWorkspaceHost';

interface PickedFileHandle { getFile(): Promise<File>; }
type WindowWithPicker = Window & {
    showOpenFilePicker?: (opts: {
        multiple?: boolean;
        types?: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<PickedFileHandle[]>;
};

const SYNC_POLL_MS = 1500;

function sameApprovalBoundary(a: DeveloperDocument, b: DeveloperDocument): boolean {
    return (
        a.contract.id === b.contract.id &&
        JSON.stringify(a.contract.capabilities) === JSON.stringify(b.contract.capabilities) &&
        JSON.stringify(a.contract.engine ?? null) === JSON.stringify(b.contract.engine ?? null)
    );
}

export default function DeveloperExtensionWorkspace() {
    const [document, setDocument] = useState<DeveloperDocument | null>(null);
    const [grants, setGrants] = useState<readonly ExtensionCapability[]>([]);
    const [running, setRunning] = useState(false);
    const [autoSync, setAutoSync] = useState(true);
    const [reloadSeq, setReloadSeq] = useState(0);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const selection = useRef(0);
    const handleRef = useRef<PickedFileHandle | null>(null);
    const lastModifiedRef = useRef<number>(0);

    const loadFromFile = useCallback(async (file: File, keepGrants: DeveloperDocument | null) => {
        const current = keepGrants ? selection.current : ++selection.current;
        if (!keepGrants) { setError(''); setStatus(''); setRunning(false); setDocument(null); }
        try {
            if (file.size > EXTENSION_DOCUMENT_LIMIT_BYTES) throw new Error('Extension document is too large.');
            const source = readDeveloperDocument(await file.text());
            if (selection.current !== current) return;
            lastModifiedRef.current = file.lastModified;
            if (keepGrants) {
                if (!sameApprovalBoundary(keepGrants, source)) {
                    setRunning(false);
                    setDocument(source);
                    setGrants([...source.contract.capabilities.required] as ExtensionCapability[]);
                    setStatus('Permissions or extension ID changed. Review and approve again.');
                    return;
                }
                setDocument(source);
                setReloadSeq(seq => seq + 1);
                setError('');
                setStatus(`Synced at ${new Date().toLocaleTimeString()}`);
                return;
            }
            setDocument(source);
            setGrants([...source.contract.capabilities.required] as ExtensionCapability[]);
        } catch (reason) {
            if (selection.current === current) setError(reason instanceof Error ? reason.message : String(reason));
        }
    }, []);

    async function select(file?: File) {
        handleRef.current = null;
        if (!file) { setDocument(null); setRunning(false); setError(''); setStatus(''); return; }
        await loadFromFile(file, null);
    }

    async function pickWithSync() {
        const picker = (window as WindowWithPicker).showOpenFilePicker;
        if (!picker) { setError('Live file sync requires Chromium/WebView2 file picker support.'); return; }
        try {
            const [handle] = await picker({
                multiple: false,
                types: [{ description: 'Built extension HTML', accept: { 'text/html': ['.html'] } }],
            });
            if (!handle) return;
            handleRef.current = handle;
            await loadFromFile(await handle.getFile(), null);
        } catch (reason) {
            if ((reason as { name?: string })?.name !== 'AbortError') {
                setError(reason instanceof Error ? reason.message : String(reason));
            }
        }
    }

    const reloadNow = useCallback(async () => {
        const handle = handleRef.current;
        if (!handle || !document) return;
        try {
            const file = await handle.getFile();
            await loadFromFile(file, document);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : String(reason));
        }
    }, [document, loadFromFile]);

    useEffect(() => {
        if (!running || !autoSync || !handleRef.current || !document) return;
        const timer = window.setInterval(() => {
            const handle = handleRef.current;
            if (!handle) return;
            void handle.getFile().then(file => {
                if (file.lastModified > lastModifiedRef.current) return loadFromFile(file, document);
            }).catch(reason => setError(reason instanceof Error ? reason.message : String(reason)));
        }, SYNC_POLL_MS);
        return () => window.clearInterval(timer);
    }, [running, autoSync, document, loadFromFile]);

    const hasSyncHandle = Boolean(handleRef.current);
    const canPickWithSync = typeof window !== 'undefined' && typeof (window as WindowWithPicker).showOpenFilePicker === 'function';

    return <section className="flex flex-col h-full min-h-0 gap-md p-lg text-[var(--text-primary)]">
        <div className="flex flex-wrap items-center justify-between gap-md">
            <div><h1 className="font-semibold">Extension developer preview</h1>
                <p className="text-sm text-[var(--text-secondary)]">Open your own devkit-built dist/index.html. This unsigned developer run does not verify a publisher or install a package.</p>
                {status && <p className="text-sm text-[var(--text-secondary)]">{status}</p>}</div>
            {running && <div className="flex flex-wrap items-center gap-sm">
                {hasSyncHandle && <>
                    <Button variant="outline" size="sm" onClick={() => setAutoSync(v => !v)}>{autoSync ? 'Auto-sync: On' : 'Auto-sync: Off'}</Button>
                    <Button variant="outline" size="sm" onClick={() => void reloadNow()}>Reload</Button>
                </>}
                <Button variant="outline" onClick={() => setRunning(false)}>Close extension</Button>
            </div>}
        </div>
        {error && running && <p role="alert">{error}</p>}
        {!running && <Card><CardHeader><CardTitle>Open built extension</CardTitle></CardHeader><CardContent>
            <div className="flex flex-wrap items-center gap-sm">
                {canPickWithSync && <Button variant="outline" onClick={() => void pickWithSync()}>Choose HTML with auto-sync</Button>}
                <Input type="file" accept=".html" aria-label="Built extension HTML" onChange={event => void select(event.target.files?.[0])} />
            </div>
            {document && <div className="space-y-md mt-md">
                <p>{document.contract.name} · {document.contract.id} · {document.contract.version}</p>
                <p className="text-base">Allow these App capabilities for this run:</p>
                <ExtensionPermissions document={document} grants={grants} onChange={setGrants} />
                <Button onClick={() => setRunning(true)}>Run extension</Button>
            </div>}
            {error && <p role="alert" className="mt-md">{error}</p>}
        </CardContent></Card>}
        {running && document && <GuestWorkspaceHost key={reloadSeq} document={document} grants={grants} />}
    </section>;
}
