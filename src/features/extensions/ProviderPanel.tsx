import { useEffect, useId, useState, type ReactNode } from 'react';

import { StoreIcon } from '../store/StoreIcon';
import { CatalogueHero } from './CatalogueUI';
import { CloudModelGrid } from './CloudModelGrid';
import { providerCapabilities } from './cloudModelView';
import { Card, CardContent } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { toast } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import { providerLogo, type CloudProvider } from '../../api/catalogue/providers';
import { PROVIDER_NAME, providersApi, type ModelProvider } from '../../api/engine/providers';
import { ArrowUpRight, ChevronDown, ChevronUp, Cloud, Trash2 } from '@cluaiz/ui/icon';

const host = (url?: string) => { try { return url ? new URL(url).hostname : ''; } catch { return ''; } };
const docsHost = (doc?: string) => doc && /^https:/.test(doc) ? host(doc) : '';
const providerHost = (url: string) => host(url) || url;

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
    const id = useId();
    return <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-[var(--text-primary)]" htmlFor={id}>{label}</label>
        {children(id)}
        {hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>;
}

/**
 * Connects a provider: a known one needs only its API key (URL and key variable come from the catalogue,
 * under Advanced); a custom endpoint also needs a name and base URL. A key left empty keeps the saved one.
 */
function ProviderForm({ preset, current, onSaved }: { preset?: CloudProvider; current?: ModelProvider; onSaved: (provider: ModelProvider) => void }) {
    const [name, setName] = useState(current?.name ?? preset?.id ?? '');
    const [url, setUrl] = useState(current?.base_url ?? preset?.api ?? '');
    const [key, setKey] = useState('');
    const [keyEnv, setKeyEnv] = useState(current ? '' : preset?.env[0] ?? '');
    const [advanced, setAdvanced] = useState(!preset);
    const [busy, setBusy] = useState(false);
    const custom = !preset && !current;
    const save = async () => {
        setBusy(true);
        try {
            const saved = await providersApi.save({ name: name.trim(), base_url: url,
                ...(key.trim() ? { api_key: key.trim() } : keyEnv.trim() ? { api_key_env: keyEnv.trim() } : {}) });
            toast.success(current ? `${saved.name} saved` : `${saved.name} connected`);
            setKey('');
            onSaved(saved);
        } catch (reason) { toast.error(errorMessage(reason)); }
        finally { setBusy(false); }
    };
    const docs = docsHost(preset?.doc) && <>Get a key from <a href={preset!.doc} target="_blank" rel="noreferrer noopener"
        className="text-[var(--accent-color)] hover:underline">{docsHost(preset?.doc)}</a>. </>;

    return <Card><CardContent className="space-y-lg pt-5">
        <form className="space-y-lg" onSubmit={event => { event.preventDefault(); void save(); }}>
            {custom && <Field label="Name" hint={<>Letters, digits, - and _. Its models are called <code>{name.trim() || 'name'}/&lt;model&gt;</code>.</>}>
                {id => <Input id={id} value={name} onChange={event => setName(event.target.value)} autoComplete="off" />}
            </Field>}
            <Field label="API key" hint={<>{docs}The Engine keeps the key in providers.json; the App does not store it.
                {current && <> Now: {current.key}. Leave empty to keep it.</>}</>}>
                {id => <Input id={id} type="password" value={key} onChange={event => setKey(event.target.value)} autoComplete="off" />}
            </Field>
            {!custom && <Button type="button" size="sm" variant="ghost" onClick={() => setAdvanced(value => !value)}>
                {advanced ? <ChevronUp className="w-3.5 h-3.5 mr-xs" /> : <ChevronDown className="w-3.5 h-3.5 mr-xs" />} Advanced
            </Button>}
            {advanced && <>
                <Field label="Base URL" hint="OpenAI-compatible or Anthropic API address, usually ending in /v1.">
                    {id => <Input id={id} value={url} onChange={event => setUrl(event.target.value)} autoComplete="off" />}
                </Field>
                <Field label="Key from an environment variable" hint="Used when the API key is empty: the Engine reads it from its environment or config/.env.">
                    {id => <Input id={id} value={keyEnv} onChange={event => setKeyEnv(event.target.value)} autoComplete="off" />}
                </Field>
            </>}
            <Button type="submit" size="sm" disabled={busy || !PROVIDER_NAME.test(name.trim()) || !url.trim()}>
                {current ? 'Save' : 'Connect'}
            </Button>
        </form>
    </CardContent></Card>;
}

