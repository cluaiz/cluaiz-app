import { Field } from '@cluaiz/ui/form';
import { KeyRound, Lock, Send, Tag, User } from '@cluaiz/ui/icon';
import { Input, PasswordInput } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { ApiDraft } from './apiKey';
import type { Home } from './kinds';

/** How a key goes with a call */
const SENT = [{ value: 'bearer', label: 'As a bearer token' }, { value: 'api_key', label: 'In the x-api-key header' }, { value: 'api_key_query', label: 'In the address' }];
export const signInText = (sign_in: ApiDraft['sign_in']) => ({ none: 'No key', bearer: 'API key, as a bearer token', api_key: 'API key, in the x-api-key header', api_key_query: 'API key, in the address', basic: 'User and password' })[sign_in];

/** How an API lets a call in: no key, a key, or a user and password */
export function SignIn({ draft, set, home }: { draft: ApiDraft; set: (part: Partial<ApiDraft>) => void; home: Home }) {
    const { sign_in, secret } = draft, way = sign_in === 'none' || sign_in === 'basic' ? sign_in : 'key';
    if (!home.projectId) return <p className="text-base text-[var(--text-secondary)]">In Personal an API works without a key. Add it in a project to use one.</p>;
    const at = secret.indexOf(':'), user = at < 0 ? secret : secret.slice(0, at), password = at < 0 ? '' : secret.slice(at + 1);
    return <div className="space-y-md">
        <div className="space-y-xs"><p className="text-sm font-medium text-[var(--text-primary)]">How does it let you in?</p>
            <Tabs variant="segment" fullWidth aria-label="How does it let you in?" value={way} items={[{ id: 'none', label: 'No key' }, { id: 'key', label: 'API key' }, { id: 'basic', label: 'User and password' }]}
                onChange={next => { if (next !== way) set({ sign_in: next === 'key' ? 'bearer' : next as 'none' | 'basic', secret: '' }); }} /></div>
        {way === 'key' && <div className="grid gap-md sm:grid-cols-[1fr_14rem]">
            <Field label="Key"><PasswordInput leftIcon={<KeyRound />} autoComplete="off" value={secret} onChange={event => set({ secret: event.target.value })} /></Field>
            <Field label="Sent"><Dropdown icon={<Send size={14} className="text-[var(--text-muted)]" />} aria-label="Sent" className="w-full" triggerClassName="w-full" value={sign_in} options={SENT} onChange={next => set({ sign_in: next as ApiDraft['sign_in'] })} /></Field>
        </div>}
        {sign_in === 'api_key_query' && <Field label="Name in the address" description="Such as api_key"><Input leftIcon={<Tag />} value={draft.parameter} onChange={event => set({ parameter: event.target.value })} /></Field>}
        {way === 'basic' && <div className="grid gap-md sm:grid-cols-2">
            <Field label="User"><Input leftIcon={<User />} autoComplete="off" value={user} onChange={event => set({ secret: `${event.target.value.replace(/:/g, '')}:${password}` })} /></Field>
            <Field label="Password"><PasswordInput leftIcon={<Lock size={14} />} autoComplete="off" value={password} onChange={event => set({ secret: `${user}:${event.target.value}` })} /></Field>
        </div>}
        {way !== 'none' && <p className="text-sm text-[var(--text-secondary)]">It stays in the Engine and is never written in the project.</p>}
    </div>;
}
