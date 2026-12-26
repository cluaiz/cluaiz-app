import { useState } from 'react';
import type { ChatRow } from '../../data/chatRecords.ts';
import type { ListQuery, Target } from '../../data/page.ts';

/** The chats that are selected: some by id, or all that match except some. `null`: nothing is being selected. */
export function usePicked(total: number | null, query: ListQuery) {
    const [picked, setPicked] = useState<{ all: boolean; ids: ReadonlySet<string>; /** As they were when they were ticked */ rows: ReadonlyMap<string, ChatRow> } | null>(null);
    const { sort: _sort, ...matching } = query;
    const target: Target | null = picked && (picked.all ? { matching, except: [...picked.ids] } : { ids: [...picked.ids] });
    return {
        on: picked !== null, all: picked?.all ?? false, target,
        has: picked && ((id: string) => picked.all !== picked.ids.has(id)),
        /** `null`: the server has not told how many match */
        count: !picked ? 0 : !picked.all ? picked.ids.size : total === null ? null : total - picked.ids.size,
        row: (id: string) => picked?.rows.get(id),
        /** `first`: chats that are ticked from the start */
        start: (all: boolean, first: readonly ChatRow[] = []) => setPicked({ all, ids: new Set(first.map(row => row.session_id)), rows: new Map(first.map(row => [row.session_id, row])) }),
        end: () => setPicked(null),
        /** Deleted chats are neither selected nor taken off */
        forget: (gone: readonly string[]) => setPicked(old => (old && gone.some(id => old.ids.has(id)) ? { ...old, ids: new Set([...old.ids].filter(id => !gone.includes(id))) } : old)),
        toggle: (row: ChatRow) => {
            if (!picked) return;
            const ids = new Set(picked.ids);
            if (!ids.delete(row.session_id)) ids.add(row.session_id);
            setPicked({ ...picked, ids, rows: new Map(picked.rows).set(row.session_id, row) });
        },
    };
}
export type Picked = ReturnType<typeof usePicked>;
