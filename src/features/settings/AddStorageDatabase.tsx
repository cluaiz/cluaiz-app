import { useState } from 'react';
import { useIconHover } from '@animateicons/react';
import { chatStorageApi, type StoreSpec } from '../../api/engine/chat/chatStorage.api';
import { ArrowLeft, Cloud, Database, Layers, Plug, Plus, X } from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '../../components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { CustomDropdown } from '../../components/ui/dropdown/CustomDropdown';

const sqlEngines = [
    { value: 'postgres:', label: 'Postgres' },
    { value: 'mysql:', label: 'MySQL' },
    { value: 'sqlite:', label: 'SQLite' },
];

const cards = [
    { kind: 'sql', label: 'SQL', detail: 'Postgres, MySQL or SQLite', icon: Database },
    { kind: 'document', label: 'MongoDB', detail: 'Document database', icon: Layers },
    { kind: 'objects', label: 'Cloud storage', detail: 'S3-compatible storage for files', icon: Cloud },
    { kind: 'plugin', label: 'Custom', detail: 'Connect a storage plugin', icon: Plug },
] as const;

type Choice = typeof cards[number];

export function AddStorageDatabase({ existing, onSaved }: { existing: string[]; onSaved: () => void }) {
    const [visible, setVisible] = useState(false);
    const [choice, setChoice] = useState<Choice>();
    const [busy, setBusy] = useState(false);
    const close = () => {
        setVisible(false);
        setChoice(undefined);
    };
    return <>
        <Button variant="outline" aria-haspopup="dialog" onClick={() => setVisible(true)}><Plus size={16} />Add database</Button>
        <Dialog open={visible} onOpenChange={open => { if (!open && !busy) close(); }}>
            <DialogContent>
                <section role="dialog" aria-modal="true" aria-labelledby="add-database-title" className="flex max-h-[calc(100dvh-2rem)] flex-col">
                    <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-color)] px-4 py-4 sm:px-6">
                        {choice && <Button type="button" size="icon" variant="ghost" aria-label="Back to database types"
                            disabled={busy} onClick={() => setChoice(undefined)}><ArrowLeft size={16} /></Button>}
                        <div id="add-database-title" className="min-w-0 flex-1">
                            <DialogTitle>{choice ? `Add ${choice.label}` : 'Add database'}</DialogTitle>
                        </div>
                        <Button type="button" size="icon" variant="ghost" aria-label="Close add database"
                            disabled={busy} onClick={close}><X size={16} /></Button>
                    </div>
                    {choice ? <StoreEditor choice={choice} existing={existing} busy={busy} setBusy={setBusy} onClose={close}
                        onSaved={() => { close(); onSaved(); }} />
                        : <div className="grid min-h-0 gap-2 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6">
                            {cards.map(item => <StoreChoice key={item.kind} item={item} onClick={() => setChoice(item)} />)}
                        </div>}
                </section>
            </DialogContent>
        </Dialog>
    </>;
}

function StoreChoice({ item, onClick }: { item: Choice; onClick: () => void }) {
    const { ref, triggerProps } = useIconHover();
    return <Button type="button" variant="outline" {...triggerProps} onClick={onClick}
        className="!h-auto min-h-24 !items-start !justify-start !gap-3 !whitespace-normal !p-3 text-left">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
            <item.icon ref={ref} size={17} />
        </span>
        <span className="min-w-0">
            <span className="block leading-5">{item.label}</span>
            <span className="mt-1 block text-xs font-normal leading-4 text-[var(--text-secondary)]">{item.detail}</span>
        </span>
    </Button>;
}

