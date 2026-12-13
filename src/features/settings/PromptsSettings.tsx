import React, { useEffect, useState } from 'react';
import { Bot, Brain, FolderTree, History, ListChecks, MessagesSquare, Minimize2, RotateCcw, Save, Search, Star, TriangleAlert, Workflow, Wrench } from '../../../packages/sdk/src/icons/animated/named';
import { SettingSection } from './SharedComponents';
import { CodeEditor } from '@cluaiz/ui/code';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { toast } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import { promptsApi, type EnginePrompt, type PromptVersion } from '../../api/engine/prompts';
import { AccordionGroup } from '@cluaiz/ui/display';

/**
 * Groups for the 60 prompts, by what they are for (owner, 2026-11-29: one long list of ids was hard to read).
 * A prompt goes to the first group whose test matches; the order of GROUPS is the order on the page.
 */
const GROUPS: { id: string; title: string; icon: React.ReactNode; test: (id: string) => boolean }[] = [
    { id: 'compact', title: 'Compaction (/compact)', icon: <Minimize2 className="w-3.5 h-3.5" />, test: id => id.startsWith('agent.compact') },
    { id: 'agent', title: 'Terminal agent', icon: <Bot className="w-3.5 h-3.5" />, test: id => id.startsWith('agent.') },
    { id: 'notes', title: 'Memory notes', icon: <Brain className="w-3.5 h-3.5" />, test: id => /^chat\.(note|noted|notes|no_memory|remember_hint)/.test(id) || /^workspace\.(remember|forget)/.test(id) },
    { id: 'recall', title: 'Recall of earlier messages', icon: <Search className="w-3.5 h-3.5" />, test: id => id.startsWith('chat.recall') },
    { id: 'task', title: 'Open task', icon: <ListChecks className="w-3.5 h-3.5" />, test: id => id.startsWith('chat.task') },
    { id: 'tools', title: 'Tools and tool calls', icon: <Wrench className="w-3.5 h-3.5" />, test: id => id.startsWith('tools.') || id === 'chat.flow_hint' },
    { id: 'chat', title: 'Chat', icon: <MessagesSquare className="w-3.5 h-3.5" />, test: id => id.startsWith('chat.') },
    { id: 'project', title: 'Project files (AGENTS.md, rules, skills)', icon: <FolderTree className="w-3.5 h-3.5" />, test: id => id.startsWith('workspace.') },
    { id: 'workflow', title: 'Workflows', icon: <Workflow className="w-3.5 h-3.5" />, test: () => true },
];

/** Shown first: the texts a person most often wants to change (agent instructions, compaction, titles, thinking) */
const MOST_USED = ['agent.system', 'agent.compact', 'chat.card', 'chat.thinking_close'];

/**
 * Texts whose exact format the Engine reads back: an edit that breaks it breaks tool calls or the chat cards.
 * The warning does not stop a save; Reset to default brings the shipped text back.
 */
const FORMAT_CRITICAL: Record<string, string> = {
    'tools.call_format': 'The Engine reads tool calls in exactly this format. If the model follows a changed format, its tool calls stop working.',
    'tools.call_format_hint': 'Tells the model how to write a tool call. Keep the <tool_call> format the Engine reads.',
    'tools.header': 'The heading of the tool block for models without a tool template. Keep the <tools> block it introduces.',
    'chat.card': 'The Engine reads the JSON keys of the answer (title, motive, summary). Keep them, or chat titles and search cards stop working.',
    'chat.episode_summary': 'The Engine reads the JSON keys of the answer. Keep them, or earlier parts of a chat lose their title and summary.',
};

/** The Engine writes history times as compact ISO (`20261101T101500.120Z`). */
const shown = (stamp: string) => {
    const iso = stamp.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6');
    const at = Date.parse(iso);
    return Number.isFinite(at) ? new Date(at).toLocaleString() : stamp;
};

