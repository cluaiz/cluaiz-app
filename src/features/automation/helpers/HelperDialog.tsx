import { useMemo, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { SelectableCard } from '@cluaiz/ui/choice';
import { MessageSquare } from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { errorMessage } from '../../../api/client/errors';
import { helperAgentsApi, type HelperAgent } from '../../../api/engine/agents/agents.api';
import type { SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import type { Home } from '../../../api/engine/automation';
import { LoadProblem, SearchBox } from '../listParts';
import { shortWhen } from '../RunStatusBadge';
import type { Scope } from '../places/places';
import { chatTitle, findChats, helperName, type Helper } from './helpers';

/** Chats shown before the person types more words */
const CHATS = 5;
const label = 'text-sm font-medium text-[var(--text-secondary)]';

/** Which chat the new helper belongs to: the last used ones of the place on the page, and any other by its name */
function ChatPicker({ chats, scope, nameOf, value, onChange }: { chats: SessionHeader[]; scope: Scope; nameOf: (home: Home) => string; value: SessionHeader | null; onChange: (chat: SessionHeader | null) => void }) {
    const [query, setQuery] = useState('');
    const found = useMemo(() => findChats(query || scope.all ? chats : chats.filter(chat => (chat.project_id ?? null) === scope.home), query, nameOf), [chats, query, scope, nameOf]);
    const about = (chat: SessionHeader) => `${nameOf(chat.project_id ?? null)}${chat.updated ? `, last used ${shortWhen(chat.updated)}` : ''}`;
    if (value) return <div className="flex items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm">
        <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[var(--text-primary)]">{chatTitle(value)}</span><span className="block truncate text-sm text-[var(--text-muted)]">{about(value)}</span></span>
        <Button size="sm" variant="ghost" onClick={() => onChange(null)}>Change</Button></div>;
    return <div className="space-y-sm">
        <div className="flex"><SearchBox value={query} onChange={setQuery} placeholder="Search your chats" /></div>
        <div role="radiogroup" aria-label="Chat" className="grid gap-xs">{found.slice(0, CHATS).map(chat => <SelectableCard key={chat.id} role="radio" selected={false} title={<span className="[overflow-wrap:anywhere]">{chatTitle(chat)}</span>} description={about(chat)} onClick={() => onChange(chat)} />)}</div>
        <p role="status" className="text-sm text-[var(--text-muted)]">{found.length === 0 ? query ? 'No chat with these words.' : 'No chat here yet. Search to find one in another place, or start a chat first.' : found.length > CHATS ? `${found.length - CHATS} more. Type a word of the name to find one.` : ''}</p>
    </div>;
}

/** Make a helper agent in a chat, or change one (`helper` with what `agents.get` said about it) */
export function HelperDialog({ chats, error, onAgain, scope, nameOf, edit, onClose, onSaved }: {
    chats: SessionHeader[] | null; error: string; onAgain: () => void; scope: Scope; nameOf: (home: Home) => string;
    edit?: { helper: Helper; agent: HelperAgent }; onClose: () => void; onSaved: (agent: HelperAgent, chat: string) => void;
}) {
    const [chat, setChat] = useState<SessionHeader | null>(null), [title, setTitle] = useState('');
    const [description, setDescription] = useState(edit?.agent.description ?? ''), [instructions, setInstructions] = useState(edit?.agent.instructions ?? '');
    const chosen = Array.isArray(edit?.agent.tools) ? edit.agent.tools : null;
    const [tools, setTools] = useState<string>(chosen ? 'chosen' : edit?.agent.tools === 'none' ? 'none' : 'all');
    const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
    const name = helperName(title), ready = Boolean((edit || (chat && name)) && description.trim() && instructions.trim());
    const save = async () => {
        setBusy(true); setProblem('');
        const change = { description: description.trim(), instructions: instructions.trim(), ...(tools !== 'chosen' && { tools: tools as 'all' | 'none' }) };
        try {
            if (edit) { onSaved(await helperAgentsApi.set(edit.helper.chatId, edit.helper.path, change), edit.helper.chatId); return; }
            // `agents.set` changes an agent that is already there, so a taken name is refused here
            const { agents } = await helperAgentsApi.list(chat!.id);
            if (agents.some(agent => agent.name.toLowerCase() === name)) { setProblem(`This chat already has a helper named ${name}. Choose another name.`); return; }
            onSaved(await helperAgentsApi.set(chat!.id, name, change), chat!.id);
        } catch (reason) { setProblem(errorMessage(reason)); } finally { setBusy(false); }
    };
    return <Dialog open onClose={onClose} dismissible={!busy} size="md" title={edit ? `Change ${edit.helper.name}` : 'New helper agent'}
        description="A helper agent belongs to one chat. The chat gives it a task, it works in a conversation of its own and gives the answer back."
        onSubmit={() => { if (ready && !busy) void save(); }}
        actions={[{ label: 'Cancel', variant: 'ghost', disabled: busy, onClick: onClose }, { label: edit ? 'Save' : 'Create', type: 'submit', disabled: !ready, loading: busy }]}>
        <div className="space-y-lg">
            {!edit && <div className="space-y-xs"><span className={label}>Chat</span>
                {chats ? <ChatPicker chats={chats} scope={scope} nameOf={nameOf} value={chat} onChange={setChat} /> : error ? <LoadProblem small text={`Your chats could not be read: ${error}`} onAgain={onAgain} /> : <p role="status" className="text-sm text-[var(--text-muted)]">Reading your chats…</p>}</div>}
            {!edit && <label className="block space-y-xs"><span className={label}>Name</span><Input value={title} onChange={event => { setTitle(event.target.value); setProblem(''); }} placeholder="reviewer" />
                {name && name !== title && <span className="text-sm text-[var(--text-muted)]">Saved as {name}</span>}</label>}
            <label className="block space-y-xs"><span className={label}>When to ask it (the chat reads this)</span><Input value={description} onChange={event => setDescription(event.target.value)} placeholder="Checks a text for mistakes" /></label>
            <label className="block space-y-xs"><span className={label}>How it works</span><TextArea rows={4} value={instructions} onChange={event => setInstructions(event.target.value)} placeholder="You are a careful reader. List each mistake with its line and a better wording." /></label>
            <div className="space-y-xs"><span className={label}>Tools</span><Dropdown select="single" aria-label="Tools" className="w-full" triggerClassName="w-full" searchable={false} value={tools} onChange={setTools}
                options={[{ value: 'all', label: 'All tools', description: 'It can use the tools that are installed' }, { value: 'none', label: 'No tools', description: 'It only answers with the model' }, ...(chosen ? [{ value: 'chosen', label: 'As in its file', description: chosen.join(', ') }] : [])]} /></div>
            {problem && <p role="alert" className="text-sm text-[var(--status-error)] [overflow-wrap:anywhere]">{problem}</p>}
        </div>
    </Dialog>;
}