function StoreEditor({ choice, existing, busy, setBusy, onClose, onSaved }: {
    choice: Choice; existing: string[]; busy: boolean; setBusy: (value: boolean) => void;
    onClose: () => void; onSaved: () => void;
}) {
    const [name, setName] = useState('');
    const [sql, setSql] = useState(sqlEngines[0].value);
    const [url, setUrl] = useState('');
    const [database, setDatabase] = useState('');
    const [token, setToken] = useState('');
    const [region, setRegion] = useState('');
    const [endpoint, setEndpoint] = useState('');
    const [accessKey, setAccessKey] = useState('');
    const [secret, setSecret] = useState('');
    const [error, setError] = useState('');
    const field = (label: string, value: string, change: (value: string) => void, options: { required?: boolean; secret?: boolean; placeholder?: string } = {}) =>
        <label className="block space-y-1 text-sm"><span>{label}</span>
            <Input value={value} onChange={event => { change(event.target.value); setError(''); }}
                type={options.secret ? 'password' : 'text'} required={options.required}
                autoComplete={options.secret ? 'new-password' : undefined} placeholder={options.placeholder} />
        </label>;

    return <form className="flex min-h-0 flex-col" onSubmit={async event => {
        event.preventDefault();
        const connection = url.trim();
        setError('');
        if (name.trim() === 'files' || existing.includes(name.trim())) {
            setError('Choose a unique store name.');
            return;
        }
        if (choice.kind === 'sql' && !connection.toLowerCase().startsWith(sql) &&
            !(sql === 'postgres:' && connection.toLowerCase().startsWith('postgresql:'))) {
            setError('Enter a connection URL for the selected SQL engine.');
            return;
        }
        const spec: StoreSpec = { kind: choice.kind, url: connection };
        if (choice.kind === 'document' && database.trim()) spec.database = database.trim();
        if (choice.kind === 'plugin' && token) spec.token = token;
        if (choice.kind === 'objects') {
            spec.options = Object.fromEntries(Object.entries({
                aws_region: region.trim(), aws_endpoint: endpoint.trim(), aws_access_key_id: accessKey, aws_secret_access_key: secret,
            }).filter(([, value]) => value));
        }
        setBusy(true);
        try {
            await chatStorageApi.saveStore(name.trim(), spec);
            onSaved();
        } catch {
            // Connection diagnostics can contain credentials entered in the form.
            setError('Connection or save failed. Check the details and try again.');
        } finally { setBusy(false); }
    }}>
        <fieldset disabled={busy} className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <label className="block space-y-1 text-sm"><span>Store name</span>
                <Input value={name} onChange={event => setName(event.target.value)} pattern="[A-Za-z0-9_-]+" maxLength={64} required />
            </label>
            {choice.kind === 'sql' && <div className="space-y-1 text-sm">
                <p id="storage-sql-engine">Database engine</p>
                <div role="group" aria-labelledby="storage-sql-engine">
                    <CustomDropdown options={sqlEngines} value={sql} onChange={setSql} disabled={busy} floating />
                </div>
            </div>}
            {field(choice.kind === 'objects' ? 'Bucket URL' : choice.kind === 'plugin' ? 'Plugin URL' : 'Connection URL', url, setUrl,
                { required: true, secret: choice.kind === 'sql' && sql !== 'sqlite:' || choice.kind === 'document' || choice.kind === 'plugin',
                    placeholder: choice.kind === 'objects' ? 's3://bucket/prefix' : choice.kind === 'sql' ? sql : undefined })}
            {choice.kind === 'document' && field('Database name', database, setDatabase, { placeholder: 'cluaiz' })}
            {choice.kind === 'plugin' && field('Token', token, setToken, { secret: true })}
            {choice.kind === 'objects' && <div className="grid gap-4 sm:grid-cols-2">
                {field('Region', region, setRegion)}
                {field('S3 endpoint (optional)', endpoint, setEndpoint)}
                {field('Access key ID', accessKey, setAccessKey, { secret: true })}
                {field('Secret access key', secret, setSecret, { secret: true })}
            </div>}
            {error && <p role="alert" className="rounded-lg border border-[var(--border-color)] p-3 text-sm">{error}</p>}
        </fieldset>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--border-color)] px-4 py-3 sm:px-6">
            <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Testing connection…' : 'Test and save'}</Button>
        </div>
    </form>;
}
