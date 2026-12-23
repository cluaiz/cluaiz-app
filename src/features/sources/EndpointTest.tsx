import { useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Field } from '@cluaiz/ui/form';
import { Braces } from '@cluaiz/ui/icon';
import { TextArea } from '@cluaiz/ui/input';
import { decideApproval } from '../../api/engine/permission/approvals';
import type { HttpAnswer, HttpQuestion } from '../../api/engine/tools/httpRequest';
import { WRITES } from '../automation/nodes/web/webFields';
import { request, callProblem } from './engine';
import type { Home } from './kinds';
import type { Endpoint, ExternalApi } from './record';
import { endpointUrl } from './pageText';

const MOST_BYTES = 65536;
/** The answer's text, or why there is none: the Engine gives a cut answer, or one that is no text, without its content */
const shown = (answer: HttpAnswer) => answer.json !== undefined ? JSON.stringify(answer.json, null, 2) : answer.text
    || (answer.truncated ? `The answer is larger than ${MOST_BYTES / 1024} KB, so it is not shown. Ask for less, for example with a limit in the path.`
        : answer.body_error === 'invalid_json' ? 'The answer says it is JSON, but it is not valid JSON, so it is not shown.'
        : answer.body_error ? `The answer is not text${answer.content_type ? ` (${answer.content_type})` : ''}, so it is not shown.` : 'No content');

/** Sends one endpoint once and shows the answer as plain text. The Engine's question comes first where it asks one */
export function EndpointTest({ home, api, endpoint, onClose }: { home: Home; api: ExternalApi; endpoint: Endpoint; onClose: () => void }) {
    const [body, setBody] = useState('');
    const [ask, setAsk] = useState<HttpQuestion | null>(null);
    const [answer, setAnswer] = useState<HttpAnswer | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    /** The question the Engine waits on. Leaving says no to it, so nothing stays waiting there */
    const open = useRef<string | null>(null), left = useRef(false);
    const refuse = () => { const id = open.current; open.current = null; if (id) void decideApproval(false, id).catch(() => undefined); };
    useEffect(() => { left.current = false; return () => { left.current = true; refuse(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const writes = WRITES.includes(endpoint.method);
    const send = async (approved?: HttpQuestion) => {
        setBusy(true); setError(''); setAnswer(null);
        try {
            let json: unknown;
            if (writes && body.trim()) try { json = JSON.parse(body); } catch { throw new Error('The body is not valid JSON'); }
            const input = { method: endpoint.method, url: endpointUrl(api, endpoint.path), max_bytes: MOST_BYTES, ...(json !== undefined && { json }), ...(api.connection && { connection: api.connection }) };
            if (approved) { await decideApproval(true, approved.approval); open.current = null; }
            const next = await request(home.work, input, approved?.approval);
            if ('approval' in next) { open.current = next.approval; if (left.current) refuse(); else setAsk(next); } else { setAsk(null); setAnswer(next); }
        } catch (reason) { refuse(); setAsk(null); setError(callProblem(reason)); }
        finally { setBusy(false); }
    };
    return <section aria-label={`Test ${endpoint.name}`} className="border-t border-[var(--border-color)] p-lg">
        <div className="space-y-md">
            {writes && <Field label="Body (JSON)"><TextArea leftIcon={<Braces />} sizeVariant="sm" rows={4} value={body} disabled={Boolean(ask) || busy} onChange={event => setBody(event.target.value)} /></Field>}
            {ask && <p role="alert" className="break-all text-sm text-[var(--text-primary)]">Allow this one call? <span className="font-mono text-sm text-[var(--text-secondary)]">{ask.target}</span></p>}
            {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>}
            {answer && <div role="status" className="space-y-xs">
                <p className={`text-sm font-medium ${answer.http_status < 400 ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'}`}>Answer {answer.http_status}</p>
                <pre tabIndex={0} aria-label="Answer" className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-md font-mono text-sm text-[var(--text-primary)]">{shown(answer)}</pre>
            </div>}
            <div className="flex justify-end gap-sm">
                <Button variant="ghost" disabled={busy} onClick={onClose}>{ask ? 'Do not send' : 'Close'}</Button>
                {ask ? <Button disabled={busy} onClick={() => void send(ask)}>Allow once and send</Button> : <Button disabled={busy} aria-busy={busy || undefined} onClick={() => void send()}>{answer || error ? 'Send again' : 'Send'}</Button>}
            </div>
        </div>
    </section>;
}
