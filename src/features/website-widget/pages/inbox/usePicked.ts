import { useState } from 'react';
import type { ChatRow } from '../../data/chatRecords.ts';
import type { ListQuery, Target } from '../../data/page.ts';

/** The chats that are selected: some by id, or all that match except some. `null`: nothing is being selected. */
export function usePicked(total: number | null, query: ListQuery) {
    const [picked, setPicked] = useState<{ all: boolean; ids: ReadonlySet<string> } | null>(null);
    const { sort: _sort, ...matching } = query;
    const target: Target | null = picked && (picked.all ? { matching, except: [...picked.ids] } : { ids: [...picked.ids] });
    return {
        on: picked !== null, all: picked?.all ?? false, target,
        has: picked && ((id: string) => picked.all !== picked.ids.has(id)),
        /** `null`: the server has not told how many match */
        count: !picked ? 0 : !picked.all ? picked.ids.size : total === null ? null : total - picked.ids.size,
        /** `first`: chats that are ticked from the start */
        start: (all: boolean, first: readonly string[] = []) => setPicked({ all, ids: new Set(first) }),
        end: () => setPicked(null),
        /** Deleted chats are neither selected nor taken off */
        forget: (gone: readonly string[]) => setPicked(old => (old && gone.some(id => old.ids.has(id)) ? { ...old, ids: new Set([...old.ids].filter(id => !gone.includes(id))) } : old)),
        toggle: (row: ChatRow) => {
            if (!picked) return;
            const ids = new Set(picked.ids);
            if (!ids.delete(row.session_id)) ids.add(row.session_id);
            setPicked({ ...picked, ids });
        },
    };
}
export type Picked = ReturnType<typeof usePicked>;
