import { dayOf, startOf } from '@cluaiz/ui/table';
import type { ActivityLine } from '../../../api/engine/system';
import type { SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import type { Home } from '../../../api/engine/automation';

/** The kinds of lines in the Engine's activity log, in words. A kind that is newer than this App shows by its own name. */
export const KIND_WORDS: Record<string, string> = {
    model_call: 'Asked a model', tool_call: 'Used a tool', file_change: 'Changed a file', command: 'Git command',
    agent_run: 'Ran a helper agent', automation_run: 'Ran an automation', session_created: 'New chat', session_deleted: 'Deleted a chat',
};
export const kindWord = (kind: string) => KIND_WORDS[kind] ?? kind.replace(/_/g, ' ');

/** The Engine keeps its days in UTC: the one or two of them that hold a day of this computer */
export function utcDaysOf(day: string): string[] {
    const from = startOf(day), to = new Date(from);
    to.setDate(to.getDate() + 1);
    return [...new Set([from.toISOString().slice(0, 10), new Date(to.getTime() - 1).toISOString().slice(0, 10)])];
}
/** The lines of a day of this computer, newest first */
export const linesOf = (day: string, lines: ActivityLine[]) =>
    lines.filter(line => dayOf(new Date(line.ts)) === day).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));

export function dayBeside(day: string, by: number): string {
    const at = startOf(day);
    at.setDate(at.getDate() + by);
    return dayOf(at);
}

/** Where a line belongs. Only an automation's line names its project; the others name a session, and its chat knows the project.
 *  `home` is undefined when the chat is gone or not known. */
export interface LineOrigin { home: Home | undefined; chat?: SessionHeader }
export function originOf(line: ActivityLine, chats: Map<string, SessionHeader>): LineOrigin {
    if (line.kind === 'automation_run' && !line.session) return { home: line.project ?? null };
    const chat = line.session ? chats.get(line.session.split('/agents/')[0]) : undefined;
    return chat ? { home: chat.project_id ?? null, chat } : { home: line.project };
}

/** What the line was about: the model, the automation, the tool, the file or the command */
export const lineText = (line: ActivityLine) => [line.automation, line.tool, line.command, line.path?.split(/[\\/]/).at(-1), line.model].filter(Boolean).join(', ');
export const failedLine = (line: ActivityLine) => line.status === 'failed' || line.status === 'error';

export interface LineFilter { what?: string; q?: string; /** Only this place; left out: all */ home?: Home }
export function filterLines(lines: ActivityLine[], filter: LineFilter, chats: Map<string, SessionHeader>): ActivityLine[] {
    const words = (filter.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    return lines.filter(line => {
        const origin = originOf(line, chats);
        if (filter.home !== undefined && origin.home !== filter.home) return false;
        if (filter.what && line.kind !== filter.what) return false;
        const text = `${kindWord(line.kind)} ${lineText(line)} ${line.path ?? ''} ${origin.chat?.title ?? ''} ${line.status ?? ''}`.toLowerCase();
        return words.every(word => text.includes(word));
    });
}

/** "120 model calls, 40 tools, 3 automation runs": the day in one line, the most first */
export function daySummary(lines: ActivityLine[]): string {
    const counts = new Map<string, number>();
    for (const line of lines) counts.set(line.kind, (counts.get(line.kind) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).map(([kind, count]) => `${kindWord(kind)} ${count.toLocaleString()}`).join(' · ');
}
