import { Field } from '@cluaiz/ui/form';
import { Input, PasswordInput } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { CONNECTION_KINDS } from '../automation/nodes/http/Connections';
import { METHODS } from '../automation/nodes/web/webFields';
import type { ApiDraft } from './apiKey';
import type { FieldsProps } from './kinds';
import { MoreOptions } from './MoreOptions';

const NONE = { value: 'none', label: 'None', description: 'Anyone can call it' };

/** Address, sign-in and key of an external API; its methods with the options */
export function ApiFields({ draft, set, home, name, note }: FieldsProps<ApiDraft>) {
    const keyed = draft.sign_in !== 'none';
    return <>
        <Field label="Base address" required description="Every endpoint starts with it, such as https://api.example.com/v1">
            <Input sizeVariant="sm" value={draft.base} onChange={event => set({ base: event.target.value })} />
        </Field>
        {name}
        <Field label="Sign-in" description={home.projectId ? undefined : 'To save a key, add the API in a project.'}>
            <Dropdown size="sm" aria-label="Sign-in" className="w-full" triggerClassName="w-full" value={draft.sign_in}
                options={home.projectId ? [NONE, ...CONNECTION_KINDS] : [NONE]} onChange={next => set({ sign_in: next as ApiDraft['sign_in'] })} />
        </Field>
        {draft.sign_in === 'api_key_query' && <Field label="Query parameter" required description="The name the key is sent under, such as api_key">
            <Input sizeVariant="sm" value={draft.parameter} onChange={event => set({ parameter: event.target.value })} />
        </Field>}
        {keyed && <Field label={draft.sign_in === 'basic' ? 'User and password' : 'Key'} required
            description={`${draft.sign_in === 'basic' ? 'Written as user:password. ' : ''}Saved in the Engine and never shown again.`}>
            <PasswordInput sizeVariant="sm" autoComplete="off" value={draft.secret} onChange={event => set({ secret: event.target.value })} />
        </Field>}
        <MoreOptions count={note ? 2 : 1}>
            {note}
            <Field label="Allowed methods" description="You are asked before a call that changes something, and before every call that uses a key.">
                <Dropdown size="sm" select="multiple" aria-label="Allowed methods" className="w-full" triggerClassName="w-full" values={draft.methods}
                    options={METHODS.map(method => ({ value: method, label: method }))} onValuesChange={methods => set({ methods: METHODS.filter(method => methods.includes(method)) })} />
            </Field>
        </MoreOptions>
    </>;
}