function PromptRow({ prompt, onSaved }: { prompt: EnginePrompt; onSaved: (prompt: EnginePrompt) => void }) {
    const [draft, setDraft] = useState(prompt.text);
    const [busy, setBusy] = useState(false);
    const [history, setHistory] = useState<PromptVersion[] | null>(null);
    useEffect(() => setDraft(prompt.text), [prompt.text]);

    const act = async (action: () => Promise<EnginePrompt>, done: string) => {
        setBusy(true);
        try { onSaved(await action()); setHistory(null); toast.success(done); }
        catch (reason) { toast.error(errorMessage(reason)); }
        finally { setBusy(false); }
    };
    const toggleHistory = async () => {
        if (history) { setHistory(null); return; }
        try { setHistory(await promptsApi.history(prompt.id)); }
        catch (reason) { toast.error(errorMessage(reason)); }
    };
    const missing = prompt.variables.filter(name => !draft.includes(`{{${name}}}`));

    return <div className="p-lg space-y-md border-b border-[var(--border-color)] last:border-b-0">
        <div className="flex flex-wrap items-center gap-sm">
            <span className="font-mono text-sm text-[var(--text-primary)]">{prompt.id}</span>
            {prompt.overridden && <Badge variant="secondary">edited</Badge>}
            {prompt.variables.map(name => <Badge key={name} variant="outline">{`{{${name}}}`}</Badge>)}
        </div>
        <p className="text-sm text-[var(--text-secondary)]">{prompt.description}</p>
        {FORMAT_CRITICAL[prompt.id] && <p className="flex items-start gap-1.5 rounded-[var(--radius-lg)] border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/10 px-2.5 py-1.5 text-sm text-[var(--text-primary)]">
            <TriangleAlert className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--status-warning)]" />{FORMAT_CRITICAL[prompt.id]}
        </p>}
        <CodeEditor value={draft} onChange={setDraft} language="markdown" height={140} showToolbar={false} />
        {missing.length > 0 && <p className="text-sm text-[var(--text-secondary)]">Not used in this text: {missing.map(name => `{{${name}}}`).join(', ')}</p>}
        <div className="flex flex-wrap items-center gap-sm">
            <Button size="sm" disabled={busy || draft === prompt.text} onClick={() => void act(() => promptsApi.set(prompt.id, draft), `${prompt.id} saved`)}>
                <Save className="w-3.5 h-3.5 mr-xs" /> Save
            </Button>
            {prompt.overridden && <Button size="sm" variant="outline" disabled={busy}
                onClick={() => void act(() => promptsApi.reset(prompt.id), `${prompt.id} reset`)}>
                <RotateCcw className="w-3.5 h-3.5 mr-xs" /> Reset to default
            </Button>}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void toggleHistory()}>
                <History className="w-3.5 h-3.5 mr-xs" /> History
            </Button>
        </div>
        {history && (history.length ? <ul className="space-y-sm">
            {history.map((version, index) => <li key={index} className="rounded-[var(--radius-lg)] border border-[var(--border-color)] p-sm text-sm space-y-xs">
                <div className="flex items-center justify-between gap-sm text-[var(--text-muted)]">
                    <span>Replaced {shown(version.replaced_at)}</span>
                    <Button size="sm" variant="ghost" onClick={() => setDraft(version.text)}>Use this text</Button>
                </div>
                <pre className="whitespace-pre-wrap text-[var(--text-secondary)]">{version.text}</pre>
            </li>)}
        </ul> : <p className="text-sm text-[var(--text-secondary)]">No earlier texts.</p>)}
    </div>;
}

/** Every prompt the Engine sends to a model, editable; a change applies to every later request. */
export function PromptsSettings() {
    const [prompts, setPrompts] = useState<EnginePrompt[] | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        promptsApi.list(controller.signal).then(setPrompts)
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, []);
    const replace = (next: EnginePrompt) => setPrompts(current => current?.map(item => item.id === next.id ? next : item) ?? null);
    const [open, setOpen] = useState<Record<string, boolean>>({ most: true });
    const toggle = (id: string) => setOpen(current => ({ ...current, [id]: !current[id] }));

    const groups = GROUPS.map(group => ({ ...group, items: [] as EnginePrompt[] }));
    for (const prompt of prompts ?? []) groups.find(group => group.test(prompt.id))!.items.push(prompt);
    const most = (prompts ?? []).filter(prompt => MOST_USED.includes(prompt.id))
        .sort((a, b) => MOST_USED.indexOf(a.id) - MOST_USED.indexOf(b.id));
    const edited = (items: EnginePrompt[]) => items.filter(item => item.overridden).length;
    const section = (id: string, title: string, icon: React.ReactNode, items: EnginePrompt[]) => items.length > 0 &&
        <AccordionGroup key={id} icon={icon} title={title} count={items.length} open={!!open[id]} onToggle={() => toggle(id)}
            marks={edited(items) > 0 && <span className="text-2xs text-[var(--accent-color)]">{edited(items)} edited</span>}>
            {items.map(prompt => <PromptRow key={prompt.id} prompt={prompt} onSaved={replace} />)}
        </AccordionGroup>;

    return <div className="space-y-2xl">
        <SettingSection title="Model Prompts">
            <p className="px-lg pt-lg text-sm text-[var(--text-secondary)]">
                Every text the Engine itself sends to a model, grouped by what it is for. A change applies to every later
                request; History and Reset to default bring an earlier text back.
            </p>
            {error && <p role="alert" className="p-lg text-base text-[var(--status-error)]">{error}</p>}
            {!prompts && !error && <p role="status" className="p-lg text-base text-[var(--text-secondary)]">Reading prompts…</p>}
            {prompts && <div className="p-md space-y-sm">
                {section('most', 'Most used', <Star className="w-3.5 h-3.5" />, most)}
                {groups.map(group => section(group.id, group.title, group.icon, group.items))}
            </div>}
        </SettingSection>
    </div>;
}
