import { Button } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Copy } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { useConnectionStore } from '../../../../store/engine/useConnectionStore';
import { setValue } from '../../model/flowDoc';
import type { NodeContext } from '../types';
import { DurationField, Row, Section } from '../fields';

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(method => ({ value: method, label: method }));
const copy = (text: string, what: string) => { void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`)).catch(() => toast.error('The clipboard could not be written')); };

/**
 * Webhook, as n8n's Webhook node: the address an outside service calls, how it proves the automation's secret, the
 * methods it may use and what it gets back (docs/automation/webhooks.md). The secret itself is never in the file: the
 * file names an environment variable of the Engine machine (`env:NAME`) that holds it.
 */
export function WebhookForm({ ctx }: { ctx: NodeContext }) {
    const base = useConnectionStore(state => state.getBaseUrl()).replace(/\/+$/, '');
    const hook = isObject(ctx.value.webhook) ? ctx.value.webhook : {};
    const set = (field: string, next: unknown) => ctx.set(['webhook', field], next);
    const triggers = Array.isArray(ctx.flow.on) ? ctx.flow.on.filter(item => isObject(item) && 'webhook' in item) : [];
    // The Engine names a trigger without an id by its kind and its place in `on` (`trigger/mod.rs` `specs`)
    const id = typeof ctx.value.id === 'string' ? ctx.value.id : `webhook_${ctx.path[1]}`;
    const name = ctx.current || '<automation>';
    const address = `${base}/v1/hooks/${encodeURIComponent(name)}${triggers.length > 1 ? `/${encodeURIComponent(id)}` : ''}`;
    const secret = typeof hook.secret === 'string' ? hook.secret : '';
    const envName = secret.startsWith('env:') ? secret.slice(4) : secret;
    // The Engine reads only the secrets the automation lists (`secrets`), so the name typed here is listed there too
    const setSecret = (typed: string) => {
        const next = typed.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase();
        const listed = Array.isArray(ctx.flow.secrets) ? ctx.flow.secrets : [];
        const usedElsewhere = envName !== '' && JSON.stringify(ctx.flow).split(`env:${envName}`).length > 2;
        const secrets = [...listed.filter(item => item !== envName || usedElsewhere), ...(next && !listed.includes(next) ? [next] : [])];
        ctx.edit(file => {
            setValue([...ctx.path, 'webhook', 'secret'], next ? `env:${next}` : undefined)(file);
            setValue(['secrets'], secrets.length ? secrets : undefined)(file);
        });
    };
    const hmac = hook.signature === 'hmac-sha256';
    const methods = Array.isArray(hook.methods) ? hook.methods.map(String) : ['POST'];
    const example = hmac
        ? `curl -X ${methods[0]} "${address}" -H "Content-Type: application/json" -H "${hook.signature_header || 'X-Cluaiz-Signature'}: sha256=<HMAC of the body>" -d '{"hello":"world"}'`
        : `curl -X ${methods[0]} "${address}" -H "X-Cluaiz-Hook-Secret: <the secret>" -H "Content-Type: application/json" -d '{"hello":"world"}'`;
    return <div className="space-y-5">
        <Section title="Address" hint="The service calls this. It must reach the Engine: a public address, a tunnel or a reverse proxy. Saved and turned on, the automation answers here.">
            <div className="flex items-center gap-1.5">
                <Input sizeVariant="sm" readOnly aria-label="Webhook address" className="font-mono" wrapperClassName="flex-1" value={address} />
                <Button size="sm" variant="outline" onClick={() => copy(address, 'Address')}><Copy className="h-3.5 w-3.5" />Copy</Button>
            </div>
        </Section>
        <Section title="Secret" hint="The caller proves it knows the secret. Set the variable on the Engine machine (for example in the Engine's .env), then restart the Engine.">
            <Row label="Environment variable" hint={envName ? <>The file holds <span className="font-mono">env:{envName}</span> and lists {envName} in its secrets, never the secret.</> : 'Required.'}>
                <Input sizeVariant="sm" aria-label="Secret variable name" className="font-mono" placeholder="FLOW_SECRET" value={envName}
                    onChange={event => setSecret(event.target.value)} />
            </Row>
            <Row label="How the caller proves it">
                <Dropdown size="sm" aria-label="Proof" value={hmac ? 'hmac-sha256' : 'header'} options={[{ value: 'header', label: 'The secret in a header (X-Cluaiz-Hook-Secret)' }, { value: 'hmac-sha256', label: 'A signature of the body (HMAC-SHA256)' }]}
                    onChange={next => set('signature', next === 'header' ? undefined : next)} />
            </Row>
            {hmac && <Row label="Signature header" hint="Default X-Cluaiz-Signature. GitHub sends X-Hub-Signature-256.">
                <Input sizeVariant="sm" aria-label="Signature header" placeholder="X-Cluaiz-Signature" value={typeof hook.signature_header === 'string' ? hook.signature_header : ''} onChange={event => set('signature_header', event.target.value || undefined)} />
            </Row>}
        </Section>
        <Section title="Request and answer">
            <Row label="HTTP methods"><Dropdown size="sm" aria-label="HTTP methods" values={methods} options={METHODS} onValuesChange={next => set('methods', next.length && !(next.length === 1 && next[0] === 'POST') ? next : undefined)} /></Row>
            <Row label="Answer" hint={hook.respond === 'result' ? 'The caller waits for the run and gets its outputs (or an error), up to the time below.' : 'The caller gets 202 with the run id at once.'}>
                <Dropdown size="sm" aria-label="Answer" value={hook.respond === 'result' ? 'result' : 'accepted'} options={[{ value: 'accepted', label: 'At once: accepted' }, { value: 'result', label: 'When the run ends: its result' }]}
                    onChange={next => set('respond', next === 'accepted' ? undefined : next)} />
            </Row>
            {hook.respond === 'result' && <Row label="Longest wait for the result"><DurationField label="Longest wait" value={hook.respond_timeout} placeholder="30s" onChange={next => set('respond_timeout', next)} /></Row>}
            <Row label="Largest body" hint="Larger requests get 413. Default 1MB.">
                <Input sizeVariant="sm" aria-label="Largest body" wrapperClassName="w-40" placeholder="1MB" value={typeof hook.max_body === 'string' ? hook.max_body : ''} onChange={event => set('max_body', event.target.value || undefined)} />
            </Row>
        </Section>
        <Section title="Try it" hint="The run reads the request as ${{ trigger.body }}, trigger.headers, trigger.query and trigger.method.">
            <div className="flex items-start gap-1.5">
                <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-sm font-mono text-2xs text-[var(--text-secondary)]">{example}</pre>
                <Button size="sm" variant="outline" onClick={() => copy(example, 'Command')}><Copy className="h-3.5 w-3.5" />Copy</Button>
            </div>
        </Section>
    </div>;
}
