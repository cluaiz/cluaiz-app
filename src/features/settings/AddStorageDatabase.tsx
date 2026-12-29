import { useState } from 'react';
import { useIconHover } from '@animateicons/react';
import { chatStorageApi, type StoreSpec } from '../../api/engine/chat/chatStorage.api';
import { Cloud, Database, Layers, Plug, Plus } from '@cluaiz/ui/icon';
import { AlertCircle } from '@cluaiz/ui/icon/lucide';
import { BackButton, Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';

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

/** `files`: only cloud storage for files, so its form opens at once; else the databases chats can be saved in */
export function AddStorageDatabase({ existing, files = false, buttonVariant = 'outline', onSaved }: {
    existing: string[]; files?: boolean; buttonVariant?: 'default' | 'outline'; onSaved: () => void;
}) {
    const offered = cards.filter(item => (item.kind === 'objects') === files), first = offered.length === 1 ? offered[0] : undefined;
    const [visible, setVisible] = useState(false);
    const [choice, setChoice] = useState<Choice | undefined>(first);
    const [busy, setBusy] = useState(false);
    const close = () => {
        setVisible(false);
        setChoice(first);
    };
    return <>
        <Button size="sm" variant={buttonVariant} aria-haspopup="dialog" onClick={() => setVisible(true)}>
            <Plus size={15} />{files ? 'Connect storage' : 'Connect database'}
        </Button>
        <Dialog open={visible} onClose={close} dismissible={!busy} size="md"
            title={<span className="flex items-center gap-sm">
                {choice && !first && <BackButton label="Back to database types" disabled={busy} onClick={() => setChoice(undefined)} />}
                {choice ? `Connect ${choice.label}` : 'Connect database'}
            </span>}
            scrollBody={false} bodyClassName="flex min-h-0 flex-1 flex-col p-0">
            {choice ? <StoreEditor choice={choice} existing={existing} busy={busy} setBusy={setBusy} onClose={close}
                onSaved={() => { close(); onSaved(); }} />
                : <div className="grid min-h-0 gap-md overflow-y-auto px-lg pb-lg sm:grid-cols-2">
                    {offered.map(item => <StoreChoice key={item.kind} item={item} onClick={() => setChoice(item)} />)}
                </div>}
        </Dialog>
    </>;
}

function StoreChoice({ item, onClick }: { item: Choice; onClick: () => void }) {
    const { ref, triggerProps } = useIconHover();
    return <Button type="button" variant="outline" {...triggerProps} onClick={onClick}
        className="!h-auto min-h-24 !items-start !justify-start !gap-md !whitespace-normal !p-lg text-left">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
            <item.icon ref={ref} size={17} />
        </span>
        <span className="min-w-0">
            <span className="block font-semibold leading-5 text-[var(--text-primary)]">{item.label}</span>
            <span className="mt-xs block text-sm font-normal leading-4 text-[var(--text-secondary)]">{item.detail}</span>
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
        <label className="block space-y-xs text-base">
            <span className="font-medium text-[var(--text-primary)]">{label}</span>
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
        <fieldset disabled={busy} className="min-h-0 space-y-lg overflow-y-auto px-lg pb-md">
            <label className="block space-y-xs text-base">
                <span className="font-medium text-[var(--text-primary)]">Store name</span>
                <Input value={name} onChange={event => setName(event.target.value)} pattern="[A-Za-z0-9_-]+" maxLength={64} required />
            </label>
            {choice.kind === 'sql' && <div className="space-y-xs text-base">
                <p id="storage-sql-engine" className="font-medium text-[var(--text-primary)]">Database engine</p>
                <div role="group" aria-labelledby="storage-sql-engine">
                    <Dropdown options={sqlEngines} value={sql} onChange={setSql} disabled={busy} className="w-full" />
                </div>
            </div>}
            {field(choice.kind === 'objects' ? 'Bucket URL' : choice.kind === 'plugin' ? 'Plugin URL' : 'Connection URL', url, setUrl,
                {
                    required: true, secret: choice.kind === 'sql' && sql !== 'sqlite:' || choice.kind === 'document' || choice.kind === 'plugin',
                    placeholder: choice.kind === 'objects' ? 's3://bucket/prefix' : choice.kind === 'sql' ? sql : undefined,
                })}
            {choice.kind === 'document' && field('Database name', database, setDatabase, { placeholder: 'cluaiz' })}
            {choice.kind === 'plugin' && field('Token', token, setToken, { secret: true })}
            {choice.kind === 'objects' && <div className="grid gap-lg sm:grid-cols-2">
                {field('Region', region, setRegion)}
                {field('S3 endpoint (optional)', endpoint, setEndpoint)}
                {field('Access key ID', accessKey, setAccessKey, { secret: true })}
                {field('Secret access key', secret, setSecret, { secret: true })}
            </div>}
            {error && <div role="alert" className="flex items-start gap-sm rounded-[var(--radius-md)] border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 p-md text-sm text-[var(--text-primary)]">
                <AlertCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--status-error)]" />
                <span>{error}</span>
            </div>}
        </fieldset>
        <div className="ui-dialog-footer flex-wrap">
            <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Testing connection…' : 'Test and save'}</Button>
        </div>
    </form>;
}
