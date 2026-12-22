import { useMemo } from 'react';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { TextArea } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { useChatStore } from '../../../../store/chat/useChatStore';
import type { NodeContext } from '../types';
import { ModelField, Row } from '../fields';
import { ToolsPicker } from '../pickers';
import { setTools } from '../../model/slots';

/**
 * Ask a model and Agent, as n8n's AI Agent: the instruction, the model (the App's model picker: local and cloud, as in
 * the chat), the system text, the tools it may call, the chat it keeps the exchange in and its attachments. Every model
 * step goes through the Engine's own chat (`docs/automation/steps/ask.md`): a chat picked here is one of the App's
 * chats, and a typed name makes a chat of this automation on the first run, which the chat list shows under it. Data for
 * the model is the step's input (`with`, below); the answer's shape, thinking and limits are the fields under it.
 */
export function AiForm({ ctx }: { ctx: NodeContext }) {
    const agent = ctx.kind === 'agent';
    const tools = ctx.nodes.filter(item => item.step === 'tool').map(item => ({ value: item.ref, label: item.title || item.ref, description: item.ref }));
    return <div className="space-y-5">
        <Row label={agent ? 'Task' : 'Instruction'} hint="Type ${{ for a step's result, or drag a field from the Input pane.">
            <TextArea sizeVariant="sm" autoResize minRows={3} maxRows={14} aria-label={agent ? 'Task' : 'Instruction'} value={typeof ctx.value[ctx.kind] === 'string' ? ctx.value[ctx.kind] as string : ''}
                placeholder={agent ? 'What the agent should get done' : 'What the model should do'} onChange={event => ctx.set([ctx.kind], event.target.value)} />
        </Row>
        <Row label="Model" hint="Empty: the default chat model. A cloud model sends the data to its provider; saving asks to allow it.">
            <ModelField value={ctx.value.model} onChange={next => ctx.set(['model'], next)} />
        </Row>
        <Row label="System text" hint="Extra instructions, before the task.">
            <TextArea sizeVariant="sm" autoResize minRows={2} maxRows={10} aria-label="System text" value={typeof ctx.value.system === 'string' ? ctx.value.system : ''}
                onChange={event => ctx.set(['system'], event.target.value || undefined)} />
        </Row>
        <Row label="Tools" hint={agent ? 'The agent may call these, round after round. The list is required; it may be empty.' : 'The model may call these while it answers, up to 3 rounds. For more, use an agent.'}>
            <ToolsPicker value={ctx.value.tools} tools={tools}
                onChange={next => agent || next.length ? ctx.edit(setTools(ctx.flow, ctx.path, next)) : ctx.set(['tools'], undefined)} />
        </Row>
        {agent && <Row label="Find more tools" hint="The agent may also search the installed tools that the automation's permissions allow, as the chat's tool search does.">
            <ToggleSwitch size="sm" aria-label="Find more tools" active={ctx.value.tool_search === true} onToggle={() => ctx.set(['tool_search'], ctx.value.tool_search === true ? undefined : true)} />
        </Row>}
        <Row label="Chat" hint="Empty: every run starts fresh. A chat of the App: the model gets its memory and each run's exchange is added to it. A typed name makes a chat of this automation on the first run.">
            <ChatPicker value={ctx.value.session} onChange={next => ctx.set(['session'], next || undefined)} />
        </Row>
        <Row label="Attachments" hint="Files, images or sounds for the model, sent as the chat sends them: a path, an http(s) URL or ${{ a step's file }}. A path must be in the automation's folders.">
            <ToolsPicker value={ctx.value.attachments} tools={[]} label="Add an attachment" placeholder="A path, URL or ${{ reference }}"
                onChange={next => ctx.set(['attachments'], next.length ? next : undefined)} />
        </Row>
    </div>;
}

/** The chat a model step keeps its exchange in: one of the App's chats (its id), or a typed name for a new one */
function ChatPicker({ value, onChange }: { value: unknown; onChange: (session: string) => void }) {
    const sessions = useChatStore(state => state.sessions);
    const shown = typeof value === 'string' ? value : '';
    const options = useMemo(() => {
        const chats = Object.values(sessions).filter(chat => !chat.archived && !chat.extensionId && !chat.isIncognito)
            .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
            .map(chat => ({ value: chat.id, label: chat.title || 'Untitled chat', description: chat.automation ? `${chat.id} · ${chat.automation}` : chat.id }));
        return [{ value: '', label: 'No chat: start fresh' }, ...(shown && !chats.some(chat => chat.value === shown) ? [{ value: shown, label: shown, description: 'A chat of this automation, made on the first run' }] : []), ...chats];
    }, [sessions, shown]);
    return <Dropdown size="sm" searchable allowCustomInput customInputPlaceholder="Name a new chat" aria-label="Chat" value={shown} options={options} onChange={onChange} />;
}
