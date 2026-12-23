import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Field } from '@cluaiz/ui/form';
import { Braces } from '@cluaiz/ui/icon';
import { TextArea } from '@cluaiz/ui/input';
import { inProject } from '../../api/engine/projects/inProject';
import { decideApproval } from '../../api/engine/permission/approvals';
import type { HttpAnswer, HttpQuestion } from '../../api/engine/tools/httpRequest';
import { WRITES } from '../automation/nodes/web/webFields';
import { request, callProblem } from './engine';
import type { Home } from './kinds';
import type { Endpoint, ExternalApi } from './record';
import { endpointUrl } from './pageText';

const shown = (answer: HttpAnswer) => answer.json !== undefined ? JSON.stringify(answer.json, null, 2) : answer.text ?? '';

/** Sends one endpoint once and shows the answer as plain text. The Engine's question comes first where it asks one */
export function EndpointTest({ home, api, endpoint, onClose }: { home: Home; api: ExternalApi; endpoint: Endpoint; onClose: () => void }) {
    const [body, setBody] = useState('');
    const [ask, setAsk] = useState<HttpQuestion | null>(null);
    const [answer, setAnswer] = useState<HttpAnswer | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const writes = WRITES.includes(endpoint.method);
    const send = async (approved?: HttpQuestion) => {
        setBusy(true); setError(''); setAnswer(null);
        try {
            let json: unknown;
            if (writes && body.trim()) try { json = JSON.parse(body); } catch { throw new Error('The body is not valid JSON'); }
            const input = { method: endpoint.method, url: endpointUrl(api, endpoint.path), ...(json !== undefined && { json }), ...(api.connection && { connection: api.connection }) };
            const call = () => request(input, approved?.approval);
            if (approved) await decideApproval(true, approved.approval);
            const next = api.connection && home.projectId ? await inProject(home.projectId, call) : await call();
            if ('approval' in next) setAsk(next); else { setAsk(null); setAnswer(next); }
        } catch (reason) { setAsk(null); setError(callProblem(reason)); }
        finally { setBusy(false); }
    };
    // Closing while a question is open says no to it, so nothing stays waiting in the Engine
    const close = () => { if (ask) void decideApproval(false, ask.approval).catch(() => undefined); onClose(); };
    return <section aria-label={`Test ${endpoint.name}`} className="border-t border-[var(--border-color)] p-lg">
        <div className="space-y-md">
            {writes && <Field label="Body (JSON)"><TextArea leftIcon={<Braces />} sizeVariant="sm" rows={4} value={body} disabled={Boolean(ask) || busy} onChange={event => setBody(event.target.value)} /></Field>}
            {ask && <p role="alert" className="break-all text-sm text-[var(--text-primary)]">Allow this one call? <span className="font-mono text-sm text-[var(--text-secondary)]">{ask.target}</span></p>}
            {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>}
            {answer && <div role="status" className="space-y-xs">
                <p className={`text-sm font-medium ${answer.http_status < 400 ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'}`}>Answer {answer.http_status}{answer.truncated ? ', first part' : ''}</p>
                <pre tabIndex={0} aria-label="Answer" className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-md font-mono text-sm text-[var(--text-primary)]">{shown(answer) || 'No content'}</pre>
            </div>}
            <div className="flex justify-end gap-sm">
                <Button variant="ghost" disabled={busy} onClick={close}>{ask ? 'Do not send' : 'Close'}</Button>
                {ask ? <Button disabled={busy} onClick={() => void send(ask)}>Allow once and send</Button> : <Button disabled={busy} aria-busy={busy || undefined} onClick={() => void send()}>{answer || error ? 'Send again' : 'Send'}</Button>}
            </div>
        </div>
    </section>;
}
