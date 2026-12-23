import { type FormEvent } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ListChecks, Plug, ShieldCheck } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { AddTop, Existing, Steps } from './AddParts';
import { addSource } from './add';
import { NEW_API, type ApiDraft } from './apiKey';
import { useSave } from './EditSource';
import { KINDS, type Home, type Kind } from './kinds';
import { siteName, type Source } from './record';
import { SignIn } from './SignIn';
import { Column, Problem } from './SourceParts';
import { useDraft } from './useDraft';

const KIND = KINDS.find(kind => kind.id === 'api') as unknown as Kind<ApiDraft>;

/** An API's address and how it lets a call in. Its name comes from the address; its endpoints are added on its own page */
export function NewApi({ home, existing, onOpen, onAdded }: { home: Home; existing: Source[]; onOpen: (source: Source) => void; onAdded: (source: Source) => void }) {
    // What was typed is there again after leaving, but never the key
    const { draft, set, drop } = useDraft<ApiDraft>(`api ${home.base}`, NEW_API, now => ({ ...now, secret: '' }));
    const { busy, error, save } = useSave();
    const connect = (event: FormEvent) => {
        event.preventDefault();
        void save(async () => {
            const made = await addSource(home, KIND, draft, { name: siteName(draft.base), note: '', suggested: true });
            if (typeof made === 'string') return made;
            drop(); onAdded(made);
            return null;
        });
    };
    return <Column label="New API">
        <AddTop calm title="Connect an API" text="Your chats can call it. You approve each change.">
        <form onSubmit={connect} className="space-y-lg">
            <Input autoFocus sizeVariant="lg" inputMode="url" autoComplete="off" spellCheck={false} placeholder="api.example.com" aria-label="Address of the API" leftIcon={<Plug className="h-4 w-4" />} value={draft.base} onChange={event => set({ base: event.target.value })} />
            <SignIn draft={draft} set={set} home={home} />
            <div className="flex items-center gap-md">
                <div className="min-w-0 flex-1">{error && <Problem>{error}</Problem>}</div>
                <Button type="submit" disabled={busy || !draft.base.trim()} aria-busy={busy || undefined}>Connect</Button>
            </div>
        </form>
        <Steps steps={[{ icon: Plug, title: 'Connect it', text: home.projectId ? 'With its address, and a key if it needs one' : 'With its address' }, { icon: ListChecks, title: 'Add endpoints', text: 'The calls your chats may make' },
            { icon: ShieldCheck, title: 'Chats call it', text: 'You are asked before anything changes' }]} />
        <Existing label={home.projectId ? 'APIs in this project' : 'APIs in Personal'} sources={existing} onOpen={onOpen} />
        </AddTop>
    </Column>;
}