/** A cloud provider's page (connect it, its key and URL, its models), or with `name` empty the form for an endpoint of your own. */
export function ProviderPanel({ name, preset, engine, onSaved, onChanged }: {
    name: string; preset?: CloudProvider; engine?: ModelProvider; onSaved: (provider: ModelProvider) => void; onChanged: () => void;
}) {
    const [editing, setEditing] = useState(false);
    const [removing, setRemoving] = useState(false);
    useEffect(() => setEditing(false), [name]);
    // The Engine keeps any key; only the provider can say whether it is accepted
    const [problem, setProblem] = useState('');
    const [connected, address, key] = [engine?.name, engine?.base_url, engine?.key];
    useEffect(() => {
        setProblem('');
        if (!connected) return;
        const ask = new AbortController();
        providersApi.available(connected, ask.signal).catch(reason => { if (!ask.signal.aborted) setProblem(errorMessage(reason)); });
        return () => ask.abort();
    }, [connected, address, key]);
    const saved = (next: ModelProvider) => { setEditing(false); onSaved(next); };
    const remove = async () => {
        if (!engine) return;
        try { await providersApi.remove(engine.name); toast.success(`${engine.name} disconnected`); onChanged(); }
        catch (reason) { toast.error(errorMessage(reason)); }
    };
    const logo = <StoreIcon size="lg" icon={{ url: preset && providerLogo(preset.id), glyph: Cloud }} />;
    if (!preset && !engine) return <div className="space-y-xl">
        <CatalogueHero title="Add your own endpoint" tags={[]} logo={logo}
            description="Any OpenAI-compatible or Anthropic API: a service, a company server or one on this computer." />
        <ProviderForm onSaved={saved} />
    </div>;
    const models = preset?.models ?? [];
    return <div className="space-y-xl">
        <CatalogueHero title={preset?.name ?? engine!.name} by={providerHost(engine?.base_url ?? preset!.api)} count={preset ? models.length : engine!.models.length}
            description={engine ? problem ? `Key: ${engine.key} · ${problem}` : `Connected · key: ${engine.key}` : 'Add your API key to use these models.'}
            tags={[...(preset?.tested ? ['Chat format tested'] : []), ...providerCapabilities(models)]} logo={logo}>
            {preset && docsHost(preset.doc) && <Button size="sm" variant="secondary" onClick={() => window.open(preset.doc, '_blank', 'noopener,noreferrer')}>
                Docs <ArrowUpRight size={13} />
            </Button>}
            {engine && <Button size="sm" variant="secondary" onClick={() => setEditing(value => !value)}>{editing ? 'Close' : 'Key & URL'}</Button>}
            {engine && <Button size="sm" variant="ghost" onClick={() => setRemoving(true)}><Trash2 size={13} /> Disconnect</Button>}
        </CatalogueHero>
        {preset && !engine && <ProviderForm key={preset.id} preset={preset} onSaved={saved} />}
        {engine && editing && <ProviderForm key={engine.name} preset={preset} current={engine} onSaved={saved} />}
        <CloudModelGrid providerId={preset?.id ?? engine!.name} preset={preset} engine={engine} onSaved={saved} />
        <Dialog open={removing} size="sm" tone="danger"
            title={`Disconnect ${engine?.name ?? 'provider'}?`}
            description="Its models leave the model picker. A key kept in providers.json is deleted with it."
            onClose={() => setRemoving(false)}
            actions={[
                { label: 'Cancel', onClick: () => setRemoving(false) },
                { label: 'Disconnect', danger: true, onClick: () => { setRemoving(false); void remove(); } },
            ]} />
    </div>;
}
