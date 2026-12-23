import { useState } from 'react';
import { Field } from '@cluaiz/ui/form';
import { TextArea } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { inProject } from '../../api/engine/projects/inProject';
import { decideApproval } from '../../api/engine/permission/approvals';
import { sendHttp, toolProblem, type HttpAnswer, type HttpQuestion } from '../../api/engine/tools/httpRequest';
import { WRITES } from '../automation/nodes/web/webFields';
import type { Home } from './kinds';
import type { Endpoint, ExternalApi } from './record';
import { endpointUrl } from './skillText';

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
            const call = () => sendHttp(input, approved?.approval);
            if (approved) await decideApproval(true, approved.approval);
            const next = api.connection && home.projectId ? await inProject(home.projectId, call) : await call();
            if ('approval' in next) setAsk(next); else { setAsk(null); setAnswer(next); }
        } catch (reason) { setAsk(null); setError(toolProblem(reason, 'HTTP Request')); }
        finally { setBusy(false); }
    };
    // Closing while a question is open says no to it, so nothing stays waiting in the Engine
    const close = () => { if (ask) void decideApproval(false, ask.approval).catch(() => undefined); onClose(); };
    return <Dialog open size="lg" onClose={close} dismissible={!busy} title={`Test ${endpoint.name}`} description={`${endpoint.method} ${endpointUrl(api, endpoint.path)}`}
        actions={[{ label: ask ? 'Do not send' : 'Close', onClick: close, disabled: busy },
            ask ? { label: 'Allow once and send', loading: busy, onClick: () => void send(ask) } : { label: answer || error ? 'Send again' : 'Send', loading: busy, onClick: () => void send() }]}>
        <div className="space-y-md">
            {writes && <Field label="Body (JSON)"><TextArea sizeVariant="sm" rows={4} value={body} disabled={Boolean(ask) || busy} onChange={event => setBody(event.target.value)} /></Field>}
            {ask && <p role="alert" className="break-all text-sm text-[var(--text-primary)]">Allow this one call? <span className="font-mono text-xs text-[var(--text-secondary)]">{ask.target}</span></p>}
            {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>}
            {answer && <div role="status" className="space-y-xs">
                <p className={`text-sm font-medium ${answer.http_status < 400 ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'}`}>Answer {answer.http_status}{answer.truncated ? ', first part' : ''}</p>
                <pre tabIndex={0} aria-label="Answer" className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-md font-mono text-xs text-[var(--text-primary)]">{shown(answer) || 'No content'}</pre>
            </div>}
        </div>
    </Dialog>;
}
