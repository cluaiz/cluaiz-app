import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { bindExtensionTheme, bootstrapExtension, type GuestExtensionSDK } from '@cluaiz/extension-sdk/guest';
import { Button, Input } from '@cluaiz/extension-sdk/ui';
import '@cluaiz/extension-sdk/ui.css';
import { WidgetDesigner } from '../../../src/features/website-widget/WidgetDesigner';
import { WidgetInstall } from '../../../src/features/website-widget/WidgetInstall';
import { defaultConfig, type WidgetConfig } from '../../../src/features/website-widget/design';

const key = 'widget-test-settings';
type State = { design: WidgetConfig; scriptUrl: string; orgId: string };
const initial: State = { design: defaultConfig, scriptUrl: '', orgId: '' };

function Workspace({ sdk }: { sdk: GuestExtensionSDK }) {
    const [settings, setSettings] = useState<State | null>(null);
    const [install, setInstall] = useState(false);
    const [error, setError] = useState('');
    const [orgDraft, setOrgDraft] = useState('');
    useEffect(() => {
        let active = true;
        sdk.storage.get(key).then(value => {
            if (active) {
                const stored = value ? value as unknown as State : initial;
                setOrgDraft(stored.orgId);
                setSettings(stored);
            }
        }, () => { if (active) setError('Could not load saved settings.'); });
        return () => { active = false; };
    }, [sdk]);
    if (!settings) return <p role={error ? 'alert' : 'status'}>{error || 'Loading widget settings…'}</p>;
    const save = async (patch: Partial<State>) => {
        try {
            const next = { ...settings, ...patch };
            await sdk.storage.set(key, JSON.parse(JSON.stringify(next)));
            setSettings(next);
            setError('');
        } catch {
            setError('Could not save widget settings.');
            throw Error('Could not save widget settings.');
        }
    };
    const saveOrganization = () => {
        const orgId = orgDraft.trim();
        if (orgId && orgId !== settings.orgId) void save({ orgId }).catch(() => {});
    };
    return <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <h1 className="text-xl font-bold">Website Chat Widget Test</h1>
        <nav className="flex gap-2">
            <Button variant="outline" onClick={() => setInstall(false)}>Customize</Button>
            <Button variant="outline" onClick={() => setInstall(true)}>Install</Button>
        </nav>
        {error && <p role="alert">{error}</p>}
        {install ? <>
            <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1">
                    <span>Organization ID</span>
                    <Input value={orgDraft} onChange={event => setOrgDraft(event.target.value)}
                        onKeyDown={event => { if (event.key === 'Enter') saveOrganization(); }} />
                </label>
                <Button type="button" variant="outline" disabled={!orgDraft.trim() || orgDraft.trim() === settings.orgId}
                    onClick={saveOrganization}>Save organization ID</Button>
            </div>
            {settings.orgId && <WidgetInstall orgId={settings.orgId} design={settings.design} scriptUrl={settings.scriptUrl}
                readOnly={false} copyEnabled={false} onSave={scriptUrl => save({ scriptUrl })} />}
        </> : <WidgetDesigner saved={settings.design} readOnly={false} showLauncherPreview={false}
            onSave={design => save({ design })} />}
    </main>;
}

const root = createRoot(document.getElementById('root')!);
void bootstrapExtension().then(connection => {
    if (!connection) {
        root.render(<p role="status">Open this test package from the Cluaiz App.</p>);
        return;
    }
    const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);
    window.addEventListener('pagehide', () => { unbind(); connection.close(); }, { once: true });
    root.render(<Workspace sdk={connection.sdk} />);
}).catch(() => root.render(<p role="alert">Could not connect to the App SDK.</p>));
