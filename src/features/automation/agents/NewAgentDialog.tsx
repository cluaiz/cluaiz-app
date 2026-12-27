import { useMemo, useState } from 'react';
import { Dialog } from '@cluaiz/ui/overlay';
import { Button } from '@cluaiz/ui/button';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { errorMessage } from '../../../api/client/errors';
import { agreed, flowsApi, permissionsAsked, yesTo, type FlowSummary, type Home, type PermissionsAsked, type PermissionsYes } from '../../../api/engine/automation';
import { useFlowCatalog } from '../studio/useFlowCatalog';
import { agentFlowText, agentName, chatToolName, type AgentDraft } from './agentFlow';
import { PermissionsText } from '../PermissionsText';

const CONFIRM = [
    { value: 'auto', label: 'As in Settings', description: 'Follow the global approval mode' },
    { value: 'strict', label: 'Ask every time', description: 'You approve every call from a chat' },
    { value: 'sandboxed', label: 'Ask when it changes something', description: 'Runs freely when it only reads' },
    { value: 'full_access', label: 'Never ask', description: 'Runs as soon as a chat calls it' },
];

/** Make an automation that chats use, in one form: a name, what it does, how it works, which installed tools it may use, and when to ask */
export function NewAgentDialog({ home, placeName, onClose, onCreated }: { /** Where it is saved */ home: Home; placeName: string; onClose: () => void; onCreated: (flow: FlowSummary) => void }) {
    const { catalog, error: catalogError } = useFlowCatalog();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [instructions, setInstructions] = useState('');
    const [tools, setTools] = useState<string[]>([]);
    const [confirm, setConfirm] = useState<AgentDraft['confirm']>('auto');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    /** What the Engine says this agent may touch; shown once, and the next click saves with the person's yes */
    const [asks, setAsks] = useState<PermissionsAsked | null>(null);
    const toolOptions = useMemo(() => (catalog?.nodes.nodes ?? []).filter(node => node.step === 'tool')
        .map(node => ({ value: node.ref, label: node.title || node.ref, description: node.description })), [catalog]);
    const name = agentName(title);
    const ready = name && description.trim() && instructions.trim();

    const create = async () => {
        setBusy(true); setProblem('');
        let yes: PermissionsYes = asks ? yesTo(asks) : false;
        try {
            const text = agentFlowText({ name, title: title.trim(), description: description.trim(), instructions: instructions.trim(), tools, confirm });
            const check = await flowsApi.validate({ text, format: 'yaml' }, undefined, home);
            const errors = check.problems.filter(item => item.severity === 'error');
            if (errors.length) { setProblem(errors.map(item => item.message).join(' ')); return; }
            const needed = check.permissions_needed && Object.keys(check.permissions_needed).length ? check.permissions_needed : null;
            if (needed && !asks) { setAsks({ missing: needed }); return; }
            if (!needed && yes === true) yes = false;
            onCreated(await flowsApi.save({ text, format: 'yaml', permissions_confirmed: Boolean(yes), ...agreed(yes) }, undefined, home));
        } catch (reason) {
            // Where the folders lead is only in the answer to the save
            const asked = permissionsAsked(reason, yes);
            if (asked) setAsks({ ...asked, missing: asks?.missing ?? asked.missing }); else setProblem(errorMessage(reason));
        } finally {
            setBusy(false);
        }
    };

    return <Dialog open onClose={onClose} dismissible={!busy} size="md" title="New automation for chats"
        description={home === null ? 'Kept in Personal. Chats outside a project can use it once you turn it on.' : `Kept in the project ${placeName}. Chats of this project can use it once you turn it on.`}
        onSubmit={() => { if (ready) void create(); }}
        actions={[
            { label: 'Cancel', variant: 'ghost', disabled: busy, onClick: onClose },
            { label: busy ? 'Creating…' : asks ? 'Confirm and create' : 'Create', type: 'submit', disabled: !ready, loading: busy },
        ]}>
        <div className="space-y-lg">
            <label className="block space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">Name</span>
                <Input autoFocus value={title} onChange={event => { setTitle(event.target.value); setAsks(null); }} placeholder="Release notes writer" />
                {name && <span className="text-xs text-[var(--text-muted)]">Chats call it {chatToolName(name)}</span>}
            </label>
            <label className="block space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">What it does (the chat model reads this to decide when to call it)</span>
                <Input value={description} onChange={event => setDescription(event.target.value)} placeholder="Writes release notes from the commits since the last tag" />
            </label>
            <label className="block space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">How it works</span>
                <TextArea value={instructions} onChange={event => setInstructions(event.target.value)} rows={4} placeholder="Read the commits, group them by feature and fix, and write short notes in plain English." />
            </label>
            <div className="space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">Tools it may use</span>
                <Dropdown options={toolOptions} values={tools} onValuesChange={setTools} placeholder={catalogError ? 'Tools could not be read' : catalog ? (toolOptions.length ? 'None: it only answers with the model' : 'No tools installed') : 'Reading tools…'} />
            </div>
            <div className="space-y-xs"><span className="text-sm font-medium text-[var(--text-secondary)]">When a chat calls it</span>
                <Dropdown options={CONFIRM} value={confirm} onChange={value => setConfirm(value as AgentDraft['confirm'])} />
            </div>
            {asks && <div className="rounded-[var(--radius-lg)] border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 px-md py-sm text-sm text-[var(--text-secondary)]"><PermissionsText asked={asks} /> Press Confirm to allow it and create it.</div>}
            {problem && <p role="alert" className="text-sm text-[var(--status-error)]">{problem}</p>}
        </div>
    </Dialog>;
}
