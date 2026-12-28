import type { ReactNode } from 'react';
import { Workflow } from '@cluaiz/ui/icon';
import type { ChatSession } from '../../../store/chat/types';
import { chatTimeWithDay } from '../../../components/layout/sidebarChatGrouping';
import { SwipeableChatCard } from '../../../components/layout/SwipeableChatCard';
import { statusWord } from '../RunStatusBadge';
import { openHistory } from './agentsChats';
import type { AutomationHistory } from './histories';

const nothing = () => undefined, NONE = new Set<string>();

/** "Worked, 5 runs" */
export const historyText = ({ last, runs }: Pick<AutomationHistory, 'last' | 'runs'>) => !runs ? 'Has not run yet' : `${last?.status ? `${statusWord(last.status)}, ` : ''}${runs} run${runs === 1 ? '' : 's'}`;
export const matchesHistory = (one: AutomationHistory, words: string, place = '') => `${one.name} ${place}`.toLowerCase().includes(words.trim().toLowerCase());
/** The chats that steps of the automation keep */
export const chatsOf = (one: AutomationHistory, chats: ChatSession[]) => chats.filter(chat => chat.parent === one.id && !chat.archived && (chat.messageCount !== 0 || chat.messages.length > 0));

/** The automations among the chats, each with its last run and under it the chats its steps keep. A click opens the automation with its runs. */
export function HistoryRows({ list, placeOf, below, onOpened }: {
    list: AutomationHistory[]; placeOf: (one: AutomationHistory) => string; below?: (one: AutomationHistory) => ReactNode; onOpened?: () => void;
}) {
    if (!list.length) return null;
    return <div role="group" aria-label="Automations" className="space-y-0.5">
        <p className="px-2.5 pt-sm pb-xs text-xs font-semibold text-[var(--text-muted)]">Automations</p>
        {list.map(one => { const chats = below?.(one); return <div key={one.id}>
            <SwipeableChatCard readOnly chat={{ id: one.id, name: one.name, message: historyText(one), time: one.at ? chatTimeWithDay(one.at, Date.now()) : '' }}
                leading={<Workflow className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />}
                footer={<span className="mt-0.5 block truncate text-2xs text-[var(--text-muted)]">{placeOf(one)}</span>}
                isSelected={false} selectMode={false} isStreaming={false} selectedIds={NONE} onSelectChat={() => { void openHistory(one); onOpened?.(); }}
                onToggleSelect={nothing} onContextMenu={nothing} onDeleteChat={nothing} onToggleArchive={nothing} onTogglePin={nothing} />
            {chats && <div className="ml-lg border-l border-[var(--border-color)] pl-xs">{chats}</div>}
        </div>; })}
    </div>;
}
