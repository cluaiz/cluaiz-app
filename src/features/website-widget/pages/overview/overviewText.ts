import type { ChatView } from '../../data/chatRecords.ts';
import type { LeadView } from '../../data/leadRecords.ts';
import type { ListQuery, PageAnswer } from '../../data/page.ts';

/** Who has waited longest stands first */
export const waitingQuery = (): ListQuery<ChatView> => ({ view: 'needs_person', filters: [], search: '', sort: { field: 'waiting_since', dir: 'asc' } });
/** The follow-ups of the signed-in member, the latest one first. Without a member: everybody's. */
export const dueQuery = (me: string | null): ListQuery<LeadView> => ({ view: 'follow_up_due', filters: me ? [{ field: 'owner_user_id', op: 'in', values: [me] }] : [], search: '', sort: { field: 'next_follow_up', dir: 'asc' } });

/** The server's own number when it counts; else only what the rows prove */
export function waitingTitle({ rows, total, nextCursor }: Pick<PageAnswer<unknown>, 'rows' | 'total' | 'nextCursor'>): string {
    const count = total ?? rows.length, more = total === null && nextCursor !== null;
    if (count === 0) return 'Nobody waits for a person';
    return count === 1 && !more ? '1 visitor waits for a person' : `${more ? 'More than ' : ''}${count.toLocaleString()} visitors wait for a person`;
}

export interface Todo { id: string; title: string; text: string; action: string; open(): void }
type Tab = 'install' | 'knowledge';
/** What is missing before a visitor can chat, in the order it is done. Empty: everything is there. */
export function setupTodo({ project, websites, active, onServer }: { project: boolean; /** Websites that may show the widget */ websites: number; active: boolean; onServer: boolean }, open: (tab: Tab) => void): Todo[] {
    const step = (id: string, missing: boolean, title: string, text: string, action: string, tab: Tab): Todo[] => (missing ? [{ id, title, text, action, open: () => open(tab) }] : []);
    return [
        ...step('knowledge', !project, 'Choose what the AI knows', 'A project with your files and notes gives the answers.', 'Open Knowledge', 'knowledge'),
        ...step('website', !websites, 'Name your website', 'The server shows the widget only on websites you allow.', 'Open Installation', 'install'),
        ...step('server', !onServer, 'Save the widget to your server', 'It is only on this computer yet.', 'Open Installation', 'install'),
        ...step('active', !active, 'Switch the widget on', 'It is paused, so visitors do not see it.', 'Open Installation', 'install'),
    ];
}
