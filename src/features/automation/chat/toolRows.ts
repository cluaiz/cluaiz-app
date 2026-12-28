import type { ToolCallData } from '@cluaiz/ui/chat';
import { releaseFeatures } from '../../../core/releaseFeatures';
import { useChatStore } from '../../../store/chat/useChatStore';

/** The Engine offers an automation to a chat as `automation_<name>` and cuts a function name at 64 characters */
const PREFIX = 'automation_', LONGEST = 64;
const read = (text?: string): Record<string, unknown> => { try { const value = JSON.parse(text ?? ''); return value && typeof value === 'object' ? value : {}; } catch { return {}; } };

/** The automation a tool call ran or saved, from the call's name, its answer or the path of the file it wrote; null: none */
export function automationOf(call: Pick<ToolCallData, 'name' | 'arguments' | 'result' | 'status'>): { name: string; did: 'ran' | 'saved' } | null {
    if (call.name.startsWith(PREFIX)) { const name = call.name.slice(PREFIX.length); return name && call.name.length < LONGEST ? { name, did: 'ran' } : null; }
    if (call.status !== 'completed') return null;
    if (call.name === 'save_automation') { const done = read(call.result); return done.saved === true && typeof done.name === 'string' && done.name ? { name: done.name, did: 'saved' } : null; }
    if (call.name !== 'write_file' && call.name !== 'edit_file') return null;
    const given = read(call.arguments), path = given.path ?? given.file_path;
    const file = typeof path === 'string' ? /[\\/]\.agents[\\/]automations[\\/]([^\\/]+)\.(?:ya?ml|json)$/i.exec(path) : null;
    return file ? { name: file[1], did: 'saved' } : null;
}

async function open(name: string, messageId?: string) {
    const { sessions, activeSessionId } = useChatStore.getState();
    const chat = Object.values(sessions).find(one => messageId && one.messages.some(message => message.id === messageId)) ?? (activeSessionId ? sessions[activeSessionId] : undefined);
    const { homeOfSession, openHistory } = await import('./agentsChats');
    // A chat is offered the automations of its own project
    await openHistory({ name, home: homeOfSession(chat?.engineProjectId) });
}

/** The tool rows of an answer; one that ran or saved an automation says its name and opens it in Agents. Without any the same list comes back. */
export function withAutomations<Call extends ToolCallData>(calls: Call[] | undefined, messageId?: string): (Call | ToolCallData)[] | undefined {
    if (!releaseFeatures.automation || !calls?.some(automationOf)) return calls;
    return calls.map(call => {
        const found = automationOf(call);
        return found ? { ...call, title: `${found.did === 'ran' ? 'Automation' : 'Saved automation'}: ${found.name}`, link: { label: 'Open in Agents', onOpen: () => void open(found.name, messageId) } } : call;
    });
}
